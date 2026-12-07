import { Router, Request, Response } from 'express';
import { Prisma, VacancyStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { writeAudit } from '../../utils/audit';
import { getPagination } from '../../utils/pagination';
import { notifySchoolAdmins } from '../../utils/notify';
import { requireAdminPermission } from '../../middlewares/adminPermission';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'SUPER_ADMIN'));
router.use(requireAdminPermission('manage_vacancies'));

router.get(
  '/vacancies',
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where: Prisma.VacancyWhereInput = {
      ...(req.query.status ? { status: String(req.query.status) as VacancyStatus } : {}),
      ...(req.query.schoolId ? { schoolId: String(req.query.schoolId) } : {}),
      ...(req.query.q
        ? { OR: [{ title: { contains: String(req.query.q), mode: 'insensitive' } }, { subject: { contains: String(req.query.q), mode: 'insensitive' } }] }
        : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.vacancy.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.vacancy.count({ where }),
    ]);
    const schools = await prisma.school.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.schoolId))] } }, select: { id: true, name: true } });
    const sm = new Map(schools.map((s) => [s.id, s]));
    res.json({ success: true, data: rows.map((r) => ({ ...r, school: sm.get(r.schoolId) })), meta: { page, limit, total } });
  }),
);

router.patch(
  '/vacancies/:id/moderate',
  asyncHandler(async (req: Request, res: Response) => {
    const { action, reason } = z
      .object({ action: z.enum(['approve', 'reject', 'unpublish', 'publish']), reason: z.string().optional() })
      .parse(req.body);
    const vacancy = await prisma.vacancy.findUnique({ where: { id: req.params.id } });
    if (!vacancy) throw ApiError.notFound('VACANCY_NOT_FOUND');

    const data: Prisma.VacancyUpdateInput = {};
    if (action === 'approve' || action === 'publish') {
      data.status = 'PUBLISHED';
      data.publishedAt = new Date();
      data.approvedBy = req.user!.id;
      data.rejectionReason = null;
    } else if (action === 'reject') {
      data.status = 'REJECTED';
      data.rejectionReason = reason ?? 'Rejected by admin';
    } else {
      data.status = 'UNPUBLISHED';
    }
    const updated = await prisma.vacancy.update({ where: { id: vacancy.id }, data });
    await writeAudit({ req, action: `MODERATE_${action.toUpperCase()}`, entity: 'Vacancy', entityId: vacancy.id, before: { status: vacancy.status }, after: { status: updated.status } });
    await notifySchoolAdmins(vacancy.schoolId, {
      type: 'VACANCY_MODERATED',
      title: `Vacancy ${action}d`,
      body: `Your vacancy "${vacancy.title}" was ${action}d by the platform team.${reason ? ` Reason: ${reason}` : ''}`,
      link: `/school/vacancies/${vacancy.id}`,
    }).catch(() => undefined);
    res.json({ success: true, data: updated });
  }),
);

router.get(
  '/applications',
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where: Prisma.ApplicationWhereInput = {
      ...(req.query.status ? { status: String(req.query.status) as never } : {}),
      ...(req.query.schoolId ? { schoolId: String(req.query.schoolId) } : {}),
      ...(req.query.vacancyId ? { vacancyId: String(req.query.vacancyId) } : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.application.findMany({ where, orderBy: { appliedAt: 'desc' }, skip, take: limit }),
      prisma.application.count({ where }),
    ]);
    res.json({ success: true, data: rows, meta: { page, limit, total } });
  }),
);

router.get(
  '/enquiries',
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where: Prisma.EnquiryWhereInput = req.query.status ? { status: String(req.query.status) as never } : {};
    const [rows, total] = await Promise.all([
      prisma.enquiry.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.enquiry.count({ where }),
    ]);
    res.json({ success: true, data: rows, meta: { page, limit, total } });
  }),
);

router.patch(
  '/enquiries/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const { status } = z
      .object({ status: z.enum(['NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']) })
      .parse(req.body);
    const enquiry = await prisma.enquiry.update({
      where: { id: req.params.id },
      data: { status, handledBy: req.user!.id },
    });
    await writeAudit({ req, action: 'UPDATE_ENQUIRY', entity: 'Enquiry', entityId: enquiry.id, after: { status } });
    res.json({ success: true, data: enquiry });
  }),
);

export default router;
