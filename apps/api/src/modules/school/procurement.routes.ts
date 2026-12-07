import { Router, Request, Response } from 'express';
import { prisma } from '../../config/db';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { writeAudit } from '../../utils/audit';
import { getPagination } from '../../utils/pagination';
import { orderNumber, invoiceNumber } from '../../utils/ids';
import { resolveCommissionRule } from '../../services/commission';
import { capturePayment } from '../../services/payments';
import { notifyVendorAdmins } from '../../utils/notify';
import { requireFeature } from '../../middlewares/guards';
import { hasAcceptedSchoolAgreement } from '../../services/placements';
import { scanContactDetails } from '../../utils/contactScan';
import { apiErrorFromMatches } from '../../utils/contactGuard';

const router = Router();
router.use(authenticate, authorize('SCHOOL_ADMIN'));
router.use(requireFeature('procurement'));

function schoolId(req: Request): string {
  if (!req.user?.schoolId) throw ApiError.forbidden('NO_SCHOOL', 'No school associated with this account');
  return req.user.schoolId;
}

router.get(
  '/vendors',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const links = await prisma.schoolVendorLink.findMany({ where: { schoolId: sid }, orderBy: { createdAt: 'desc' } });
    const vendors = await prisma.vendor.findMany({
      where: { id: { in: links.map((l) => l.vendorId) }, deletedAt: null },
      select: {
        id: true,
        businessName: true,
        categories: true,
        serviceAreas: true,
        logoUrl: true,
        ratingAvg: true,
        ratingCount: true,
        status: true,
      },
    });
    const vm = new Map(vendors.map((v) => [v.id, v]));
    res.json({
      success: true,
      data: links.map((l) => ({ ...l, vendor: vm.get(l.vendorId) ?? null })).filter((l) => l.vendor),
    });
  }),
);

router.get(
  '/directory/vendors',
  asyncHandler(async (_req: Request, res: Response) => {
    const vendors = await prisma.vendor.findMany({
      where: { status: 'ACTIVE', deletedAt: null },
      select: { id: true, businessName: true, categories: true, serviceAreas: true },
      orderBy: { businessName: 'asc' },
      take: 200,
    });
    res.json({ success: true, data: vendors });
  }),
);

router.post(
  '/vendors/request',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const { vendorId } = req.body as { vendorId: string };
    if (!vendorId) throw ApiError.badRequest('VENDOR_REQUIRED');
    const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
    if (!vendor || vendor.deletedAt) throw ApiError.notFound('VENDOR_NOT_FOUND');
    const link = await prisma.schoolVendorLink.upsert({
      where: { schoolId_vendorId: { schoolId: sid, vendorId } },
      create: { schoolId: sid, vendorId, status: 'REQUESTED', requestedBy: req.user!.id },
      update: { status: 'REQUESTED' },
    });
    await writeAudit({ req, action: 'REQUEST_LINK', entity: 'SchoolVendorLink', entityId: link.id });
    res.status(201).json({ success: true, data: link });
  }),
);

router.get(
  '/vendors/:id/catalog',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const link = await prisma.schoolVendorLink.findFirst({
      where: { schoolId: sid, vendorId: req.params.id, status: 'ACTIVE' },
    });
    if (!link) throw ApiError.forbidden('NOT_LINKED', 'You are not linked with this vendor');
    const items = await prisma.catalogItem.findMany({
      where: { vendorId: req.params.id, isActive: true, blockedAt: null, deletedAt: null },
      include: { sizes: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: items });
  }),
);

router.get(
  '/requirements',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where = { schoolId: sid, deletedAt: null };
    const [rows, total] = await Promise.all([
      prisma.requirement.findMany({
        where,
        include: { items: { include: { sizes: true } }, vendors: true },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.requirement.count({ where }),
    ]);
    res.json({ success: true, data: rows, meta: { page, limit, total } });
  }),
);

router.post(
  '/requirements',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const body = req.body as {
      title: string;
      academicYear?: string;
      deadline?: string;
      items: Array<{
        category: string;
        description: string;
        studentCount?: number;
        notes?: string;
        sizes?: Array<{ size: string; qty: number }>;
      }>;
    };
    if (!body.title || !Array.isArray(body.items) || body.items.length === 0) {
      throw ApiError.badRequest('INVALID_REQUIREMENT', 'Title and at least one item are required');
    }
    apiErrorFromMatches(
      [
        ...scanContactDetails(body.title),
        ...body.items.flatMap((it) => [...scanContactDetails(it.description), ...scanContactDetails(it.notes)]),
      ],
      'Requirements cannot contain email, phone, links or social handles. Keep communication on the platform.',
    );
    const requirement = await prisma.requirement.create({
      data: {
        schoolId: sid,
        title: body.title,
        academicYear: body.academicYear,
        deadline: body.deadline ? new Date(body.deadline) : undefined,
        status: 'DRAFT',
        createdBy: req.user!.id,
        items: {
          create: body.items.map((it) => ({
            category: it.category,
            description: it.description,
            studentCount: it.studentCount,
            notes: it.notes,
            sizes: it.sizes?.length
              ? { create: it.sizes.map((s) => ({ size: s.size, qty: Number(s.qty) || 0 })) }
              : undefined,
          })),
        },
      },
      include: { items: { include: { sizes: true } } },
    });
    await writeAudit({ req, action: 'CREATE', entity: 'Requirement', entityId: requirement.id, after: requirement });
    res.status(201).json({ success: true, data: requirement });
  }),
);

