import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { asyncHandler } from '../../utils/asyncHandler';
import { ApiError } from '../../utils/ApiError';
import { getPagination } from '../../utils/pagination';
import { upload } from '../../middlewares/upload';
import { verifyCaptcha } from '../../middlewares/captcha';
import { publicWriteLimiter } from '../../middlewares/rateLimit';
import { checkApplicantBlocked } from '../../utils/blocklist';
import { saveUploadedFile } from '../../utils/storage';
import { referenceCode } from '../../utils/ids';
import { sendEmail, emailTemplate } from '../../utils/email';
import { notifyAdmins, notifySchoolAdmins } from '../../utils/notify';
import { scanContactDetails } from '../../utils/contactScan';
import { hashToken } from '../../utils/token';
import { confirmPlacement, reportUndeclaredHire } from '../../services/placements';
import { requireFeature } from '../../middlewares/guards';

const router = Router();

router.get(
  '/vacancies',
  requireFeature('hiring'),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const q = String(req.query.q ?? '').trim();
    const city = String(req.query.city ?? '').trim();
    const subject = String(req.query.subject ?? '').trim();
    const jobType = String(req.query.jobType ?? '').trim();
    const school = String(req.query.school ?? '').trim();
    const experience = req.query.experience ? Number(req.query.experience) : undefined;
    const inactiveSchools = await prisma.school.findMany({
      where: { OR: [{ status: { not: 'ACTIVE' } }, { deletedAt: { not: null } }] },
      select: { id: true },
    });
    const inactiveIds = inactiveSchools.map((s) => s.id);

    const where = {
      status: 'PUBLISHED' as const,
      deletedAt: null,
      lastDate: { gte: new Date() },
      ...(inactiveIds.length ? { schoolId: { notIn: inactiveIds } } : {}),
      ...(city ? { city: { contains: city, mode: 'insensitive' as const } } : {}),
      ...(subject ? { subject: { contains: subject, mode: 'insensitive' as const } } : {}),
      ...(jobType ? { jobType } : {}),
      ...(experience !== undefined
        ? { AND: [{ OR: [{ experienceMin: { lte: experience } }, { experienceMin: null }] }, { OR: [{ experienceMax: { gte: experience } }, { experienceMax: null }] }] }
        : {}),
      ...(q
        ? { OR: [{ title: { contains: q, mode: 'insensitive' as const } }, { description: { contains: q, mode: 'insensitive' as const } }, { subject: { contains: q, mode: 'insensitive' as const } }] }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.vacancy.findMany({ where, orderBy: { publishedAt: 'desc' }, skip, take: limit }),
      prisma.vacancy.count({ where }),
    ]);
    const schools = await prisma.school.findMany({
      where: { id: { in: [...new Set(rows.map((r) => r.schoolId))] } },
      select: { id: true, name: true, logoUrl: true },
    });
    const sm = new Map(schools.map((s) => [s.id, s]));

    const filtered = school
      ? rows.filter((r) => (sm.get(r.schoolId)?.name ?? '').toLowerCase().includes(school.toLowerCase()))
      : rows;

    res.json({
      success: true,
      data: filtered.map((v) => ({
        slug: v.slug,
        title: v.title,
        department: v.department,
        subject: v.subject,
        jobType: v.jobType,
        qualification: v.qualification,
        experienceMin: v.experienceMin,
        experienceMax: v.experienceMax,
        salaryMin: v.showSalary ? v.salaryMin : null,
        salaryMax: v.showSalary ? v.salaryMax : null,
        showSalary: v.showSalary,
        openings: v.openings,
        city: v.city,
        state: v.state,
        lastDate: v.lastDate,
        publishedAt: v.publishedAt,
        applicationsCount: v.applicationsCount,
        school: sm.get(v.schoolId) ?? null,
      })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  }),
);

router.get(
  '/vacancies/:slug',
  requireFeature('hiring'),
  asyncHandler(async (req: Request, res: Response) => {
    const vacancy = await prisma.vacancy.findUnique({ where: { slug: req.params.slug } });
    if (!vacancy || vacancy.status !== 'PUBLISHED' || vacancy.deletedAt) {
      throw ApiError.notFound('VACANCY_NOT_FOUND', 'This vacancy is not available');
    }
    const school = await prisma.school.findUnique({ where: { id: vacancy.schoolId }, select: { id: true, name: true, logoUrl: true, address: true, status: true, deletedAt: true } });
    if (!school || school.status !== 'ACTIVE' || school.deletedAt) {
      throw ApiError.notFound('VACANCY_NOT_FOUND', 'This vacancy is not available');
    }
    await prisma.vacancy.update({ where: { id: vacancy.id }, data: { viewsCount: { increment: 1 } } }).catch(() => undefined);
    const publicSchool = { id: school.id, name: school.name, logoUrl: school.logoUrl, address: school.address };
    res.json({
      success: true,
      data: {
        slug: vacancy.slug,
        title: vacancy.title,
        department: vacancy.department,
        subject: vacancy.subject,
        jobType: vacancy.jobType,
        qualification: vacancy.qualification,
        experienceMin: vacancy.experienceMin,
        experienceMax: vacancy.experienceMax,
        salaryMin: vacancy.showSalary ? vacancy.salaryMin : null,
        salaryMax: vacancy.showSalary ? vacancy.salaryMax : null,
        showSalary: vacancy.showSalary,
        openings: vacancy.openings,
        city: vacancy.city,
        state: vacancy.state,
        description: vacancy.description,
        responsibilities: vacancy.responsibilities,
        lastDate: vacancy.lastDate,
        publishedAt: vacancy.publishedAt,
        applicationsCount: vacancy.applicationsCount,
        school: publicSchool,
      },
    });
  }),
);

router.post(
  '/vacancies/:slug/apply',
  requireFeature('hiring'),
  publicWriteLimiter,
  upload.single('resume'),
  verifyCaptcha,
  asyncHandler(async (req: Request, res: Response) => {
    const vacancy = await prisma.vacancy.findUnique({ where: { slug: req.params.slug } });
    if (!vacancy || vacancy.status !== 'PUBLISHED' || vacancy.lastDate < new Date()) {
      throw ApiError.badRequest('VACANCY_CLOSED', 'This vacancy is closed');
    }
    const school = await prisma.school.findUnique({ where: { id: vacancy.schoolId }, select: { status: true, deletedAt: true } });
    if (!school || school.status !== 'ACTIVE' || school.deletedAt) {
      throw ApiError.badRequest('VACANCY_CLOSED', 'This vacancy is closed');
    }
    const body = z
      .object({
        name: z.string().min(2),
        email: z.string().email(),
        phone: z.string().min(6),
        qualification: z.string().optional(),
        experienceYears: z.coerce.number().int().min(0).optional(),
        currentLocation: z.string().optional(),
        coverNote: z.string().max(3000).optional(),
        resumeKey: z.string().optional(),
        consent: z.coerce.boolean().optional(),
      })
      .parse(req.body);

    if (body.coverNote) {
      const matches = scanContactDetails(body.coverNote);
      if (matches.length > 0) {
        throw ApiError.badRequest(
          'CONTACT_DETAILS_NOT_ALLOWED',
          'Please remove email addresses, phone numbers, links or social handles from your cover note. Your contact details are shared securely with the school.',
        );
      }
    }

    if (await checkApplicantBlocked(body.email, body.phone, req.ip)) {
      throw ApiError.forbidden('BLOCKED', 'This applicant is blocked from applying');
    }
    const duplicate = await prisma.application.findFirst({
      where: { vacancyId: vacancy.id, email: body.email.toLowerCase() },
    });
    if (duplicate) throw ApiError.conflict('ALREADY_APPLIED', 'You have already applied to this vacancy');

    let resumeKey = body.resumeKey;
    if (req.file) {
      const saved = await saveUploadedFile(req.file.buffer, req.file.originalname, 'resumes', req.file.mimetype);
      resumeKey = saved.key;
    }
    if (!resumeKey) throw ApiError.badRequest('RESUME_REQUIRED', 'Please attach a resume (PDF or DOC)');

    const application = await prisma.application.create({
      data: {
        vacancyId: vacancy.id,
        schoolId: vacancy.schoolId,
        referenceCode: referenceCode(),
        name: body.name,
        email: body.email.toLowerCase(),
        phone: body.phone,
        qualification: body.qualification,
        experienceYears: body.experienceYears,
        currentLocation: body.currentLocation,
        resumeKey,
        coverNote: body.coverNote,
        status: 'APPLIED',
        ip: req.ip,
      },
    });
    await prisma.applicationHistory.create({
      data: { applicationId: application.id, status: 'APPLIED', note: 'Application received' },
    });
    await prisma.vacancy.update({ where: { id: vacancy.id }, data: { applicationsCount: { increment: 1 } } });

    await Promise.all([
      sendEmail(
        application.email,
        'Application received',
        emailTemplate(
          'Application received',
          `<p>Hello ${application.name},</p><p>Your application for <strong>${vacancy.title}</strong> has been received.</p><p>Reference code: <strong>${application.referenceCode}</strong></p>`,
        ),
      ).catch(() => undefined),
      notifySchoolAdmins(vacancy.schoolId, {
        type: 'NEW_APPLICATION',
        title: 'New application received',
        body: `${application.name} applied for "${vacancy.title}".`,
        link: `/school/applications/${application.id}`,
      }).catch(() => undefined),
      notifyAdmins({
        type: 'NEW_APPLICATION',
        title: 'New application',
        body: `${application.name} applied for "${vacancy.title}".`,
        link: `/admin/applications`,
      }).catch(() => undefined),
    ]);

    res.status(201).json({
      success: true,
      data: { referenceCode: application.referenceCode, id: application.id },
    });
  }),
);

router.post(
  '/applications/status',
  publicWriteLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const { email, referenceCode: code } = z
      .object({ email: z.string().email(), referenceCode: z.string().min(3) })
      .parse(req.body);
    const application = await prisma.application.findFirst({
      where: { email: email.toLowerCase(), referenceCode: code },
    });
    if (!application) throw ApiError.notFound('APPLICATION_NOT_FOUND', 'No application matches these details');
    const vacancy = await prisma.vacancy.findUnique({ where: { id: application.vacancyId }, select: { title: true, slug: true } });
    const placement = await prisma.placement.findUnique({ where: { applicationId: application.id } });
    res.json({
      success: true,
      data: {
        referenceCode: application.referenceCode,
        name: application.name,
        status: application.status,
        appliedAt: application.appliedAt,
        interviewAt: application.interviewAt,
        vacancy,
        placement: placement
          ? {
              status: placement.status,
              candidateConfirmed: Boolean(placement.candidateConfirmedAt),
              declaredAt: placement.createdAt,
            }
          : null,
        canReportUndeclaredHire: !placement && ['APPLIED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'REJECTED', 'WITHDRAWN'].includes(application.status),
      },
    });
  }),
);

