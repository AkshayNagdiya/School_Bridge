import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { env } from '../../config/env';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { writeAudit } from '../../utils/audit';
import { getPagination } from '../../utils/pagination';
import { generateOpaqueToken, hashToken } from '../../utils/token';
import { emailTemplate, sendEmail } from '../../utils/email';
import { requireAdminPermission } from '../../middlewares/adminPermission';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'SUPER_ADMIN'));
router.use('/schools', requireAdminPermission('manage_schools'));
router.use('/vendors', requireAdminPermission('manage_vendors'));
router.use('/links', requireAdminPermission('manage_links'));
router.use('/restore', requireAdminPermission('manage_schools', 'manage_vendors'));

async function inviteUser(opts: {
  name: string;
  email: string;
  role: 'SCHOOL_ADMIN' | 'VENDOR_OWNER';
  schoolId?: string;
  vendorId?: string;
}) {
  const email = opts.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw ApiError.conflict('EMAIL_IN_USE', 'A user with this email already exists');

  const passwordHash = await bcrypt.hash(generateOpaqueToken(), 12);
  const user = await prisma.user.create({
    data: {
      name: opts.name,
      email,
      passwordHash,
      role: opts.role,
      schoolId: opts.schoolId,
      vendorId: opts.vendorId,
      isActive: false,
    },
  });
  const token = generateOpaqueToken();
  await prisma.authToken.create({
    data: {
      userId: user.id,
      type: 'INVITE',
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });
  const link = `${env.clientUrls[0]}/accept-invite?token=${token}`;
  await sendEmail(
    email,
    'You are invited to the School Platform',
    emailTemplate('Welcome to the platform', '<p>Your account has been created. Set your password to get started.</p>', {
      label: 'Set password',
      url: link,
    }),
  );
  return { user, inviteToken: env.isProd ? undefined : token };
}

router.get(
  '/schools',
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const q = String(req.query.q ?? '').trim();
    const status = req.query.status as string | undefined;
    const where = {
      deletedAt: null,
      ...(status ? { status: status as never } : {}),
      ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' as const } }, { code: { contains: q, mode: 'insensitive' as const } }, { email: { contains: q, mode: 'insensitive' as const } }] } : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.school.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.school.count({ where }),
    ]);
    res.json({ success: true, data: rows, meta: { page, limit, total } });
  }),
);

router.post(
  '/schools',
  asyncHandler(async (req: Request, res: Response) => {
    const body = z
      .object({
        name: z.string().min(2),
        code: z.string().min(2),
        email: z.string().email(),
        phone: z.string().optional(),
        board: z.string().optional(),
        contactPerson: z.string().optional(),
        studentStrength: z.coerce.number().int().optional(),
        address: z.record(z.any()).optional(),
        adminName: z.string().optional(),
      })
      .parse(req.body);

    const school = await prisma.school.create({
      data: {
        name: body.name,
        code: body.code,
        email: body.email.toLowerCase(),
        phone: body.phone,
        board: body.board,
        contactPerson: body.contactPerson,
        studentStrength: body.studentStrength,
        address: body.address,
        status: 'ACTIVE',
        createdBy: req.user!.id,
      },
    });

    const invite = await inviteUser({
      name: body.adminName || body.contactPerson || `${body.name} Admin`,
      email: body.email,
      role: 'SCHOOL_ADMIN',
      schoolId: school.id,
    }).catch(() => null);

    await writeAudit({ req, action: 'CREATE', entity: 'School', entityId: school.id, after: school });
    res.status(201).json({ success: true, data: { ...school, inviteToken: invite?.inviteToken } });
  }),
);

router.get(
  '/schools/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const school = await prisma.school.findUnique({ where: { id: req.params.id } });
    if (!school) throw ApiError.notFound('SCHOOL_NOT_FOUND');
    const users = await prisma.user.findMany({
      where: { schoolId: school.id },
      select: { id: true, name: true, email: true, isActive: true, lastLoginAt: true },
    });
    res.json({ success: true, data: { ...school, users } });
  }),
);