router.get(
  '/requirements/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const requirement = await prisma.requirement.findFirst({
      where: { id: req.params.id, schoolId: sid },
      include: { items: { include: { sizes: true } }, vendors: true, quotations: { include: { items: true } } },
    });
    if (!requirement) throw ApiError.notFound('REQUIREMENT_NOT_FOUND');
    res.json({ success: true, data: requirement });
  }),
);

router.post(
  '/requirements/:id/send',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const { vendorIds } = req.body as { vendorIds: string[] };
    if (!Array.isArray(vendorIds) || vendorIds.length === 0) throw ApiError.badRequest('VENDORS_REQUIRED');
    if (!(await hasAcceptedSchoolAgreement(sid))) {
      throw ApiError.forbidden('AGREEMENT_REQUIRED', 'Accept the marketplace terms before sending a requirement');
    }
    const requirement = await prisma.requirement.findFirst({ where: { id: req.params.id, schoolId: sid } });
    if (!requirement) throw ApiError.notFound('REQUIREMENT_NOT_FOUND');

    const links = await prisma.schoolVendorLink.findMany({
      where: { schoolId: sid, vendorId: { in: vendorIds }, status: 'ACTIVE' },
    });
    if (links.length === 0) throw ApiError.badRequest('NO_ACTIVE_LINKS', 'None of the selected vendors are linked');

    await prisma.$transaction([
      prisma.requirement.update({ where: { id: requirement.id }, data: { status: 'SENT' } }),
      ...links.map((l) =>
        prisma.requirementVendor.upsert({
          where: { requirementId_vendorId: { requirementId: requirement.id, vendorId: l.vendorId } },
          create: { requirementId: requirement.id, vendorId: l.vendorId, sentAt: new Date() },
          update: { sentAt: new Date() },
        }),
      ),
    ]);
    await writeAudit({ req, action: 'SEND_RFQ', entity: 'Requirement', entityId: requirement.id, after: { vendorIds } });
    await Promise.all(
      links.map((l) =>
        notifyVendorAdmins(l.vendorId, {
          type: 'RFQ_RECEIVED',
          title: 'New requirement (RFQ)',
          body: `You received a new requirement: ${requirement.title}`,
          link: `/vendor/requirements/${requirement.id}`,
        }).catch(() => undefined),
      ),
    );
    res.json({ success: true, data: { sent: links.length } });
  }),
);

router.get(
  '/requirements/:id/quotations',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const requirement = await prisma.requirement.findFirst({ where: { id: req.params.id, schoolId: sid } });
    if (!requirement) throw ApiError.notFound('REQUIREMENT_NOT_FOUND');
    const quotations = await prisma.quotation.findMany({
      where: { requirementId: requirement.id },
      include: { items: true },
      orderBy: { grandTotalPaise: 'asc' },
    });
    const vendors = await prisma.vendor.findMany({
      where: { id: { in: [...new Set(quotations.map((q) => q.vendorId))] } },
      select: { id: true, businessName: true, ratingAvg: true },
    });
    const vm = new Map(vendors.map((v) => [v.id, v]));
    res.json({ success: true, data: quotations.map((q) => ({ ...q, vendor: vm.get(q.vendorId) })) });
  }),
);

