import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { authenticate } from '../../middlewares/authenticate';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { getPagination } from '../../utils/pagination';
import { scanContactDetails } from '../../utils/contactScan';
import { requireFeature } from '../../middlewares/guards';

const router = Router();
router.use(authenticate);
router.use(requireFeature('messaging'));

async function blockContacts(
  req: Request,
  body: string,
  ctx: { schoolId?: string | null; vendorId?: string | null; messageId?: string },
) {
  const matches = scanContactDetails(body);
  if (matches.length === 0) return;
  await prisma.messageScanLog.create({
    data: {
      userId: req.user!.id,
      schoolId: ctx.schoolId ?? null,
      vendorId: ctx.vendorId ?? null,
      messageId: ctx.messageId ?? null,
      matched: matches.map((m) => m.label).join(','),
      action: 'BLOCKED',
    },
  });
  await prisma.riskFlag.create({
    data: {
      type: 'CONTACT_DETAILS_IN_MESSAGE',
      severity: 'MEDIUM',
      entityType: 'MESSAGE',
      entityId: ctx.messageId ?? null,
      schoolId: ctx.schoolId ?? null,
      vendorId: ctx.vendorId ?? null,
      title: 'Contact details shared in platform chat',
      details: { labels: matches.map((m) => m.label), userId: req.user!.id },
    },
  });
  throw ApiError.badRequest(
    'CONTACT_DETAILS_NOT_ALLOWED',
    'For your protection, email, phone, links and social handles are not allowed in platform chat. Use orders and invoices instead.',
  );
}

type Ctx = { schoolId?: string | null; vendorId?: string | null };

function ctx(req: Request): Ctx {
  return { schoolId: req.user?.schoolId, vendorId: req.user?.vendorId };
}

async function enrichThreads(threads: Array<{ threadId: string; schoolId: string; vendorId: string; last: { body: string; createdAt: Date; senderId: string } | null }>) {
  const schoolIds = [...new Set(threads.map((t) => t.schoolId))];
  const vendorIds = [...new Set(threads.map((t) => t.vendorId))];
  const [schools, vendors] = await Promise.all([
    prisma.school.findMany({ where: { id: { in: schoolIds } }, select: { id: true, name: true } }),
    prisma.vendor.findMany({ where: { id: { in: vendorIds } }, select: { id: true, businessName: true } }),
  ]);
  const sm = new Map(schools.map((s) => [s.id, s.name]));
  const vm = new Map(vendors.map((v) => [v.id, v.businessName]));
  return threads.map((t) => ({
    threadId: t.threadId,
    schoolId: t.schoolId,
    vendorId: t.vendorId,
    schoolName: sm.get(t.schoolId) ?? 'School',
    vendorName: vm.get(t.vendorId) ?? 'Vendor',
    lastMessage: t.last,
  }));
}

