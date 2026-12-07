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
import { invoiceNumber } from '../../utils/ids';
import { assertTransition } from '../../services/orderState';
import { notifySchoolAdmins } from '../../utils/notify';
import { requireFeature } from '../../middlewares/guards';
import { scanContactDetails, scanNested } from '../../utils/contactScan';
import { apiErrorFromMatches } from '../../utils/contactGuard';
import { hasAcceptedVendorAgreement } from '../../services/placements';

const router = Router();
router.use(authenticate, authorize('VENDOR_OWNER', 'VENDOR_STAFF'));
router.use(requireFeature('procurement'));

function vendorId(req: Request): string {
  if (!req.user?.vendorId) throw ApiError.forbidden('NO_VENDOR', 'No vendor associated with this account');
  return req.user.vendorId;
}

router.get(
  '/profile',
  asyncHandler(async (req: Request, res: Response) => {
    const vendor = await prisma.vendor.findUnique({ where: { id: vendorId(req) } });
    if (!vendor) throw ApiError.notFound('VENDOR_NOT_FOUND');
    res.json({ success: true, data: vendor });
  }),
);

router.patch(
  '/profile',
  asyncHandler(async (req: Request, res: Response) => {
    const before = await prisma.vendor.findUnique({ where: { id: vendorId(req) } });
    if (!before) throw ApiError.notFound('VENDOR_NOT_FOUND');
    const allowed = ['businessName', 'phone', 'gstNumber', 'panNumber', 'contactPerson', 'address', 'logoUrl', 'serviceAreas', 'categories'];
    const data: Record<string, unknown> = {};
    for (const key of allowed) if (key in req.body) data[key] = req.body[key];
    apiErrorFromMatches(
      scanNested({ businessName: data.businessName, serviceAreas: data.serviceAreas, categories: data.categories, logoUrl: data.logoUrl }),
      'Public vendor fields cannot contain contact details. Keep enquiries on the platform.',
    );
    const vendor = await prisma.vendor.update({ where: { id: before.id }, data });
    await writeAudit({ req, action: 'UPDATE_PROFILE', entity: 'Vendor', entityId: vendor.id, before, after: vendor });
    res.json({ success: true, data: vendor });
  }),
);

router.get(
  '/catalog',
  asyncHandler(async (req: Request, res: Response) => {
    const items = await prisma.catalogItem.findMany({
      where: { vendorId: vendorId(req), deletedAt: null },
      include: { sizes: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: items });
  }),
);

const catalogSchema = z.object({
  name: z.string().min(2),
  itemType: z.enum(['PRODUCT', 'SERVICE', 'COURSE']).default('PRODUCT'),
  category: z.string().min(1),
  subCategory: z.string().optional(),
  description: z.string().optional(),
  images: z.array(z.string()).default([]),
  attributes: z.record(z.any()).optional(),
  pricingUnit: z.string().optional(),
  isActive: z.boolean().default(true),
  sizes: z
    .array(z.object({ label: z.string(), pricePaise: z.coerce.number().int().min(0), stock: z.coerce.number().int().min(0).default(0) }))
    .optional(),
});

router.post(
  '/catalog',
  asyncHandler(async (req: Request, res: Response) => {
    const body = catalogSchema.parse(req.body);
    apiErrorFromMatches(
      scanNested({ name: body.name, description: body.description, attributes: body.attributes }),
      'Catalog listings cannot contain email, phone, links or social handles. Keep enquiries on the platform.',
    );
    const item = await prisma.catalogItem.create({
      data: {
        vendorId: vendorId(req),
        name: body.name,
        itemType: body.itemType,
        category: body.category,
        subCategory: body.subCategory,
        description: body.description,
        images: body.images,
        attributes: body.attributes as Prisma.InputJsonValue | undefined,
        pricingUnit: body.pricingUnit,
        isActive: body.isActive,
        sizes: body.sizes?.length ? { create: body.sizes } : undefined,
      },
      include: { sizes: true },
    });
    await writeAudit({ req, action: 'CREATE', entity: 'CatalogItem', entityId: item.id, after: item });
    res.status(201).json({ success: true, data: item });
  }),
);

router.patch(
  '/catalog/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const vid = vendorId(req);
    const before = await prisma.catalogItem.findFirst({ where: { id: req.params.id, vendorId: vid } });
    if (!before) throw ApiError.notFound('ITEM_NOT_FOUND');
    const body = catalogSchema.partial().parse(req.body);
    apiErrorFromMatches(
      scanNested({ name: body.name, description: body.description, attributes: body.attributes }),
      'Catalog listings cannot contain email, phone, links or social handles.',
    );
    const { sizes, attributes, ...rest } = body;
    const item = await prisma.catalogItem.update({
      where: { id: before.id },
      data: { ...rest, attributes: attributes as Prisma.InputJsonValue | undefined },
      include: { sizes: true },
    });
    await writeAudit({ req, action: 'UPDATE', entity: 'CatalogItem', entityId: item.id, before, after: item });
    res.json({ success: true, data: item });
  }),
);

