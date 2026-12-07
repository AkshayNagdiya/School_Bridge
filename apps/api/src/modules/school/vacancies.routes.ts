import { Router, Request, Response } from 'express';
import { ApplicationStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { writeAudit } from '../../utils/audit';
import { getPagination } from '../../utils/pagination';
import { slugify } from '../../utils/ids';
import { createSignedFileUrl } from '../../utils/storage';
import { sendEmail } from '../../utils/email';
import { requireFeature } from '../../middlewares/guards';
import { maskEmail, maskPhone, scanContactDetails } from '../../utils/contactScan';
import { getSetting } from '../../utils/settings';
import { apiErrorFromMatches } from '../../utils/contactGuard';
import { debitWallet } from '../../services/wallet';
import { declarePlacement, hasAcceptedSchoolAgreement } from '../../services/placements';

const router = Router();
router.use(authenticate, authorize('SCHOOL_ADMIN'));
router.use(requireFeature('hiring'));

type ApplicationRow = {
  resumeKey?: string | null;
  ip?: string | null;
  contactUnlockedAt?: Date | null;
  [key: string]: unknown;
};

function serializeApplication<T extends ApplicationRow>(application: T, unlocked: boolean) {
  const { resumeKey, ip, ...rest } = application;
  void ip;
  return {
    ...rest,
    email: unlocked ? rest.email : maskEmail(String(rest.email ?? '')),
    phone: unlocked ? rest.phone : maskPhone(rest.phone as string | undefined),
    contactLocked: !unlocked,
    resumeAvailable: Boolean(resumeKey),
    resumeUrl: unlocked && resumeKey ? createSignedFileUrl(resumeKey, 600) : null,
  };
}

async function applicationUnlocked(application: { id: string; contactUnlockedAt?: Date | null; status: string }) {
  if (application.contactUnlockedAt || application.status === 'HIRED') return true;
  const unlock = await prisma.contactUnlock.findUnique({ where: { applicationId: application.id } });
  return Boolean(unlock);
}

async function unlockedApplicationIds(applications: Array<{ id: string; contactUnlockedAt?: Date | null; status: string }>) {
  const ids = applications.filter((a) => a.contactUnlockedAt || a.status === 'HIRED').map((a) => a.id);
  const unlocks = await prisma.contactUnlock.findMany({ where: { applicationId: { in: applications.map((a) => a.id) } } });
  return new Set([...ids, ...unlocks.map((u) => u.applicationId)]);
}

function schoolId(req: Request): string {
  if (!req.user?.schoolId) throw ApiError.forbidden('NO_SCHOOL', 'No school associated with this account');
  return req.user.schoolId;
}

async function moderationEnabled(): Promise<boolean> {
  const setting = await prisma.systemSetting.findUnique({ where: { key: 'vacancy_moderation' } });
  const value = setting?.value as { enabled?: boolean } | undefined;
  return Boolean(value?.enabled);
}

router.get(
  '/vacancies',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where = { schoolId: sid, deletedAt: null };
    const [rows, total] = await Promise.all([
      prisma.vacancy.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.vacancy.count({ where }),
    ]);
    res.json({ success: true, data: rows, meta: { page, limit, total } });
  }),
);

const vacancySchema = z.object({
  title: z.string().min(2),
  department: z.string().optional(),
  subject: z.string().optional(),
  jobType: z.string().default('FULL_TIME'),
  qualification: z.string().optional(),
  experienceMin: z.coerce.number().int().optional(),
  experienceMax: z.coerce.number().int().optional(),
  salaryMin: z.coerce.number().int().optional(),
  salaryMax: z.coerce.number().int().optional(),
  showSalary: z.boolean().default(true),
  openings: z.coerce.number().int().min(1).default(1),
  city: z.string().optional(),
  state: z.string().optional(),
  description: z.string().min(10),
  responsibilities: z.array(z.string()).default([]),
  lastDate: z.string(),
});

router.post(
  '/vacancies',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const body = vacancySchema.parse(req.body);
    apiErrorFromMatches(
      [...scanContactDetails(body.description), ...body.responsibilities.flatMap((r) => scanContactDetails(r))],
      'Job posts cannot contain email, phone, links or social handles. Keep all communication on the platform.',
    );
    const moderation = await moderationEnabled();
    const vacancy = await prisma.vacancy.create({
      data: {
        schoolId: sid,
        title: body.title,
        slug: slugify(body.title),
        department: body.department,
        subject: body.subject,
        jobType: body.jobType,
        qualification: body.qualification,
        experienceMin: body.experienceMin,
        experienceMax: body.experienceMax,
        salaryMin: body.salaryMin,
        salaryMax: body.salaryMax,
        showSalary: body.showSalary,
        openings: body.openings,
        city: body.city,
        state: body.state,
        description: body.description,
        responsibilities: body.responsibilities,
        lastDate: new Date(body.lastDate),
        status: moderation ? 'PENDING_APPROVAL' : 'PUBLISHED',
        publishedAt: moderation ? null : new Date(),
        createdBy: req.user!.id,
      },
    });
    await writeAudit({ req, action: 'CREATE', entity: 'Vacancy', entityId: vacancy.id, after: vacancy });
    res.status(201).json({ success: true, data: vacancy });
  }),
);