router.patch(
  '/schools/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const body = z
      .object({
        name: z.string().min(2).optional(),
        email: z.string().email().optional(),
        phone: z.string().optional(),
        board: z.string().optional(),
        contactPerson: z.string().optional(),
        studentStrength: z.coerce.number().int().optional(),
        address: z.record(z.any()).optional(),
      })
      .parse(req.body);
    const before = await prisma.school.findUnique({ where: { id: req.params.id } });
    if (!before) throw ApiError.notFound('SCHOOL_NOT_FOUND');
    const school = await prisma.school.update({
      where: { id: req.params.id },
      data: { ...body, email: body.email?.toLowerCase() },
    });
    await writeAudit({ req, action: 'UPDATE', entity: 'School', entityId: school.id, before, after: school });
    res.json({ success: true, data: school });
  }),
);

router.delete(
  '/schools/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const school = await prisma.school.update({
      where: { id: req.params.id },
      data: { deletedAt: new Date(), status: 'BLOCKED' },
    });
    await prisma.user.updateMany({ where: { schoolId: school.id }, data: { refreshTokenVersion: { increment: 1 } } });
    await writeAudit({ req, action: 'SOFT_DELETE', entity: 'School', entityId: school.id });
    res.json({ success: true, data: { deleted: true } });
  }),
);

router.patch(
  '/schools/:id/status',
  asyncHandler(async (req: Request, res: Response) => {
    const body = z
      .object({
        status: z.enum(['ACTIVE', 'BLOCKED', 'PENDING']),
        reason: z.string().min(3),
        mode: z.enum(['NONE', 'FREEZE_ORDERS', 'LET_ORDERS_FINISH']).optional(),
        expiresAt: z.string().datetime().optional(),
      })
      .parse(req.body);

    const school = await prisma.school.findUnique({ where: { id: req.params.id } });
    if (!school) throw ApiError.notFound('SCHOOL_NOT_FOUND');

    const updated = await prisma.school.update({
      where: { id: school.id },
      data: {
        status: body.status,
        blockedReason: body.status === 'BLOCKED' ? body.reason : null,
        blockedAt: body.status === 'BLOCKED' ? new Date() : null,
      },
    });

    await prisma.accessBlock.create({
      data: {
        entityType: 'SCHOOL',
        entityId: school.id,
        action: body.status === 'BLOCKED' ? 'BLOCK' : 'UNBLOCK',
        mode: body.mode ?? 'NONE',
        reason: body.reason,
        byAdminId: req.user!.id,
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined,
      },
    });

    if (body.status === 'BLOCKED') {
      await prisma.user.updateMany({
        where: { schoolId: school.id },
        data: { refreshTokenVersion: { increment: 1 } },
      });
      if (body.mode === 'FREEZE_ORDERS') {
        await prisma.order.updateMany({
          where: { schoolId: school.id, status: { notIn: ['COMPLETED', 'CANCELLED', 'REJECTED'] } },
          data: { frozen: true },
        });
      }
      await prisma.vacancy.updateMany({
        where: { schoolId: school.id, status: 'PUBLISHED' },
        data: { status: 'UNPUBLISHED' },
      });
    }

    await writeAudit({ req, action: body.status === 'BLOCKED' ? 'BLOCK' : 'UNBLOCK', entity: 'School', entityId: school.id, before: school, after: updated });
    res.json({ success: true, data: updated });
  }),
);

router.get(
  '/vendors',
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const q = String(req.query.q ?? '').trim();
    const status = req.query.status as string | undefined;
    const where = {
      deletedAt: null,
      ...(status ? { status: status as never } : {}),
      ...(q ? { OR: [{ businessName: { contains: q, mode: 'insensitive' as const } }, { email: { contains: q, mode: 'insensitive' as const } }] } : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.vendor.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.vendor.count({ where }),
    ]);
    res.json({ success: true, data: rows, meta: { page, limit, total } });
  }),
);