router.post(
  '/quotations/:id/accept',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const quotation = await prisma.quotation.findUnique({
      where: { id: req.params.id },
      include: { items: true, requirement: { include: { items: true } } },
    });
    if (!quotation || quotation.schoolId !== sid) throw ApiError.notFound('QUOTATION_NOT_FOUND');
    if (quotation.status !== 'SUBMITTED') throw ApiError.badRequest('QUOTATION_NOT_OPEN', 'This quotation cannot be accepted');
    const alreadyOrdered = await prisma.order.findFirst({ where: { quotationId: quotation.id } });
    if (alreadyOrdered) throw ApiError.conflict('QUOTATION_ALREADY_ACCEPTED', 'An order already exists for this quotation');

    const category = quotation.requirement.items[0]?.category;
    const rule = await resolveCommissionRule(quotation.vendorId, category);

    const order = await prisma.$transaction(async (tx) => {
      const claimed = await tx.quotation.updateMany({ where: { id: quotation.id, status: 'SUBMITTED' }, data: { status: 'ACCEPTED' } });
      if (claimed.count === 0) throw ApiError.conflict('QUOTATION_NOT_OPEN', 'This quotation was already processed');
      await tx.quotation.updateMany({
        where: { requirementId: quotation.requirementId, id: { not: quotation.id }, status: 'SUBMITTED' },
        data: { status: 'REJECTED' },
      });
      const created = await tx.order.create({
        data: {
          orderNo: orderNumber(),
          requirementId: quotation.requirementId,
          quotationId: quotation.id,
          schoolId: sid,
          vendorId: quotation.vendorId,
          subtotalPaise: quotation.subtotalPaise,
          taxPaise: quotation.taxPaise,
          totalPaise: quotation.grandTotalPaise,
          commissionRuleId: rule?.id,
          commissionRateBps: rule?.rateBps ?? 0,
          status: 'ACCEPTED',
          expectedDelivery: quotation.deliveryDate ?? undefined,
          items: {
            create: quotation.items.map((it) => ({
              description: it.description,
              qty: it.qty,
              unitPricePaise: it.unitPricePaise,
              totalPaise: it.totalPaise,
            })),
          },
          history: {
            create: {
              fromStatus: 'QUOTED',
              toStatus: 'ACCEPTED',
              actorId: req.user!.id,
              actorRole: req.user!.role,
              note: 'Quotation accepted by school',
            },
          },
        },
      });
      if (quotation.requirement.status !== 'CLOSED') {
        await tx.requirement.update({ where: { id: quotation.requirementId }, data: { status: 'CLOSED' } });
      }
      return created;
    });

    await writeAudit({ req, action: 'ACCEPT_QUOTATION', entity: 'Order', entityId: order.id, after: order });
    await notifyVendorAdmins(order.vendorId, {
      type: 'QUOTATION_ACCEPTED',
      title: 'Quotation accepted',
      body: `Your quotation was accepted. Order ${order.orderNo} has been created.`,
      link: `/vendor/orders/${order.id}`,
    }).catch(() => undefined);
    res.status(201).json({ success: true, data: order });
  }),
);

router.get(
  '/orders',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where = { schoolId: sid };
    const [rows, total] = await Promise.all([
      prisma.order.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit, include: { items: true } }),
      prisma.order.count({ where }),
    ]);
    const vendors = await prisma.vendor.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.vendorId))] } }, select: { id: true, businessName: true } });
    const vm = new Map(vendors.map((v) => [v.id, v]));
    res.json({ success: true, data: rows.map((r) => ({ ...r, vendor: vm.get(r.vendorId) })), meta: { page, limit, total } });
  }),
);

router.get(
  '/orders/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const order = await prisma.order.findFirst({
      where: { id: req.params.id, schoolId: sid },
      include: { items: true, history: { orderBy: { at: 'asc' } } },
    });
    if (!order) throw ApiError.notFound('ORDER_NOT_FOUND');
    const invoices = await prisma.invoice.findMany({ where: { orderId: order.id } });
    const vendor = await prisma.vendor.findUnique({ where: { id: order.vendorId } });
    res.json({ success: true, data: { ...order, invoices, vendor } });
  }),
);

router.post(
  '/orders/:id/confirm-delivery',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const order = await prisma.order.findFirst({ where: { id: req.params.id, schoolId: sid } });
    if (!order) throw ApiError.notFound('ORDER_NOT_FOUND');
    if (order.status !== 'DISPATCHED' && order.status !== 'DELIVERED') {
      throw ApiError.badRequest('INVALID_STATE', 'Order is not dispatched yet');
    }
    if (order.paymentStatus !== 'PAID') {
      throw ApiError.badRequest('PAYMENT_REQUIRED', 'Payment must be completed before delivery can be confirmed');
    }
    const updated = await prisma.$transaction(async (tx) => {
      const o = await tx.order.update({ where: { id: order.id }, data: { status: 'DELIVERED', deliveredAt: new Date() } });
      await tx.orderHistory.create({
        data: { orderId: order.id, fromStatus: order.status, toStatus: 'DELIVERED', actorId: req.user!.id, actorRole: req.user!.role, note: 'Delivery confirmed by school' },
      });
      return o;
    });
    await writeAudit({ req, action: 'CONFIRM_DELIVERY', entity: 'Order', entityId: order.id });
    res.json({ success: true, data: updated });
  }),
);

