import { Router, Request, Response } from 'express';
import { OrderStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { writeAudit } from '../../utils/audit';
import { getPagination } from '../../utils/pagination';
import { refundPayment } from '../../services/payments';
import { generateSettlement, setSettlementStatus } from '../../services/settlements';
import { requireAdminPermission } from '../../middlewares/adminPermission';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'SUPER_ADMIN'));
router.use(requireAdminPermission('manage_commerce'));

async function attachParties<T extends { schoolId: string; vendorId: string }>(rows: T[]) {
  const schoolIds = [...new Set(rows.map((r) => r.schoolId))];
  const vendorIds = [...new Set(rows.map((r) => r.vendorId))];
  const [schools, vendors] = await Promise.all([
    prisma.school.findMany({ where: { id: { in: schoolIds } }, select: { id: true, name: true, code: true } }),
    prisma.vendor.findMany({ where: { id: { in: vendorIds } }, select: { id: true, businessName: true } }),
  ]);
  const sm = new Map(schools.map((s) => [s.id, s]));
  const vm = new Map(vendors.map((v) => [v.id, v]));
  return rows.map((r) => ({ ...r, school: sm.get(r.schoolId), vendor: vm.get(r.vendorId) }));
}

router.get(
  '/orders',
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where: Prisma.OrderWhereInput = {
      ...(req.query.status ? { status: String(req.query.status) as OrderStatus } : {}),
      ...(req.query.schoolId ? { schoolId: String(req.query.schoolId) } : {}),
      ...(req.query.vendorId ? { vendorId: String(req.query.vendorId) } : {}),
      ...(req.query.q ? { orderNo: { contains: String(req.query.q), mode: 'insensitive' } } : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.order.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit, include: { items: true } }),
      prisma.order.count({ where }),
    ]);
    res.json({ success: true, data: await attachParties(rows), meta: { page, limit, total } });
  }),
);

router.patch(
  '/orders/:id/status',
  asyncHandler(async (req: Request, res: Response) => {
    const { status, reason } = z
      .object({ status: z.nativeEnum(OrderStatus), reason: z.string().min(3) })
      .parse(req.body);
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) throw ApiError.notFound('ORDER_NOT_FOUND');

    const updated = await prisma.$transaction(async (tx) => {
      const o = await tx.order.update({
        where: { id: order.id },
        data: {
          status,
          deliveredAt: status === 'DELIVERED' ? new Date() : order.deliveredAt,
        },
      });
      await tx.orderHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: status,
          actorId: req.user!.id,
          actorRole: req.user!.role,
          note: `Admin override: ${reason}`,
        },
      });
      return o;
    });
    await writeAudit({ req, action: 'OVERRIDE_ORDER_STATUS', entity: 'Order', entityId: order.id, before: { status: order.status }, after: { status } });
    res.json({ success: true, data: updated });
  }),
);

router.post(
  '/orders/:id/freeze',
  asyncHandler(async (req: Request, res: Response) => {
    const order = await prisma.order.update({ where: { id: req.params.id }, data: { frozen: true } });
    await writeAudit({ req, action: 'FREEZE_ORDER', entity: 'Order', entityId: order.id });
    res.json({ success: true, data: order });
  }),
);

router.post(
  '/orders/:id/release',
  asyncHandler(async (req: Request, res: Response) => {
    const order = await prisma.order.update({ where: { id: req.params.id }, data: { frozen: false } });
    await writeAudit({ req, action: 'RELEASE_ORDER', entity: 'Order', entityId: order.id });
    res.json({ success: true, data: order });
  }),
);

router.get(
  '/commission-rules',
  asyncHandler(async (_req: Request, res: Response) => {
    const rows = await prisma.commissionRule.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ success: true, data: rows });
  }),
);

const ruleSchema = z.object({
  scope: z.enum(['GLOBAL', 'CATEGORY', 'VENDOR']).default('GLOBAL'),
  category: z.string().optional(),
  vendorId: z.string().uuid().optional(),
  type: z.enum(['PERCENTAGE', 'FLAT', 'SLAB']).default('PERCENTAGE'),
  rateBps: z.coerce.number().int().min(0).max(10000).default(0),
  flatPaise: z.coerce.number().int().min(0).optional(),
  slabs: z.array(z.object({ upto: z.coerce.number().optional(), rateBps: z.coerce.number() })).optional(),
  minPaise: z.coerce.number().int().min(0).optional(),
  maxPaise: z.coerce.number().int().min(0).optional(),
  gstOnCommission: z.boolean().default(true),
  effectiveFrom: z.string().datetime().optional(),
  effectiveTo: z.string().datetime().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
});