router.get(
  '/vacancies/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const vacancy = await prisma.vacancy.findFirst({ where: { id: req.params.id, schoolId: sid } });
    if (!vacancy) throw ApiError.notFound('VACANCY_NOT_FOUND');
    const applications = await prisma.application.findMany({
      where: { vacancyId: vacancy.id },
      orderBy: { appliedAt: 'desc' },
    });
    const unlocked = await unlockedApplicationIds(applications);
    res.json({ success: true, data: { ...vacancy, applications: applications.map((a) => serializeApplication(a, unlocked.has(a.id))) } });
  }),
);

router.patch(
  '/vacancies/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const before = await prisma.vacancy.findFirst({ where: { id: req.params.id, schoolId: sid } });
    if (!before) throw ApiError.notFound('VACANCY_NOT_FOUND');
    const body = vacancySchema.partial().parse(req.body);
    apiErrorFromMatches(
      [...scanContactDetails(body.description), ...(body.responsibilities ?? []).flatMap((r) => scanContactDetails(r))],
      'Job posts cannot contain email, phone, links or social handles.',
    );
    const vacancy = await prisma.vacancy.update({
      where: { id: before.id },
      data: { ...body, lastDate: body.lastDate ? new Date(body.lastDate) : undefined },
    });
    await writeAudit({ req, action: 'UPDATE', entity: 'Vacancy', entityId: vacancy.id, before, after: vacancy });
    res.json({ success: true, data: vacancy });
  }),
);

router.delete(
  '/vacancies/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const vacancy = await prisma.vacancy.findFirst({ where: { id: req.params.id, schoolId: sid } });
    if (!vacancy) throw ApiError.notFound('VACANCY_NOT_FOUND');
    if (vacancy.status !== 'DRAFT') throw ApiError.badRequest('ONLY_DRAFT_DELETABLE', 'Only draft vacancies can be deleted');
    await prisma.vacancy.update({ where: { id: vacancy.id }, data: { deletedAt: new Date(), status: 'CLOSED' } });
    await writeAudit({ req, action: 'DELETE', entity: 'Vacancy', entityId: vacancy.id });
    res.json({ success: true, data: { deleted: true } });
  }),
);

router.post(
  '/vacancies/:id/publish',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const vacancy = await prisma.vacancy.findFirst({ where: { id: req.params.id, schoolId: sid } });
    if (!vacancy) throw ApiError.notFound('VACANCY_NOT_FOUND');
    if (!(await hasAcceptedSchoolAgreement(sid))) {
      throw ApiError.forbidden('AGREEMENT_REQUIRED', 'Please accept the hiring terms before publishing a vacancy');
    }
    const moderation = await moderationEnabled();
    const updated = await prisma.vacancy.update({
      where: { id: vacancy.id },
      data: {
        status: moderation ? 'PENDING_APPROVAL' : 'PUBLISHED',
        publishedAt: moderation ? null : new Date(),
      },
    });
    await writeAudit({ req, action: 'PUBLISH', entity: 'Vacancy', entityId: vacancy.id, after: { status: updated.status } });
    res.json({ success: true, data: updated });
  }),
);

router.post(
  '/vacancies/:id/close',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const { filled, reason } = req.body as { filled?: boolean; reason?: string };
    const vacancy = await prisma.vacancy.findFirst({ where: { id: req.params.id, schoolId: sid } });
    if (!vacancy) throw ApiError.notFound('VACANCY_NOT_FOUND');
    const unresolved = await prisma.application.count({
      where: { vacancyId: vacancy.id, status: { in: ['SHORTLISTED', 'INTERVIEW', 'OFFERED'] } },
    });
    if (unresolved > 0) {
      throw ApiError.conflict(
        'UNRESOLVED_APPLICANTS',
        `${unresolved} applicant(s) still have no final outcome. Mark them hired or rejected before closing.`,
        { unresolved },
      );
    }
    if (filled) {
      const hires = await prisma.placement.count({ where: { vacancyId: vacancy.id } });
      if (hires === 0) {
        throw ApiError.conflict(
          'NO_HIRE_RECORDED',
          'This vacancy cannot be marked filled without a recorded placement. Use the hire action on the selected applicant.',
        );
      }
    }
    const updated = await prisma.vacancy.update({
      where: { id: vacancy.id },
      data: { status: filled ? 'FILLED' : 'CLOSED', closureReason: reason ?? (filled ? 'Filled' : 'Closed') },
    });
    await writeAudit({ req, action: 'CLOSE', entity: 'Vacancy', entityId: vacancy.id, after: { status: updated.status } });
    res.json({ success: true, data: updated });
  }),
);