router.delete(
  '/catalog/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const vid = vendorId(req);
    const item = await prisma.catalogItem.findFirst({ where: { id: req.params.id, vendorId: vid } });
    if (!item) throw ApiError.notFound('ITEM_NOT_FOUND');
    await prisma.catalogItem.update({ where: { id: item.id }, data: { deletedAt: new Date(), isActive: false } });
    await writeAudit({ req, action: 'DELETE', entity: 'CatalogItem', entityId: item.id });
    res.json({ success: true, data: { deleted: true } });
  }),
);

router.post(
  '/catalog/:id/sizes',
  asyncHandler(async (req: Request, res: Response) => {
    const vid = vendorId(req);
    const item = await prisma.catalogItem.findFirst({ where: { id: req.params.id, vendorId: vid } });
    if (!item) throw ApiError.notFound('ITEM_NOT_FOUND');
    const body = z
      .object({ label: z.string(), pricePaise: z.coerce.number().int().min(0), stock: z.coerce.number().int().min(0).default(0) })
      .parse(req.body);
    const size = await prisma.catalogItemSize.create({ data: { itemId: item.id, ...body } });
    res.status(201).json({ success: true, data: size });
  }),
);

router.delete(
  '/catalog/:id/sizes/:sizeId',
  asyncHandler(async (req: Request, res: Response) => {
    const vid = vendorId(req);
    const item = await prisma.catalogItem.findFirst({ where: { id: req.params.id, vendorId: vid } });
    if (!item) throw ApiError.notFound('ITEM_NOT_FOUND');
    await prisma.catalogItemSize.delete({ where: { id: req.params.sizeId } });
    res.json({ success: true, data: { deleted: true } });
  }),
);

router.get(
  '/schools',
  asyncHandler(async (req: Request, res: Response) => {
    const links = await prisma.schoolVendorLink.findMany({ where: { vendorId: vendorId(req) }, orderBy: { createdAt: 'desc' } });
    const schools = await prisma.school.findMany({ where: { id: { in: links.map((l) => l.schoolId) } } });
    const sm = new Map(schools.map((s) => [s.id, s]));
    res.json({ success: true, data: links.map((l) => ({ ...l, school: sm.get(l.schoolId) ?? null })).filter((l) => l.school) });
  }),
);

router.patch(
  '/schools/:linkId',
  asyncHandler(async (req: Request, res: Response) => {
    const { status } = z.object({ status: z.enum(['ACTIVE', 'REJECTED', 'TERMINATED']) }).parse(req.body);
    const link = await prisma.schoolVendorLink.findFirst({ where: { id: req.params.linkId, vendorId: vendorId(req) } });
    if (!link) throw ApiError.notFound('LINK_NOT_FOUND');
    const updated = await prisma.schoolVendorLink.update({
      where: { id: link.id },
      data: { status, approvedAt: status === 'ACTIVE' ? new Date() : undefined },
    });
    await writeAudit({ req, action: `LINK_${status}`, entity: 'SchoolVendorLink', entityId: link.id });
    res.json({ success: true, data: updated });
  }),
);

