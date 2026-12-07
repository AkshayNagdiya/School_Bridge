import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { requireFeature } from '../../middlewares/guards';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { getPagination } from '../../utils/pagination';
import { creditWallet, getWalletSummary } from '../../services/wallet';
import { payPlacementInvoice } from '../../services/placements';
import { upload } from '../../middlewares/upload';
import { saveUploadedFile } from '../../utils/storage';

const router = Router();
router.use(authenticate, authorize('SCHOOL_ADMIN'));
router.use(requireFeature('hiring'));

function schoolId(req: Request): string {
  if (!req.user?.schoolId) throw ApiError.forbidden('NO_SCHOOL');
  return req.user.schoolId;
}

router.get(
  '/wallet',
  asyncHandler(async (req: Request, res: Response) => {
    res.json({ success: true, data: await getWalletSummary(schoolId(req)) });
  }),
);

router.post(
  '/wallet/topup',
  asyncHandler(async (req: Request, res: Response) => {
    const { amountPaise } = z.object({ amountPaise: z.coerce.number().int().min(100) }).parse(req.body);
    const result = await creditWallet(
      schoolId(req),
      BigInt(amountPaise),
      'TOPUP',
      'Wallet top-up (mock gateway)',
      req.user!.id,
      `mock_topup_${Date.now()}`,
    );
    res.status(201).json({ success: true, data: result });
  }),
);

router.post(
  '/placements/offer-letter',
  upload.single('offer'),
  asyncHandler(async (req: Request, res: Response) => {
    if (!req.file) throw ApiError.badRequest('FILE_REQUIRED', 'Upload a PDF or Word offer letter');
    const saved = await saveUploadedFile(req.file.buffer, req.file.originalname, 'documents', req.file.mimetype);
    res.status(201).json({ success: true, data: { key: saved.key, name: req.file.originalname, size: saved.size } });
  }),
);

router.get(
  '/placements',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where = { schoolId: sid, ...(req.query.status ? { status: String(req.query.status) as never } : {}) };
    const [rows, total] = await Promise.all([
      prisma.placement.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.placement.count({ where }),
    ]);
    const invoices = await prisma.placementInvoice.findMany({ where: { placementId: { in: rows.map((r) => r.id) } } });
    const im = new Map(invoices.map((i) => [i.placementId, i]));
    const vacancies = await prisma.vacancy.findMany({ where: { id: { in: rows.map((r) => r.vacancyId) } }, select: { id: true, title: true } });
    const vm = new Map(vacancies.map((v) => [v.id, v]));
    res.json({
      success: true,
      data: rows.map((r) => ({ ...r, invoice: im.get(r.id) ?? null, vacancy: vm.get(r.vacancyId) ?? null })),
      meta: { page, limit, total },
    });
  }),
);

router.get(
  '/placements/invoices',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where = { schoolId: sid, ...(req.query.status ? { status: String(req.query.status) as never } : {}) };
    const [rows, total] = await Promise.all([
      prisma.placementInvoice.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.placementInvoice.count({ where }),
    ]);
    res.json({ success: true, data: rows, meta: { page, limit, total } });
  }),
);

router.post(
  '/placements/invoices/:id/pay',
  asyncHandler(async (req: Request, res: Response) => {
    const result = await payPlacementInvoice(req.params.id, schoolId(req), req.user!.id);
    res.json({ success: true, data: result });
  }),
);

router.get(
  '/agreements',
  asyncHandler(async (req: Request, res: Response) => {
    const rows = await prisma.agreementAcceptance.findMany({
      where: { schoolId: schoolId(req) },
      orderBy: { acceptedAt: 'desc' },
    });
    res.json({ success: true, data: rows });
  }),
);

router.post(
  '/agreements/accept',
  asyncHandler(async (req: Request, res: Response) => {
    const body = z
      .object({ type: z.enum(['SCHOOL_TOS', 'HIRING_TERMS']).default('HIRING_TERMS'), version: z.string().default('2026-01') })
      .parse(req.body ?? {});
    const row = await prisma.agreementAcceptance.create({
      data: {
        userId: req.user!.id,
        schoolId: schoolId(req),
        type: body.type === 'HIRING_TERMS' ? 'SCHOOL_TOS' : body.type,
        version: body.version,
        ip: req.ip,
      },
    });
    res.status(201).json({ success: true, data: row });
  }),
);

export default router;