router.get(
  '/vacancies/:id/applications',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const vacancy = await prisma.vacancy.findFirst({ where: { id: req.params.id, schoolId: sid } });
    if (!vacancy) throw ApiError.notFound('VACANCY_NOT_FOUND');
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where: Prisma.ApplicationWhereInput = {
      vacancyId: vacancy.id,
      ...(req.query.status ? { status: String(req.query.status) as ApplicationStatus } : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.application.findMany({ where, orderBy: { appliedAt: 'desc' }, skip, take: limit }),
      prisma.application.count({ where }),
    ]);
    const unlocked = await unlockedApplicationIds(rows);
    res.json({ success: true, data: rows.map((a) => serializeApplication(a, unlocked.has(a.id))), meta: { page, limit, total } });
  }),
);

router.get(
  '/applications',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const where: Prisma.ApplicationWhereInput = {
      schoolId: sid,
      ...(req.query.status ? { status: String(req.query.status) as ApplicationStatus } : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.application.findMany({ where, orderBy: { appliedAt: 'desc' }, skip, take: limit }),
      prisma.application.count({ where }),
    ]);
    const vacancies = await prisma.vacancy.findMany({
      where: { id: { in: [...new Set(rows.map((r) => r.vacancyId))] } },
      select: { id: true, title: true, slug: true },
    });
    const vm = new Map(vacancies.map((v) => [v.id, v]));
    const unlocked = await unlockedApplicationIds(rows);
    res.json({
      success: true,
      data: rows.map((r) => ({ ...serializeApplication(r, unlocked.has(r.id)), vacancy: vm.get(r.vacancyId) })),
      meta: { page, limit, total },
    });
  }),
);

router.post(
  '/applications/:id/unlock-contact',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const application = await prisma.application.findFirst({ where: { id: req.params.id, schoolId: sid } });
    if (!application) throw ApiError.notFound('APPLICATION_NOT_FOUND');
    if (application.status === 'HIRED') {
      return res.json({ success: true, data: { ...serializeApplication(application, true), alreadyUnlocked: true } });
    }
    if (['REJECTED', 'WITHDRAWN'].includes(application.status)) {
      throw ApiError.badRequest('APPLICATION_CLOSED', 'This application is closed and can no longer be unlocked');
    }
    const already = await prisma.contactUnlock.findUnique({ where: { applicationId: application.id } });
    if (already || application.contactUnlockedAt) {
      return res.json({ success: true, data: { ...serializeApplication(application, true), alreadyUnlocked: true } });
    }
    const feeRaw = await getSetting<number>('hiring_unlock_fee_paise', 9900);
    const feePaise = BigInt(Math.max(0, Number(feeRaw) || 0));
    const outcome = await prisma.$transaction(async (tx) => {
      const claimed = await tx.application.updateMany({
        where: { id: application.id, schoolId: sid, contactUnlockedAt: null },
        data: { contactUnlockedAt: new Date() },
      });
      if (claimed.count === 0) return { alreadyUnlocked: true };
      if (feePaise > 0n) {
        await debitWallet(tx, sid, feePaise, `Candidate contact unlock (${application.referenceCode})`, req.user!.id, `contact:${application.id}`);
      }
      await tx.contactUnlock.create({ data: { applicationId: application.id, schoolId: sid, feePaise, unlockedBy: req.user!.id } });
      return { alreadyUnlocked: false };
    });
    if (outcome.alreadyUnlocked) {
      const refreshed = await prisma.application.findUnique({ where: { id: application.id } });
      return res.json({ success: true, data: { ...serializeApplication(refreshed!, true), alreadyUnlocked: true } });
    }
    await writeAudit({ req, action: 'UNLOCK_CONTACT', entity: 'Application', entityId: application.id, after: { feePaise: feePaise.toString() } });
    const refreshed = await prisma.application.findUnique({ where: { id: application.id } });
    res.json({ success: true, data: { ...serializeApplication(refreshed!, true), feePaise: feePaise.toString() } });
  }),
);