router.post(
  '/commission-rules',
  asyncHandler(async (req: Request, res: Response) => {
    const body = ruleSchema.parse(req.body);
    if (body.scope === 'CATEGORY' && !body.category) throw ApiError.badRequest('CATEGORY_REQUIRED');
    if (body.scope === 'VENDOR' && !body.vendorId) throw ApiError.badRequest('VENDOR_REQUIRED');
    const rule = await prisma.commissionRule.create({
      data: {
        scope: body.scope,
        category: body.category,
        vendorId: body.vendorId,
        type: body.type,
        rateBps: body.rateBps,
        flatPaise: body.flatPaise === undefined ? undefined : BigInt(body.flatPaise),
        slabs: body.slabs === undefined ? undefined : (body.slabs as Prisma.InputJsonValue),
        minPaise: body.minPaise === undefined ? undefined : BigInt(body.minPaise),
        maxPaise: body.maxPaise === undefined ? undefined : BigInt(body.maxPaise),
        gstOnCommission: body.gstOnCommission,
        effectiveFrom: body.effectiveFrom ? new Date(body.effectiveFrom) : undefined,
        effectiveTo: body.effectiveTo ? new Date(body.effectiveTo) : undefined,
        status: body.status,
        createdBy: req.user!.id,
      },
    });
    await writeAudit({ req, action: 'CREATE_COMMISSION_RULE', entity: 'CommissionRule', entityId: rule.id, after: rule });
    res.status(201).json({ success: true, data: rule });
  }),
);

router.patch(
  '/commission-rules/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const body = ruleSchema.partial().parse(req.body);
    const before = await prisma.commissionRule.findUnique({ where: { id: req.params.id } });
    if (!before) throw ApiError.notFound('RULE_NOT_FOUND');
    const rule = await prisma.commissionRule.update({
      where: { id: req.params.id },
      data: {
        ...body,
        flatPaise: body.flatPaise === undefined ? undefined : BigInt(body.flatPaise),
        minPaise: body.minPaise === undefined ? undefined : BigInt(body.minPaise),
        maxPaise: body.maxPaise === undefined ? undefined : BigInt(body.maxPaise),
        slabs: body.slabs === undefined ? undefined : (body.slabs as Prisma.InputJsonValue),
        effectiveFrom: body.effectiveFrom ? new Date(body.effectiveFrom) : undefined,
        effectiveTo: body.effectiveTo ? new Date(body.effectiveTo) : undefined,
      },
    });
    await writeAudit({ req, action: 'UPDATE_COMMISSION_RULE', entity: 'CommissionRule', entityId: rule.id, before, after: rule });
    res.json({ success: true, data: rule });
  }),
);

router.get(
  '/settlements',
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where: Prisma.SettlementWhereInput = req.query.vendorId ? { vendorId: String(req.query.vendorId) } : {};
    const [rows, total] = await Promise.all([
      prisma.settlement.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit, include: { orders: true } }),
      prisma.settlement.count({ where }),
    ]);
    const vendorIds = [...new Set(rows.map((r) => r.vendorId))];
    const vendors = await prisma.vendor.findMany({ where: { id: { in: vendorIds } }, select: { id: true, businessName: true } });
    const vm = new Map(vendors.map((v) => [v.id, v]));
    res.json({ success: true, data: rows.map((r) => ({ ...r, vendor: vm.get(r.vendorId) })), meta: { page, limit, total } });
  }),
);

router.post(
  '/settlements',
  asyncHandler(async (req: Request, res: Response) => {
    const body = z
      .object({ vendorId: z.string().uuid(), periodFrom: z.string(), periodTo: z.string() })
      .parse(req.body);
    const settlement = await generateSettlement(body.vendorId, new Date(body.periodFrom), new Date(body.periodTo));
    await writeAudit({ req, action: 'GENERATE_SETTLEMENT', entity: 'Settlement', entityId: settlement.id, after: settlement });
    res.status(201).json({ success: true, data: settlement });
  }),
);

router.patch(
  '/settlements/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const { status, payoutRef } = z
      .object({ status: z.enum(['PENDING', 'APPROVED', 'PAID', 'ON_HOLD', 'FAILED']), payoutRef: z.string().optional() })
      .parse(req.body);
    const settlement = await setSettlementStatus(req.params.id, status, req.user!.id, payoutRef);
    await writeAudit({ req, action: `SETTLEMENT_${status}`, entity: 'Settlement', entityId: settlement.id, after: settlement });
    res.json({ success: true, data: settlement });
  }),
);

router.post(
  '/payments/:id/hold',
  asyncHandler(async (req: Request, res: Response) => {
    const payment = await prisma.payment.findUnique({ where: { id: req.params.id } });
    if (!payment) throw ApiError.notFound('PAYMENT_NOT_FOUND');
    await prisma.order.update({ where: { id: payment.orderId }, data: { status: 'DISPUTED' } });
    await writeAudit({ req, action: 'HOLD_PAYMENT', entity: 'Payment', entityId: payment.id });
    res.json({ success: true, data: { held: true } });
  }),
);

router.post(
  '/payments/:id/refund',
  asyncHandler(async (req: Request, res: Response) => {
    const result = await refundPayment(req.params.id, req.user!.id);
    res.json({ success: true, data: result });
  }),
);

export default router;