router.get(
  '/requirements',
  asyncHandler(async (req: Request, res: Response) => {
    const vid = vendorId(req);
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const rvs = await prisma.requirementVendor.findMany({ where: { vendorId: vid }, orderBy: { createdAt: 'desc' } });
    const requirementIds = rvs.map((r) => r.requirementId);
    const where = { id: { in: requirementIds }, deletedAt: null };
    const [rows, total] = await Promise.all([
      prisma.requirement.findMany({
        where,
        include: { items: { include: { sizes: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.requirement.count({ where }),
    ]);
    const schools = await prisma.school.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.schoolId))] } }, select: { id: true, name: true } });
    const sm = new Map(schools.map((s) => [s.id, s]));
    res.json({ success: true, data: rows.map((r) => ({ ...r, school: sm.get(r.schoolId) })), meta: { page, limit, total } });
  }),
);

router.get(
  '/requirements/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const vid = vendorId(req);
    const access = await prisma.requirementVendor.findFirst({ where: { requirementId: req.params.id, vendorId: vid } });
    if (!access) throw ApiError.forbidden('NO_ACCESS', 'This requirement was not sent to you');
    const requirement = await prisma.requirement.findUnique({
      where: { id: req.params.id },
      include: { items: { include: { sizes: true } }, quotations: { where: { vendorId: vid }, include: { items: true } } },
    });
    if (!requirement) throw ApiError.notFound('REQUIREMENT_NOT_FOUND');
    const school = await prisma.school.findUnique({ where: { id: requirement.schoolId }, select: { id: true, name: true, address: true } });
    res.json({ success: true, data: { ...requirement, school } });
  }),
);

router.post(
  '/requirements/:id/quotations',
  asyncHandler(async (req: Request, res: Response) => {
    const vid = vendorId(req);
    const requirement = await prisma.requirement.findUnique({ where: { id: req.params.id }, include: { items: true } });
    if (!requirement) throw ApiError.notFound('REQUIREMENT_NOT_FOUND');
    const access = await prisma.requirementVendor.findFirst({ where: { requirementId: requirement.id, vendorId: vid } });
    if (!access) throw ApiError.forbidden('NO_ACCESS', 'This requirement was not sent to you');
    if (requirement.status === 'CLOSED' || requirement.status === 'CANCELLED') {
      throw ApiError.badRequest('REQUIREMENT_CLOSED', 'This requirement is closed');
    }
    if (!(await hasAcceptedVendorAgreement(vid))) {
      throw ApiError.forbidden('AGREEMENT_REQUIRED', 'Accept the marketplace terms before quoting');
    }

    const body = z
      .object({
        items: z
          .array(
            z.object({
              requirementItemId: z.string().uuid().optional(),
              description: z.string().min(1),
              unitPricePaise: z.coerce.number().int().min(0),
              qty: z.coerce.number().int().min(1),
            }),
          )
          .min(1),
        taxPaise: z.coerce.number().int().min(0).default(0),
        discountPaise: z.coerce.number().int().min(0).default(0),
        deliveryDate: z.string().optional(),
        validTill: z.string().optional(),
        terms: z.string().optional(),
      })
      .parse(req.body);

    apiErrorFromMatches(
      scanContactDetails(body.terms),
      'Quotation terms cannot contain email, phone, links or social handles. Keep communication on the platform.',
    );

    const subtotal = body.items.reduce(
      (sum, it) => sum + BigInt(it.unitPricePaise) * BigInt(it.qty),
      0n,
    );
    const grandTotal = subtotal + BigInt(body.taxPaise) - BigInt(body.discountPaise);

    const quotation = await prisma.quotation.create({
      data: {
        requirementId: requirement.id,
        schoolId: requirement.schoolId,
        vendorId: vid,
        subtotalPaise: subtotal,
        taxPaise: BigInt(body.taxPaise),
        discountPaise: BigInt(body.discountPaise),
        grandTotalPaise: grandTotal < 0n ? 0n : grandTotal,
        deliveryDate: body.deliveryDate ? new Date(body.deliveryDate) : undefined,
        validTill: body.validTill ? new Date(body.validTill) : undefined,
        terms: body.terms,
        status: 'SUBMITTED',
        createdBy: req.user!.id,
        items: {
          create: body.items.map((it) => ({
            requirementItemId: it.requirementItemId,
            description: it.description,
            unitPricePaise: BigInt(it.unitPricePaise),
            qty: it.qty,
            totalPaise: BigInt(it.unitPricePaise) * BigInt(it.qty),
          })),
        },
      },
      include: { items: true },
    });

    await writeAudit({ req, action: 'SUBMIT_QUOTATION', entity: 'Quotation', entityId: quotation.id, after: quotation });
    await notifySchoolAdmins(requirement.schoolId, {
      type: 'QUOTATION_RECEIVED',
      title: 'New quotation received',
      body: `A vendor submitted a quotation for "${requirement.title}".`,
      link: `/school/requirements/${requirement.id}`,
    }).catch(() => undefined);
    res.status(201).json({ success: true, data: quotation });
  }),
);