router.get(
  '/placements/confirm',
  requireFeature('hiring'),
  asyncHandler(async (req: Request, res: Response) => {
    const token = String(req.query.token ?? '');
    if (!token) throw ApiError.badRequest('TOKEN_REQUIRED', 'Confirmation token is required');
    const placement = await prisma.placement.findFirst({
      where: { confirmationTokenHash: hashToken(token) },
    });
    if (!placement) throw ApiError.notFound('PLACEMENT_NOT_FOUND', 'This confirmation link is invalid');
    const [vacancy, school] = await Promise.all([
      prisma.vacancy.findUnique({ where: { id: placement.vacancyId }, select: { title: true } }),
      prisma.school.findUnique({ where: { id: placement.schoolId }, select: { name: true } }),
    ]);
    res.json({
      success: true,
      data: {
        candidateName: placement.candidateName,
        vacancyTitle: vacancy?.title ?? null,
        schoolName: school?.name ?? null,
        confirmed: Boolean(placement.candidateConfirmedAt),
        expired: Boolean(placement.confirmationExpiresAt && placement.confirmationExpiresAt < new Date()),
      },
    });
  }),
);

router.post(
  '/placements/confirm',
  requireFeature('hiring'),
  publicWriteLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const { token } = z.object({ token: z.string().min(10) }).parse(req.body);
    const result = await confirmPlacement(token);
    res.json({ success: true, data: { confirmed: true, alreadyConfirmed: result.alreadyConfirmed } });
  }),
);