router.get(
  '/threads',
  asyncHandler(async (req: Request, res: Response) => {
    const { schoolId, vendorId } = ctx(req);
    if (!schoolId && !vendorId) throw ApiError.forbidden('NO_TENANT');
    const messages = await prisma.message.findMany({
      where: schoolId ? { schoolId } : { vendorId: vendorId as string },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    const map = new Map<string, { threadId: string; schoolId: string; vendorId: string; last: { body: string; createdAt: Date; senderId: string } | null }>();
    for (const m of messages) {
      if (!map.has(m.threadId)) {
        map.set(m.threadId, { threadId: m.threadId, schoolId: m.schoolId, vendorId: m.vendorId, last: { body: m.body, createdAt: m.createdAt, senderId: m.senderId } });
      }
    }
    res.json({ success: true, data: await enrichThreads([...map.values()]) });
  }),
);

router.post(
  '/threads',
  asyncHandler(async (req: Request, res: Response) => {
    const { schoolId, vendorId } = ctx(req);
    const body = z
      .object({ vendorId: z.string().uuid().optional(), schoolId: z.string().uuid().optional(), body: z.string().min(1).max(4000) })
      .parse(req.body);
    const resolvedSchool = schoolId ?? body.schoolId;
    const resolvedVendor = vendorId ?? body.vendorId;
    if (!resolvedSchool || !resolvedVendor) {
      throw ApiError.badRequest('PARTICIPANTS_REQUIRED', 'Both a school and a vendor are required');
    }
    const [schoolRow, vendorRow] = await Promise.all([
      prisma.school.findUnique({ where: { id: resolvedSchool }, select: { status: true, deletedAt: true } }),
      prisma.vendor.findUnique({ where: { id: resolvedVendor }, select: { status: true, deletedAt: true } }),
    ]);
    if (!schoolRow || schoolRow.status !== 'ACTIVE' || schoolRow.deletedAt) throw ApiError.badRequest('SCHOOL_UNAVAILABLE');
    if (!vendorRow || vendorRow.status !== 'ACTIVE' || vendorRow.deletedAt) throw ApiError.badRequest('VENDOR_UNAVAILABLE');
    await blockContacts(req, body.body, { schoolId: resolvedSchool, vendorId: resolvedVendor });
    const threadId = crypto.randomUUID();
    const message = await prisma.message.create({
      data: {
        threadId,
        schoolId: resolvedSchool,
        vendorId: resolvedVendor,
        senderId: req.user!.id,
        body: body.body,
      },
    });
    res.status(201).json({ success: true, data: { threadId, message } });
  }),
);

router.get(
  '/threads/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const { schoolId, vendorId } = ctx(req);
    const first = await prisma.message.findFirst({ where: { threadId: req.params.id } });
    if (!first) throw ApiError.notFound('THREAD_NOT_FOUND');
    if ((schoolId && first.schoolId !== schoolId) || (vendorId && first.vendorId !== vendorId)) {
      throw ApiError.forbidden('NO_ACCESS');
    }
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const [rows, total] = await Promise.all([
      prisma.message.findMany({ where: { threadId: first.threadId }, orderBy: { createdAt: 'asc' }, skip, take: limit }),
      prisma.message.count({ where: { threadId: first.threadId } }),
    ]);
    const senderIds = [...new Set(rows.map((r) => r.senderId))];
    const users = await prisma.user.findMany({ where: { id: { in: senderIds } }, select: { id: true, name: true, role: true } });
    const um = new Map(users.map((u) => [u.id, u]));
    const readIds = rows.filter((r) => r.senderId !== req.user!.id).map((r) => r.id);
    await prisma.messageRead.createMany({
      data: readIds.map((messageId) => ({ messageId, userId: req.user!.id })),
      skipDuplicates: true,
    });
    const school = await prisma.school.findUnique({ where: { id: first.schoolId }, select: { id: true, name: true } });
    const vendor = await prisma.vendor.findUnique({ where: { id: first.vendorId }, select: { id: true, businessName: true } });
    res.json({
      success: true,
      data: {
        thread: { threadId: first.threadId, school, vendor },
        messages: rows.map((r) => ({ ...r, sender: um.get(r.senderId) ?? null })),
      },
      meta: { page, limit, total },
    });
  }),
);

router.post(
  '/threads/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const { schoolId, vendorId } = ctx(req);
    const first = await prisma.message.findFirst({ where: { threadId: req.params.id } });
    if (!first) throw ApiError.notFound('THREAD_NOT_FOUND');
    if ((schoolId && first.schoolId !== schoolId) || (vendorId && first.vendorId !== vendorId)) {
      throw ApiError.forbidden('NO_ACCESS');
    }
    const { body } = z.object({ body: z.string().min(1).max(4000) }).parse(req.body);
    await blockContacts(req, body, { schoolId: first.schoolId, vendorId: first.vendorId, messageId: undefined });
    const message = await prisma.message.create({
      data: {
        threadId: first.threadId,
        schoolId: first.schoolId,
        vendorId: first.vendorId,
        senderId: req.user!.id,
        body,
      },
    });
    res.status(201).json({ success: true, data: message });
  }),
);

export default router;