router.get(
  '/quotations',
  asyncHandler(async (req: Request, res: Response) => {
    const rows = await prisma.quotation.findMany({
      where: { vendorId: vendorId(req) },
      include: { items: true, requirement: { select: { title: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: rows });
  }),
);

router.patch(
  '/quotations/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const vid = vendorId(req);
    const quotation = await prisma.quotation.findFirst({ where: { id: req.params.id, vendorId: vid }, include: { items: true } });
    if (!quotation) throw ApiError.notFound('QUOTATION_NOT_FOUND');
    if (quotation.status !== 'SUBMITTED') throw ApiError.badRequest('QUOTATION_LOCKED', 'Only submitted quotations can be changed');

    if (req.body?.withdraw === true) {
      const updated = await prisma.quotation.update({ where: { id: quotation.id }, data: { status: 'WITHDRAWN' } });
      await writeAudit({ req, action: 'WITHDRAW_QUOTATION', entity: 'Quotation', entityId: quotation.id });
      return res.json({ success: true, data: updated });
    }

    const body = z
      .object({
        taxPaise: z.coerce.number().int().min(0).optional(),
        discountPaise: z.coerce.number().int().min(0).optional(),
        deliveryDate: z.string().optional(),
        validTill: z.string().optional(),
        terms: z.string().optional(),
      })
      .parse(req.body);
    const subtotal = quotation.subtotalPaise;
    const tax = body.taxPaise !== undefined ? BigInt(body.taxPaise) : quotation.taxPaise;
    const discount = body.discountPaise !== undefined ? BigInt(body.discountPaise) : quotation.discountPaise;
    const updated = await prisma.quotation.update({
      where: { id: quotation.id },
      data: {
        taxPaise: tax,
        discountPaise: discount,
        grandTotalPaise: subtotal + tax - discount,
        deliveryDate: body.deliveryDate ? new Date(body.deliveryDate) : undefined,
        validTill: body.validTill ? new Date(body.validTill) : undefined,
        terms: body.terms,
        version: { increment: 1 },
      },
    });
    await writeAudit({ req, action: 'REVISE_QUOTATION', entity: 'Quotation', entityId: quotation.id, after: updated });
    res.json({ success: true, data: updated });
  }),
);

router.get(
  '/orders',
  asyncHandler(async (req: Request, res: Response) => {
    const vid = vendorId(req);
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where = { vendorId: vid };
    const [rows, total] = await Promise.all([
      prisma.order.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit, include: { items: true } }),
      prisma.order.count({ where }),
    ]);
    const schools = await prisma.school.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.schoolId))] } }, select: { id: true, name: true } });
    const sm = new Map(schools.map((s) => [s.id, s]));
    res.json({ success: true, data: rows.map((r) => ({ ...r, school: sm.get(r.schoolId) })), meta: { page, limit, total } });
  }),
);