router.post(
  '/placements/report-hire',
  requireFeature('hiring'),
  publicWriteLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const body = z
      .object({ email: z.string().email(), referenceCode: z.string().min(3), note: z.string().max(2000).optional() })
      .parse(req.body);
    const result = await reportUndeclaredHire(body.email, body.referenceCode);
    res.status(201).json({ success: true, data: result });
  }),
);

router.get(
  '/schools',
  asyncHandler(async (_req: Request, res: Response) => {
    const schools = await prisma.school.findMany({
      where: { status: 'ACTIVE', deletedAt: null },
      select: { name: true, logoUrl: true, address: true },
      take: 60,
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: schools });
  }),
);

router.post(
  '/enquiries',
  publicWriteLimiter,
  verifyCaptcha,
  asyncHandler(async (req: Request, res: Response) => {
    const body = z
      .object({
        type: z.enum(['CONTACT', 'SCHOOL_INTEREST', 'VENDOR_INTEREST']).default('CONTACT'),
        name: z.string().min(2),
        email: z.string().email(),
        phone: z.string().optional(),
        organisation: z.string().optional(),
        message: z.string().min(5).max(4000),
      })
      .parse(req.body);
    if (await checkApplicantBlocked(body.email, body.phone, req.ip)) {
      throw ApiError.forbidden('BLOCKED', 'This contact is blocked');
    }
    const enquiry = await prisma.enquiry.create({
      data: { ...body, email: body.email.toLowerCase() },
    });
    await notifyAdmins({
      type: 'NEW_ENQUIRY',
      title: 'New website enquiry',
      body: `${body.name} (${body.email}) sent a ${body.type.toLowerCase().replace(/_/g, ' ')} enquiry.`,
      link: `/admin/enquiries`,
    }).catch(() => undefined);
    res.status(201).json({ success: true, data: { id: enquiry.id, received: true } });
  }),
);

router.get(
  '/cms/pages/:slug',
  asyncHandler(async (req: Request, res: Response) => {
    const page = await prisma.cmsPage.findUnique({ where: { slug: req.params.slug } });
    if (!page || page.status !== 'PUBLISHED') throw ApiError.notFound('PAGE_NOT_FOUND');
    res.json({ success: true, data: page });
  }),
);

router.get(
  '/stats',
  asyncHandler(async (_req: Request, res: Response) => {
    const [schools, vendors, vacancies, applications, orders] = await Promise.all([
      prisma.school.count({ where: { status: 'ACTIVE', deletedAt: null } }),
      prisma.vendor.count({ where: { status: 'ACTIVE', deletedAt: null } }),
      prisma.vacancy.count({ where: { status: 'PUBLISHED' } }),
      prisma.application.count(),
      prisma.order.count(),
    ]);
    res.json({ success: true, data: { schools, vendors, vacancies, applications, orders } });
  }),
);

export default router;