router.post(
  '/applications/:id/hire',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    if (!(await hasAcceptedSchoolAgreement(sid))) {
      throw ApiError.forbidden('AGREEMENT_REQUIRED', 'Accept the hiring terms before recording a placement');
    }
    const body = z
      .object({
        annualCtcPaise: z.coerce.number().int().min(0).optional(),
        offerLetterKey: z.string().optional(),
        joiningDate: z.string().datetime().optional(),
        notes: z.string().max(2000).optional(),
      })
      .parse(req.body);
    const result = await declarePlacement({
      applicationId: req.params.id,
      schoolId: sid,
      userId: req.user!.id,
      annualCtcPaise: body.annualCtcPaise != null ? BigInt(body.annualCtcPaise) : null,
      offerLetterKey: body.offerLetterKey ?? null,
      joiningDate: body.joiningDate ? new Date(body.joiningDate) : null,
      notes: body.notes ?? null,
    });
    await writeAudit({
      req,
      action: 'DECLARE_HIRE',
      entity: 'Placement',
      entityId: result.placement.id,
      after: { feePaise: result.placement.feePaise.toString(), paid: result.paid },
    });
    res.status(201).json({
      success: true,
      data: { placement: result.placement, invoice: result.invoice, paid: result.paid },
    });
  }),
);

router.get(
  '/applications/export',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const apps = await prisma.application.findMany({ where: { schoolId: sid }, orderBy: { appliedAt: 'desc' } });
    const unlocked = await unlockedApplicationIds(apps);
    const csvSafe = (value: unknown) => {
      const text = String(value ?? '');
      return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    };
    const header = 'reference,name,email,phone,qualification,experienceYears,status,appliedAt\n';
    const rows = apps
      .map((a) => {
        const open = unlocked.has(a.id);
        return [
          a.referenceCode,
          a.name,
          open ? a.email : maskEmail(a.email),
          open ? a.phone : maskPhone(a.phone),
          a.qualification ?? '',
          a.experienceYears ?? '',
          a.status,
          a.appliedAt.toISOString(),
        ]
          .map((v) => `"${csvSafe(v).replace(/"/g, '""')}"`)
          .join(',');
      })
      .join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="applications.csv"');
    res.send(header + rows);
  }),
);

router.get(
  '/applications/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const application = await prisma.application.findFirst({ where: { id: req.params.id, schoolId: sid } });
    if (!application) throw ApiError.notFound('APPLICATION_NOT_FOUND');
    const history = await prisma.applicationHistory.findMany({ where: { applicationId: application.id }, orderBy: { at: 'asc' } });
    const vacancy = await prisma.vacancy.findUnique({ where: { id: application.vacancyId } });
    const unlocked = await applicationUnlocked(application);
    const placement = await prisma.placement.findUnique({ where: { applicationId: application.id } });
    res.json({
      success: true,
      data: {
        ...serializeApplication(application, unlocked),
        vacancy,
        history,
        placement,
      },
    });
  }),
);

router.patch(
  '/applications/:id/status',
  asyncHandler(async (req: Request, res: Response) => {
    const sid = schoolId(req);
    const body = z
      .object({
        status: z.nativeEnum(ApplicationStatus),
        note: z.string().optional(),
        interviewAt: z.string().datetime().optional(),
      })
      .parse(req.body);
    const application = await prisma.application.findFirst({ where: { id: req.params.id, schoolId: sid } });
    if (!application) throw ApiError.notFound('APPLICATION_NOT_FOUND');
    if (body.status === 'HIRED') {
      throw ApiError.badRequest('USE_HIRE_ENDPOINT', 'Record a hire with offer details to create the placement and fee.');
    }
    if (body.status === 'OFFERED' && !(await applicationUnlocked(application))) {
      throw ApiError.badRequest('CONTACT_LOCKED', 'Unlock the candidate contact before making an offer.');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const a = await tx.application.update({
        where: { id: application.id },
        data: {
          status: body.status,
          schoolNotes: body.note ?? application.schoolNotes,
          interviewAt: body.interviewAt ? new Date(body.interviewAt) : application.interviewAt,
        },
      });
      await tx.applicationHistory.create({
        data: {
          applicationId: application.id,
          status: body.status,
          note: body.note,
          changedBy: req.user!.id,
        },
      });
      return a;
    });

    await writeAudit({ req, action: 'APPLICATION_STATUS', entity: 'Application', entityId: application.id, before: { status: application.status }, after: { status: body.status } });
    await sendEmail(
      application.email,
      `Application update: ${body.status.replace(/_/g, ' ').toLowerCase()}`,
      `<p>Hello ${application.name},</p><p>Your application status is now <strong>${body.status}</strong>.${body.note ? ` Note: ${body.note}` : ''}</p>`,
    ).catch(() => undefined);
    res.json({ success: true, data: updated });
  }),
);

export default router;