router.post(
  '/vendors',
  asyncHandler(async (req: Request, res: Response) => {
    const body = z
      .object({
        businessName: z.string().min(2),
        email: z.string().email(),
        phone: z.string().optional(),
        gstNumber: z.string().optional(),
        panNumber: z.string().optional(),
        categories: z.array(z.string()).default([]),
        serviceAreas: z.array(z.string()).default([]),
        contactPerson: z.string().optional(),
        address: z.record(z.any()).optional(),
        ownerName: z.string().optional(),
      })
      .parse(req.body);

    const vendor = await prisma.vendor.create({
      data: {
        businessName: body.businessName,
        email: body.email.toLowerCase(),
        phone: body.phone,
        gstNumber: body.gstNumber,
        panNumber: body.panNumber,
        categories: body.categories,
        serviceAreas: body.serviceAreas,
        contactPerson: body.contactPerson,
        address: body.address,
        status: 'ACTIVE',
        createdBy: req.user!.id,
      },
    });
    const invite = await inviteUser({
      name: body.ownerName || body.contactPerson || body.businessName,
      email: body.email,
      role: 'VENDOR_OWNER',
      vendorId: vendor.id,
    }).catch(() => null);

    await writeAudit({ req, action: 'CREATE', entity: 'Vendor', entityId: vendor.id, after: vendor });
    res.status(201).json({ success: true, data: { ...vendor, inviteToken: invite?.inviteToken } });
  }),
);

router.get(
  '/vendors/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const vendor = await prisma.vendor.findUnique({ where: { id: req.params.id } });
    if (!vendor) throw ApiError.notFound('VENDOR_NOT_FOUND');
    const [users, documents] = await Promise.all([
      prisma.user.findMany({ where: { vendorId: vendor.id }, select: { id: true, name: true, email: true, isActive: true } }),
      prisma.vendorDocument.findMany({ where: { vendorId: vendor.id } }),
    ]);
    res.json({ success: true, data: { ...vendor, users, documents } });
  }),
);

router.patch(
  '/vendors/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const body = z
      .object({
        businessName: z.string().min(2).optional(),
        email: z.string().email().optional(),
        phone: z.string().optional(),
        gstNumber: z.string().optional(),
        panNumber: z.string().optional(),
        categories: z.array(z.string()).optional(),
        serviceAreas: z.array(z.string()).optional(),
        contactPerson: z.string().optional(),
        address: z.record(z.any()).optional(),
        kycVerified: z.boolean().optional(),
      })
      .parse(req.body);
    const before = await prisma.vendor.findUnique({ where: { id: req.params.id } });
    if (!before) throw ApiError.notFound('VENDOR_NOT_FOUND');
    const vendor = await prisma.vendor.update({
      where: { id: req.params.id },
      data: { ...body, email: body.email?.toLowerCase() },
    });
    await writeAudit({ req, action: 'UPDATE', entity: 'Vendor', entityId: vendor.id, before, after: vendor });
    res.json({ success: true, data: vendor });
  }),
);

router.patch(
  '/vendors/:id/status',
  asyncHandler(async (req: Request, res: Response) => {
    const body = z
      .object({
        status: z.enum(['ACTIVE', 'BLOCKED', 'PENDING']),
        reason: z.string().min(3),
        mode: z.enum(['NONE', 'FREEZE_ORDERS', 'LET_ORDERS_FINISH']).optional(),
        expiresAt: z.string().datetime().optional(),
      })
      .parse(req.body);
    const vendor = await prisma.vendor.findUnique({ where: { id: req.params.id } });
    if (!vendor) throw ApiError.notFound('VENDOR_NOT_FOUND');

    const updated = await prisma.vendor.update({
      where: { id: vendor.id },
      data: {
        status: body.status,
        blockedReason: body.status === 'BLOCKED' ? body.reason : null,
        blockedAt: body.status === 'BLOCKED' ? new Date() : null,
      },
    });
    await prisma.accessBlock.create({
      data: {
        entityType: 'VENDOR',
        entityId: vendor.id,
        action: body.status === 'BLOCKED' ? 'BLOCK' : 'UNBLOCK',
        mode: body.mode ?? 'NONE',
        reason: body.reason,
        byAdminId: req.user!.id,
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined,
      },
    });
    if (body.status === 'BLOCKED') {
      await prisma.user.updateMany({ where: { vendorId: vendor.id }, data: { refreshTokenVersion: { increment: 1 } } });
      await prisma.catalogItem.updateMany({ where: { vendorId: vendor.id }, data: { blockedAt: new Date() } });
      await prisma.settlement.updateMany({ where: { vendorId: vendor.id, status: 'PENDING' }, data: { status: 'ON_HOLD' } });
      if (body.mode === 'FREEZE_ORDERS') {
        await prisma.order.updateMany({
          where: { vendorId: vendor.id, status: { notIn: ['COMPLETED', 'CANCELLED', 'REJECTED'] } },
          data: { frozen: true },
        });
      }
    } else {
      await prisma.catalogItem.updateMany({ where: { vendorId: vendor.id }, data: { blockedAt: null } });
    }
    await writeAudit({ req, action: body.status === 'BLOCKED' ? 'BLOCK' : 'UNBLOCK', entity: 'Vendor', entityId: vendor.id, before: vendor, after: updated });
    res.json({ success: true, data: updated });
  }),
);