router.get(
  '/orders/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const vid = vendorId(req);
    const order = await prisma.order.findFirst({
      where: { id: req.params.id, vendorId: vid },
      include: { items: true, history: { orderBy: { at: 'asc' } } },
    });
    if (!order) throw ApiError.notFound('ORDER_NOT_FOUND');
    const invoices = await prisma.invoice.findMany({ where: { orderId: order.id } });
    const school = await prisma.school.findUnique({ where: { id: order.schoolId } });
    res.json({ success: true, data: { ...order, invoices, school } });
  }),
);

router.patch(
  '/orders/:id/status',
  asyncHandler(async (req: Request, res: Response) => {
    const vid = vendorId(req);
    const { status, note } = z
      .object({ status: z.nativeEnum(OrderStatus), note: z.string().optional() })
      .parse(req.body);
    const order = await prisma.order.findFirst({ where: { id: req.params.id, vendorId: vid } });
    if (!order) throw ApiError.notFound('ORDER_NOT_FOUND');
    if (order.frozen) throw ApiError.badRequest('ORDER_FROZEN', 'This order is frozen by the platform admin');
    if (!['IN_PRODUCTION', 'DISPATCHED'].includes(status)) {
      throw ApiError.badRequest('INVALID_STATUS', 'Vendors can only mark orders IN_PRODUCTION or DISPATCHED');
    }
    if (order.paymentStatus !== 'PAID') {
      throw ApiError.badRequest('PAYMENT_REQUIRED', 'The school must complete payment before production or dispatch');
    }
    assertTransition(order.status as OrderStatus, status);
    const updated = await prisma.$transaction(async (tx) => {
      const o = await tx.order.update({ where: { id: order.id }, data: { status } });
      await tx.orderHistory.create({
        data: { orderId: order.id, fromStatus: order.status, toStatus: status, actorId: req.user!.id, actorRole: req.user!.role, note },
      });
      return o;
    });
    await writeAudit({ req, action: 'ORDER_STATUS', entity: 'Order', entityId: order.id, before: { status: order.status }, after: { status } });
    await notifySchoolAdmins(order.schoolId, {
      type: 'ORDER_STATUS',
      title: 'Order status updated',
      body: `Order ${order.orderNo} is now ${status.replace(/_/g, ' ').toLowerCase()}.`,
      link: `/school/orders/${order.id}`,
    }).catch(() => undefined);
    res.json({ success: true, data: updated });
  }),
);

router.post(
  '/orders/:id/invoice',
  asyncHandler(async (req: Request, res: Response) => {
    const vid = vendorId(req);
    const order = await prisma.order.findFirst({ where: { id: req.params.id, vendorId: vid } });
    if (!order) throw ApiError.notFound('ORDER_NOT_FOUND');
    if (['CANCELLED', 'REJECTED'].includes(order.status)) {
      throw ApiError.badRequest('ORDER_CLOSED', 'Cannot raise an invoice for a cancelled or rejected order');
    }
    const existing = await prisma.invoice.findFirst({ where: { orderId: order.id } });
    if (existing) return res.json({ success: true, data: existing });

    const invoice = await prisma.invoice.create({
      data: {
        invoiceNo: invoiceNumber(),
        orderId: order.id,
        schoolId: order.schoolId,
        vendorId: order.vendorId,
        subtotalPaise: order.subtotalPaise,
        taxPaise: order.taxPaise,
        totalPaise: order.totalPaise,
        dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
        status: 'ISSUED',
      },
    });
    await writeAudit({ req, action: 'GENERATE_INVOICE', entity: 'Invoice', entityId: invoice.id });
    await notifySchoolAdmins(order.schoolId, {
      type: 'INVOICE_RECEIVED',
      title: 'New invoice',
      body: `Invoice ${invoice.invoiceNo} was generated for order ${order.orderNo}.`,
      link: `/school/invoices`,
    }).catch(() => undefined);
    res.status(201).json({ success: true, data: invoice });
  }),
);

