import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { requireAdminPermission } from '../../middlewares/adminPermission';
import { ADMIN_PERMISSIONS } from '../../utils/adminPermissions';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { getPagination } from '../../utils/pagination';
import { writeAudit } from '../../utils/audit';
import { creditWallet } from '../../services/wallet';
import { createSignedFileUrl } from '../../utils/storage';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'SUPER_ADMIN'));
router.use(requireAdminPermission(ADMIN_PERMISSIONS.PLACEMENTS));

const ruleSchema = z.object({
  scope: z.enum(['GLOBAL', 'SCHOOL', 'CATEGORY']).default('GLOBAL'),
  schoolId: z.string().uuid().nullish(),
  category: z.string().nullish(),
  type: z.enum(['FIXED', 'PERCENT_CTC']).default('FIXED'),
  flatPaise: z.coerce.number().int().min(0).nullish(),
  rateBps: z.coerce.number().int().min(0).max(10000).default(0),
  minPaise: z.coerce.number().int().min(0).nullish(),
  maxPaise: z.coerce.number().int().min(0).nullish(),
  gstOnFee: z.coerce.boolean().default(true),
  effectiveFrom: z.string().datetime().optional(),
  effectiveTo: z.string().datetime().nullish(),
});

router.get(
  '/placement-fee-rules',
  asyncHandler(async (_req: Request, res: Response) => {
    const rows = await prisma.placementFeeRule.findMany({ orderBy: [{ status: 'asc' }, { createdAt: 'desc' }] });
    res.json({ success: true, data: rows });
  }),
);

router.post(
  '/placement-fee-rules',
  asyncHandler(async (req: Request, res: Response) => {
    const body = ruleSchema.parse(req.body);
    if (body.scope === 'SCHOOL' && !body.schoolId) throw ApiError.badRequest('SCHOOL_REQUIRED');
    if (body.type === 'FIXED' && body.flatPaise == null) throw ApiError.badRequest('FLAT_FEE_REQUIRED');
    if (body.type === 'PERCENT_CTC' && !body.rateBps) throw ApiError.badRequest('RATE_REQUIRED');
    const row = await prisma.placementFeeRule.create({
      data: {
        scope: body.scope,
        schoolId: body.scope === 'SCHOOL' ? body.schoolId ?? null : null,
        category: body.category ?? null,
        type: body.type,
        flatPaise: body.flatPaise != null ? BigInt(body.flatPaise) : null,
        rateBps: body.rateBps,
        minPaise: body.minPaise != null ? BigInt(body.minPaise) : null,
        maxPaise: body.maxPaise != null ? BigInt(body.maxPaise) : null,
        gstOnFee: body.gstOnFee,
        effectiveFrom: body.effectiveFrom ? new Date(body.effectiveFrom) : new Date(),
        effectiveTo: body.effectiveTo ? new Date(body.effectiveTo) : null,
        createdBy: req.user!.id,
      },
    });
    await writeAudit({ req, action: 'CREATE_PLACEMENT_RULE', entity: 'PlacementFeeRule', entityId: row.id, after: row });
    res.status(201).json({ success: true, data: row });
  }),
);

router.patch(
  '/placement-fee-rules/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const existing = await prisma.placementFeeRule.findUnique({ where: { id: req.params.id } });
    if (!existing) throw ApiError.notFound('RULE_NOT_FOUND');
    const body = ruleSchema.partial().extend({ status: z.enum(['ACTIVE', 'INACTIVE']).optional() }).parse(req.body);
    const row = await prisma.placementFeeRule.update({
      where: { id: existing.id },
      data: {
        ...(body.scope !== undefined ? { scope: body.scope } : {}),
        ...(body.schoolId !== undefined ? { schoolId: body.schoolId ?? null } : {}),
        ...(body.category !== undefined ? { category: body.category ?? null } : {}),
        ...(body.type !== undefined ? { type: body.type } : {}),
        ...(body.flatPaise !== undefined ? { flatPaise: body.flatPaise != null ? BigInt(body.flatPaise) : null } : {}),
        ...(body.rateBps !== undefined ? { rateBps: body.rateBps } : {}),
        ...(body.minPaise !== undefined ? { minPaise: body.minPaise != null ? BigInt(body.minPaise) : null } : {}),
        ...(body.maxPaise !== undefined ? { maxPaise: body.maxPaise != null ? BigInt(body.maxPaise) : null } : {}),
        ...(body.gstOnFee !== undefined ? { gstOnFee: body.gstOnFee } : {}),
        ...(body.effectiveFrom ? { effectiveFrom: new Date(body.effectiveFrom) } : {}),
        ...(body.effectiveTo !== undefined ? { effectiveTo: body.effectiveTo ? new Date(body.effectiveTo) : null } : {}),
        ...(body.status ? { status: body.status } : {}),
      },
    });
    await writeAudit({ req, action: 'UPDATE_PLACEMENT_RULE', entity: 'PlacementFeeRule', entityId: row.id, after: row });
    res.json({ success: true, data: row });
  }),
);