router.get(
  '/links',
  asyncHandler(async (req: Request, res: Response) => {
    const rows = await prisma.schoolVendorLink.findMany({
      orderBy: { createdAt: 'desc' },
    });
    const schoolIds = [...new Set(rows.map((r) => r.schoolId))];
    const vendorIds = [...new Set(rows.map((r) => r.vendorId))];
    const [schools, vendors] = await Promise.all([
      prisma.school.findMany({ where: { id: { in: schoolIds } }, select: { id: true, name: true, code: true } }),
      prisma.vendor.findMany({ where: { id: { in: vendorIds } }, select: { id: true, businessName: true } }),
    ]);
    const sm = new Map(schools.map((s) => [s.id, s]));
    const vm = new Map(vendors.map((v) => [v.id, v]));
    res.json({ success: true, data: rows.map((r) => ({ ...r, school: sm.get(r.schoolId), vendor: vm.get(r.vendorId) })) });
  }),
);

router.post(
  '/links',
  asyncHandler(async (req: Request, res: Response) => {
    const { schoolId, vendorId } = z.object({ schoolId: z.string().uuid(), vendorId: z.string().uuid() }).parse(req.body);
    const link = await prisma.schoolVendorLink.upsert({
      where: { schoolId_vendorId: { schoolId, vendorId } },
      create: { schoolId, vendorId, status: 'ACTIVE', requestedBy: req.user!.id, approvedAt: new Date() },
      update: { status: 'ACTIVE', approvedAt: new Date() },
    });
    await writeAudit({ req, action: 'LINK', entity: 'SchoolVendorLink', entityId: link.id, after: link });
    res.status(201).json({ success: true, data: link });
  }),
);

router.patch(
  '/links/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const { status } = z.object({ status: z.enum(['ACTIVE', 'REJECTED', 'TERMINATED', 'REQUESTED']) }).parse(req.body);
    const link = await prisma.schoolVendorLink.update({
      where: { id: req.params.id },
      data: { status, approvedAt: status === 'ACTIVE' ? new Date() : undefined },
    });
    await writeAudit({ req, action: 'UPDATE_LINK', entity: 'SchoolVendorLink', entityId: link.id, after: link });
    res.json({ success: true, data: link });
  }),
);

router.post(
  '/restore/:entity/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const { entity, id } = req.params;
    if (entity === 'school') {
      await prisma.school.update({ where: { id }, data: { deletedAt: null, status: 'ACTIVE' } });
    } else if (entity === 'vendor') {
      await prisma.vendor.update({ where: { id }, data: { deletedAt: null, status: 'ACTIVE' } });
    } else if (entity === 'catalog_item') {
      await prisma.catalogItem.update({ where: { id }, data: { deletedAt: null, isActive: true } });
    } else {
      throw ApiError.badRequest('UNSUPPORTED_ENTITY', 'Restore not supported for this entity');
    }
    await writeAudit({ req, action: 'RESTORE', entity, entityId: id });
    res.json({ success: true, data: { restored: true } });
  }),
);

export default router;