router.get(
  '/earnings',
  asyncHandler(async (req: Request, res: Response) => {
    const vid = vendorId(req);
    const orders = await prisma.order.findMany({ where: { vendorId: vid }, orderBy: { createdAt: 'desc' } });
    const entries = await prisma.ledgerEntry.findMany({ where: { orderId: { in: orders.map((o) => o.id) } } });
    const map = new Map<string, { commission: bigint; gst: bigint; payable: bigint; gross: bigint }>();
    for (const e of entries) {
      const rec = map.get(e.orderId) ?? { commission: 0n, gst: 0n, payable: 0n, gross: 0n };
      if (e.account === 'PLATFORM_COMMISSION' && e.direction === 'CREDIT') rec.commission += e.amountPaise;
      if (e.account === 'GST_ON_COMMISSION' && e.direction === 'CREDIT') rec.gst += e.amountPaise;
      if (e.account === 'VENDOR_PAYABLE' && e.direction === 'CREDIT') rec.payable += e.amountPaise;
      if (e.account === 'SCHOOL' && e.direction === 'DEBIT') rec.gross += e.amountPaise;
      map.set(e.orderId, rec);
    }
    const totals = orders.reduce(
      (acc, o) => {
        const rec = map.get(o.id);
        acc.gross += rec?.gross ?? 0n;
        acc.commission += rec?.commission ?? 0n;
        acc.gst += rec?.gst ?? 0n;
        acc.payable += rec?.payable ?? 0n;
        return acc;
      },
      { gross: 0n, commission: 0n, gst: 0n, payable: 0n },
    );
    res.json({
      success: true,
      data: {
        totals,
        orders: orders.map((o) => ({ ...o, split: map.get(o.id) ?? { gross: 0n, commission: 0n, gst: 0n, payable: 0n } })),
      },
    });
  }),
);

router.get(
  '/settlements',
  asyncHandler(async (req: Request, res: Response) => {
    const rows = await prisma.settlement.findMany({
      where: { vendorId: vendorId(req) },
      include: { orders: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: rows });
  }),
);

router.get(
  '/dashboard',
  asyncHandler(async (req: Request, res: Response) => {
    const vid = vendorId(req);
    const [openRfqs, quotations, orders, pendingSettlements] = await Promise.all([
      prisma.requirementVendor.count({ where: { vendorId: vid } }),
      prisma.quotation.count({ where: { vendorId: vid, status: 'SUBMITTED' } }),
      prisma.order.count({ where: { vendorId: vid } }),
      prisma.settlement.count({ where: { vendorId: vid, status: 'PENDING' } }),
    ]);
    const recentOrders = await prisma.order.findMany({ where: { vendorId: vid }, orderBy: { createdAt: 'desc' }, take: 5 });
    res.json({ success: true, data: { kpis: { openRfqs, quotations, orders, pendingSettlements }, recentOrders } });
  }),
);

router.get(
  '/agreements',
  asyncHandler(async (req: Request, res: Response) => {
    const rows = await prisma.agreementAcceptance.findMany({
      where: { vendorId: vendorId(req) },
      orderBy: { acceptedAt: 'desc' },
    });
    res.json({ success: true, data: rows });
  }),
);

router.post(
  '/agreements/accept',
  asyncHandler(async (req: Request, res: Response) => {
    const body = z
      .object({ type: z.enum(['VENDOR_TOS']).default('VENDOR_TOS'), version: z.string().default('2026-01') })
      .parse(req.body ?? {});
    const row = await prisma.agreementAcceptance.create({
      data: { userId: req.user!.id, vendorId: vendorId(req), type: body.type, version: body.version, ip: req.ip },
    });
    res.status(201).json({ success: true, data: row });
  }),
);

export default router;
