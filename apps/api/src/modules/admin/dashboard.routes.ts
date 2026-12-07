import { Router, Request, Response } from 'express';
import { prisma } from '../../config/db';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { asyncHandler } from '../../utils/asyncHandler';
import { getPagination } from '../../utils/pagination';
import { requireAdminPermission } from '../../middlewares/adminPermission';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'SUPER_ADMIN'));
router.use('/dashboard', requireAdminPermission('view_dashboard'));
router.use('/audit-logs', requireAdminPermission('view_audit'));
router.use('/reports', requireAdminPermission('view_reports'));
router.use('/transactions', requireAdminPermission('manage_commerce'));
router.use('/commission', requireAdminPermission('manage_commerce'));

router.get(
  '/dashboard',
  asyncHandler(async (_req: Request, res: Response) => {
    const [
      schools,
      vendors,
      orders,
      orderAgg,
      commissionAgg,
      pendingSettlements,
      openVacancies,
      applications,
      enquiries,
    ] = await Promise.all([
      prisma.school.count({ where: { deletedAt: null } }),
      prisma.vendor.count({ where: { deletedAt: null } }),
      prisma.order.count(),
      prisma.order.aggregate({ _sum: { totalPaise: true }, where: { status: { notIn: ['CANCELLED', 'REJECTED'] } } }),
      prisma.ledgerEntry.aggregate({
        _sum: { amountPaise: true },
        where: { account: 'PLATFORM_COMMISSION', direction: 'CREDIT' },
      }),
      prisma.settlement.count({ where: { status: 'PENDING' } }),
      prisma.vacancy.count({ where: { status: 'PUBLISHED' } }),
      prisma.application.count(),
      prisma.enquiry.count({ where: { status: 'NEW' } }),
    ]);

    const recentOrders = await prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 8 });
    const recentApplications = await prisma.application.findMany({ orderBy: { appliedAt: 'desc' }, take: 8 });

    const commissionByMonth = await prisma.$queryRaw<Array<{ month: string; total: bigint }>>`
      SELECT to_char(date_trunc('month', "at"), 'YYYY-MM') AS month, SUM("amount_paise") AS total
      FROM "ledger_entries"
      WHERE "account" = 'PLATFORM_COMMISSION' AND "direction" = 'CREDIT'
      GROUP BY 1 ORDER BY 1 DESC LIMIT 6
    `;

    res.json({
      success: true,
      data: {
        kpis: {
          schools,
          vendors,
          orders,
          totalOrderValuePaise: orderAgg._sum.totalPaise ?? 0n,
          commissionEarnedPaise: commissionAgg._sum.amountPaise ?? 0n,
          pendingSettlements,
          openVacancies,
          applications,
          newEnquiries: enquiries,
        },
        recentOrders,
        recentApplications,
        commissionByMonth: commissionByMonth.map((r) => ({ month: r.month, totalPaise: r.total })),
      },
    });
  }),
);

router.get(
  '/audit-logs',
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const entity = req.query.entity as string | undefined;
    const actorId = req.query.actorId as string | undefined;
    const where = {
      ...(entity ? { entity } : {}),
      ...(actorId ? { actorId } : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.auditLog.findMany({ where, orderBy: { at: 'desc' }, skip, take: limit }),
      prisma.auditLog.count({ where }),
    ]);
    res.json({ success: true, data: rows, meta: { page, limit, total } });
  }),
);

router.get(
  '/transactions',
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const [rows, total] = await Promise.all([
      prisma.payment.findMany({
        where: { status: 'CAPTURED' },
        orderBy: { paidAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.payment.count({ where: { status: 'CAPTURED' } }),
    ]);
    const paymentIds = rows.map((r) => r.id);
    const entries = await prisma.ledgerEntry.findMany({ where: { paymentId: { in: paymentIds } } });
    const grouped = new Map<string, Record<string, bigint>>();
    for (const e of entries) {
      const g = grouped.get(e.paymentId) ?? {};
      const key = `${e.account}_${e.direction}`;
      g[key] = (g[key] ?? 0n) + e.amountPaise;
      grouped.set(e.paymentId, g);
    }
    res.json({
      success: true,
      data: rows.map((p) => ({
        ...p,
        split: {
          commissionPaise: grouped.get(p.id)?.PLATFORM_COMMISSION_CREDIT ?? 0n,
          gstOnCommissionPaise: grouped.get(p.id)?.GST_ON_COMMISSION_CREDIT ?? 0n,
          vendorPayablePaise: grouped.get(p.id)?.VENDOR_PAYABLE_CREDIT ?? 0n,
        },
      })),
      meta: { page, limit, total },
    });
  }),
);

router.get(
  '/commission/summary',
  asyncHandler(async (_req: Request, res: Response) => {
    const [byAccount, byMonth] = await Promise.all([
      prisma.ledgerEntry.groupBy({
        by: ['account', 'direction'],
        _sum: { amountPaise: true },
        where: { account: { in: ['PLATFORM_COMMISSION', 'GST_ON_COMMISSION', 'VENDOR_PAYABLE'] } },
      }),
      prisma.$queryRaw<Array<{ month: string; commission: bigint; gst: bigint }>>`
        SELECT to_char(date_trunc('month', "at"), 'YYYY-MM') AS month,
          SUM(CASE WHEN "account" = 'PLATFORM_COMMISSION' THEN "amount_paise" ELSE 0 END) AS commission,
          SUM(CASE WHEN "account" = 'GST_ON_COMMISSION' THEN "amount_paise" ELSE 0 END) AS gst
        FROM "ledger_entries" GROUP BY 1 ORDER BY 1 DESC LIMIT 12
      `,
    ]);
    res.json({ success: true, data: { byAccount, byMonth } });
  }),
);

router.get(
  '/reports/summary',
  asyncHandler(async (_req: Request, res: Response) => {
    const [byStatus, bySchool, byVendor] = await Promise.all([
      prisma.order.groupBy({ by: ['status'], _count: { _all: true }, _sum: { totalPaise: true } }),
      prisma.$queryRaw<Array<{ school_id: string; name: string; total: bigint; orders: bigint }>>`
        SELECT o."school_id", s."name", SUM(o."total_paise") AS total, COUNT(*) AS orders
        FROM "orders" o JOIN "schools" s ON s."id" = o."school_id"
        GROUP BY 1,2 ORDER BY total DESC LIMIT 10
      `,
      prisma.$queryRaw<Array<{ vendor_id: string; business_name: string; total: bigint; orders: bigint }>>`
        SELECT o."vendor_id", v."business_name", SUM(o."total_paise") AS total, COUNT(*) AS orders
        FROM "orders" o JOIN "vendors" v ON v."id" = o."vendor_id"
        GROUP BY 1,2 ORDER BY total DESC LIMIT 10
      `,
    ]);
    res.json({ success: true, data: { byStatus, bySchool, byVendor } });
  }),
);

export default router;