router.post(
  '/orders/:id/review',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const { rating, comment } = req.body as { rating: number; comment?: string };
    const order = await prisma.order.findFirst({ where: { id: req.params.id, schoolId: sid } });
    if (!order) throw ApiError.notFound('ORDER_NOT_FOUND');
    if (!['DELIVERED', 'COMPLETED'].includes(order.status)) throw ApiError.badRequest('REVIEW_NOT_ALLOWED', 'You can only review delivered orders');
    const existing = await prisma.review.findUnique({ where: { orderId: order.id } });
    if (existing) throw ApiError.conflict('ALREADY_REVIEWED', 'This order was already reviewed');
    const value = Math.max(1, Math.min(5, Number(rating) || 5));
    await prisma.review.create({ data: { orderId: order.id, schoolId: sid, vendorId: order.vendorId, rating: value, comment } });
    const agg = await prisma.review.aggregate({ where: { vendorId: order.vendorId }, _avg: { rating: true }, _count: { _all: true } });
    await prisma.vendor.update({
      where: { id: order.vendorId },
      data: { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count._all },
    });
    res.status(201).json({ success: true, data: { rating: value } });
  }),
);

router.get(
  '/invoices',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const rows = await prisma.invoice.findMany({ where: { schoolId: sid }, orderBy: { createdAt: 'desc' } });
    res.json({ success: true, data: rows });
  }),
);

router.post(
  '/invoices/:id/pay',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const invoice = await prisma.invoice.findFirst({ where: { id: req.params.id, schoolId: sid } });
    if (!invoice) throw ApiError.notFound('INVOICE_NOT_FOUND');
    if (invoice.status === 'PAID') throw ApiError.conflict('ALREADY_PAID', 'Invoice is already paid');
    if (invoice.status === 'CANCELLED') throw ApiError.badRequest('INVOICE_CANCELLED', 'This invoice was cancelled');
    if (invoice.totalPaise <= 0n) throw ApiError.badRequest('INVALID_INVOICE', 'Invoice amount is invalid');

    const idempotencyKey = `order_invoice:${invoice.id}`;
    let payment = await prisma.payment.findUnique({ where: { idempotencyKey } });
    if (!payment) {
      try {
        payment = await prisma.payment.create({
          data: {
            invoiceId: invoice.id,
            orderId: invoice.orderId,
            amountPaise: invoice.totalPaise,
            method: 'MOCK',
            gatewayOrderId: `mock_order_${invoice.id}`,
            status: 'CREATED',
            idempotencyKey,
          },
        });
      } catch (err) {
        if ((err as { code?: string }).code !== 'P2002') throw err;
        payment = await prisma.payment.findUnique({ where: { idempotencyKey } });
      }
    }
    if (!payment) throw ApiError.conflict('PAYMENT_IN_PROGRESS', 'Payment is already being processed');
    if (payment.status === 'CAPTURED') {
      return res.json({ success: true, data: { payment, gateway: { driver: 'mock', status: 'CAPTURED' }, alreadyPaid: true } });
    }
    if (payment.status === 'REFUNDED') throw ApiError.conflict('PAYMENT_REFUNDED', 'This payment was refunded');
    if (payment.status === 'FAILED') throw ApiError.badRequest('PAYMENT_FAILED', 'Previous payment attempt failed');

    await capturePayment(payment.id);

    const updated = await prisma.payment.findUnique({ where: { id: payment.id } });
    await writeAudit({ req, action: 'PAY_INVOICE', entity: 'Payment', entityId: payment.id });
    res.status(201).json({
      success: true,
      data: { payment: updated, gateway: { driver: 'mock', status: 'CAPTURED' } },
    });
  }),
);

router.get(
  '/payments',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const orders = await prisma.order.findMany({ where: { schoolId: sid }, select: { id: true } });
    const rows = await prisma.payment.findMany({
      where: { orderId: { in: orders.map((o) => o.id) } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: rows });
  }),
);

router.get(
  '/dashboard',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const [orders, pendingRfqs, publishedVacancies, applications, invoices] = await Promise.all([
      prisma.order.count({ where: { schoolId: sid } }),
      prisma.requirement.count({ where: { schoolId: sid, status: 'SENT' } }),
      prisma.vacancy.count({ where: { schoolId: sid, status: 'PUBLISHED' } }),
      prisma.application.count({ where: { schoolId: sid } }),
      prisma.invoice.count({ where: { schoolId: sid, status: { not: 'PAID' } } }),
    ]);
    const recentOrders = await prisma.order.findMany({ where: { schoolId: sid }, orderBy: { createdAt: 'desc' }, take: 5 });
    res.json({ success: true, data: { kpis: { orders, pendingRfqs, publishedVacancies, applications, unpaidInvoices: invoices }, recentOrders } });
  }),
);

export default router;