router.delete(
  '/placement-fee-rules/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const existing = await prisma.placementFeeRule.findUnique({ where: { id: req.params.id } });
    if (!existing) throw ApiError.notFound('RULE_NOT_FOUND');
    const row = await prisma.placementFeeRule.update({ where: { id: existing.id }, data: { status: 'INACTIVE' } });
    await writeAudit({ req, action: 'DISABLE_PLACEMENT_RULE', entity: 'PlacementFeeRule', entityId: row.id });
    res.json({ success: true, data: row });
  }),
);

router.get(
  '/placements',
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where = {
      ...(req.query.status ? { status: String(req.query.status) as never } : {}),
      ...(req.query.schoolId ? { schoolId: String(req.query.schoolId) } : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.placement.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.placement.count({ where }),
    ]);
    const [schools, vacancies, invoices] = await Promise.all([
      prisma.school.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.schoolId))] } }, select: { id: true, name: true } }),
      prisma.vacancy.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.vacancyId))] } }, select: { id: true, title: true } }),
      prisma.placementInvoice.findMany({ where: { placementId: { in: rows.map((r) => r.id) } } }),
    ]);
    const sm = new Map(schools.map((s) => [s.id, s]));
    const vm = new Map(vacancies.map((v) => [v.id, v]));
    const im = new Map(invoices.map((i) => [i.placementId, i]));
    res.json({
      success: true,
      data: rows.map((r) => ({
        ...r,
        school: sm.get(r.schoolId) ?? null,
        vacancy: vm.get(r.vacancyId) ?? null,
        invoice: im.get(r.id) ?? null,
        offerLetterUrl: r.offerLetterKey ? createSignedFileUrl(r.offerLetterKey, 600) : null,
      })),
      meta: { page, limit, total },
    });
  }),
);

router.get(
  '/placements/summary',
  asyncHandler(async (_req: Request, res: Response) => {
    const [total, byStatus, feeAgg, unpaid] = await Promise.all([
      prisma.placement.count(),
      prisma.placement.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.placement.aggregate({ _sum: { totalPaise: true, feePaise: true, gstPaise: true } }),
      prisma.placementInvoice.aggregate({ where: { status: 'ISSUED' }, _sum: { totalPaise: true }, _count: { _all: true } }),
    ]);
    res.json({ success: true, data: { total, byStatus, fees: feeAgg._sum, unpaid: { count: unpaid._count._all, amountPaise: unpaid._sum.totalPaise ?? 0n } } });
  }),
);

router.get(
  '/risk-flags',
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where = {
      ...(req.query.status ? { status: String(req.query.status) as never } : {}),
      ...(req.query.severity ? { severity: String(req.query.severity) as never } : {}),
      ...(req.query.type ? { type: String(req.query.type) } : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.riskFlag.findMany({ where, orderBy: [{ status: 'asc' }, { createdAt: 'desc' }], skip, take: limit }),
      prisma.riskFlag.count({ where }),
    ]);
    const schools = await prisma.school.findMany({
      where: { id: { in: [...new Set(rows.map((r) => r.schoolId).filter((v): v is string => Boolean(v)))] } },
      select: { id: true, name: true },
    });
    const sm = new Map(schools.map((s) => [s.id, s]));
    res.json({ success: true, data: rows.map((r) => ({ ...r, school: r.schoolId ? sm.get(r.schoolId) ?? null : null })), meta: { page, limit, total } });
  }),
);

router.patch(
  '/risk-flags/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const existing = await prisma.riskFlag.findUnique({ where: { id: req.params.id } });
    if (!existing) throw ApiError.notFound('RISK_FLAG_NOT_FOUND');
    const body = z
      .object({ status: z.enum(['OPEN', 'REVIEWING', 'RESOLVED', 'DISMISSED']), resolutionNote: z.string().max(4000).optional() })
      .parse(req.body);
    const row = await prisma.riskFlag.update({
      where: { id: existing.id },
      data: {
        status: body.status,
        resolutionNote: body.resolutionNote ?? existing.resolutionNote,
        resolvedBy: ['RESOLVED', 'DISMISSED'].includes(body.status) ? req.user!.id : null,
        resolvedAt: ['RESOLVED', 'DISMISSED'].includes(body.status) ? new Date() : null,
      },
    });
    await writeAudit({ req, action: 'UPDATE_RISK_FLAG', entity: 'RiskFlag', entityId: row.id, after: { status: row.status } });
    res.json({ success: true, data: row });
  }),
);

router.get(
  '/message-scan-logs',
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const [rows, total] = await Promise.all([
      prisma.messageScanLog.findMany({ orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.messageScanLog.count(),
    ]);
    res.json({ success: true, data: rows, meta: { page, limit, total } });
  }),
);

router.get(
  '/school-wallets',
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const [rows, total] = await Promise.all([
      prisma.schoolWallet.findMany({ orderBy: { balancePaise: 'desc' }, skip, take: limit }),
      prisma.schoolWallet.count(),
    ]);
    const schools = await prisma.school.findMany({ where: { id: { in: rows.map((r) => r.schoolId) } }, select: { id: true, name: true } });
    const sm = new Map(schools.map((s) => [s.id, s]));
    res.json({ success: true, data: rows.map((r) => ({ ...r, school: sm.get(r.schoolId) ?? null })), meta: { page, limit, total } });
  }),
);

router.post(
  '/school-wallets/:schoolId/adjust',
  asyncHandler(async (req: Request, res: Response) => {
    const school = await prisma.school.findUnique({ where: { id: req.params.schoolId } });
    if (!school) throw ApiError.notFound('SCHOOL_NOT_FOUND');
    const body = z.object({ amountPaise: z.coerce.number().int().refine((v) => v !== 0), reason: z.string().min(3).max(500) }).parse(req.body);
    if (body.amountPaise < 0) {
      const result = await prisma.$transaction(async (tx) => {
        const wallet = await tx.schoolWallet.upsert({ where: { schoolId: school.id }, create: { schoolId: school.id, balancePaise: 0n }, update: {} });
        const debit = BigInt(Math.abs(body.amountPaise));
        const updated = await tx.schoolWallet.updateMany({
          where: { id: wallet.id, balancePaise: { gte: debit } },
          data: { balancePaise: { decrement: debit } },
        });
        if (updated.count === 0) throw ApiError.badRequest('INSUFFICIENT_WALLET', 'Adjustment exceeds wallet balance');
        const fresh = await tx.schoolWallet.findUnique({ where: { id: wallet.id } });
        const txn = await tx.walletTransaction.create({
          data: { walletId: wallet.id, schoolId: school.id, type: 'ADJUSTMENT', amountPaise: debit, balanceAfterPaise: fresh?.balancePaise ?? 0n, description: body.reason, createdBy: req.user!.id },
        });
        return { wallet: fresh, transaction: txn };
      });
      await writeAudit({ req, action: 'ADJUST_WALLET', entity: 'SchoolWallet', entityId: school.id, after: { amountPaise: body.amountPaise, reason: body.reason } });
      return res.json({ success: true, data: result });
    }
    const result = await creditWallet(school.id, BigInt(body.amountPaise), 'ADJUSTMENT', body.reason, req.user!.id);
    await writeAudit({ req, action: 'ADJUST_WALLET', entity: 'SchoolWallet', entityId: school.id, after: { amountPaise: body.amountPaise, reason: body.reason } });
    res.json({ success: true, data: result });
  }),
);

export default router;
