import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { BlockEntityType, Prisma, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { env } from '../../config/env';
import { authenticate } from '../../middlewares/authenticate';
import { authorize } from '../../middlewares/authorize';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { writeAudit } from '../../utils/audit';
import { getPagination } from '../../utils/pagination';
import { generateOpaqueToken, hashToken, signAccessToken } from '../../utils/token';
import { requireAdminPermission } from '../../middlewares/adminPermission';
import { invalidateSetting, invalidateFeatureFlag } from '../../utils/settings';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'SUPER_ADMIN'));
router.use('/users', requireAdminPermission('manage_users'));
router.use('/impersonate', requireAdminPermission('manage_users'));
router.use('/blocks', requireAdminPermission('manage_access'));
router.use('/blocklist', requireAdminPermission('manage_access'));
router.use('/feature-flags', requireAdminPermission('manage_settings'));
router.use('/settings', requireAdminPermission('manage_settings'));
router.use('/cms', requireAdminPermission('manage_cms'));
router.use('/admins', requireAdminPermission('manage_admins'));
router.use('/bulk', requireAdminPermission('manage_settings', 'manage_schools', 'manage_vendors', 'manage_vacancies', 'manage_commerce'));
router.use('/export', requireAdminPermission('manage_settings', 'view_reports'));

router.get(
  '/users',
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const q = String(req.query.q ?? '').trim();
    const role = req.query.role as Role | undefined;
    const where: Prisma.UserWhereInput = {
      ...(role ? { role } : {}),
      ...(req.query.schoolId ? { schoolId: String(req.query.schoolId) } : {}),
      ...(req.query.vendorId ? { vendorId: String(req.query.vendorId) } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true, name: true, email: true, role: true, schoolId: true, vendorId: true,
          isActive: true, lastLoginAt: true, blockedReason: true, createdAt: true,
        },
      }),
      prisma.user.count({ where }),
    ]);
    res.json({ success: true, data: rows, meta: { page, limit, total } });
  }),
);

router.post(
  '/users/:id/force-logout',
  asyncHandler(async (req: Request, res: Response) => {
    const global = Boolean(req.body?.global);
    if (global) {
      if (req.user!.role !== 'SUPER_ADMIN') throw ApiError.forbidden('SUPER_ADMIN_ONLY');
      await prisma.user.updateMany({ data: { refreshTokenVersion: { increment: 1 } } });
      await writeAudit({ req, action: 'FORCE_LOGOUT_ALL', entity: 'User' });
    } else {
      await prisma.user.update({
        where: { id: req.params.id },
        data: { refreshTokenVersion: { increment: 1 } },
      });
      await writeAudit({ req, action: 'FORCE_LOGOUT', entity: 'User', entityId: req.params.id });
    }
    res.json({ success: true, data: { loggedOut: true, global } });
  }),
);

router.post(
  '/users/:id/reset-credentials',
  asyncHandler(async (req: Request, res: Response) => {
    const { action } = z
      .object({ action: z.enum(['reset_password', 'reset_2fa', 'resend_invite']) })
      .parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!user) throw ApiError.notFound('USER_NOT_FOUND');

    if (action === 'reset_2fa') {
      await prisma.user.update({ where: { id: user.id }, data: { twoFactorEnabled: false, twoFactorSecret: null } });
      await writeAudit({ req, action: 'RESET_2FA', entity: 'User', entityId: user.id });
      return res.json({ success: true, data: { reset: true } });
    }

    const token = generateOpaqueToken();
    await prisma.authToken.create({
      data: {
        userId: user.id,
        type: action === 'resend_invite' ? 'INVITE' : 'RESET',
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    await writeAudit({ req, action: action.toUpperCase(), entity: 'User', entityId: user.id });
    res.json({
      success: true,
      data: {
        token: env.isProd ? undefined : token,
        link: `${env.clientUrls[0]}/${action === 'resend_invite' ? 'accept-invite' : 'reset-password'}?token=${token}`,
      },
    });
  }),
);

router.post(
  '/impersonate/:userId',
  asyncHandler(async (req: Request, res: Response) => {
    const { reason, mode } = z
      .object({ reason: z.string().min(3), mode: z.enum(['READ_ONLY', 'FULL']).default('READ_ONLY') })
      .parse(req.body);
    const target = await prisma.user.findUnique({ where: { id: req.params.userId } });
    if (!target) throw ApiError.notFound('USER_NOT_FOUND');
    if (target.role === 'SUPER_ADMIN') throw ApiError.forbidden('CANNOT_IMPERSONATE_SUPER_ADMIN');
    if (target.role === 'ADMIN' && req.user!.role !== 'SUPER_ADMIN') {
      throw ApiError.forbidden('SUPER_ADMIN_ONLY', 'Only a super admin can impersonate another admin');
    }

    const session = await prisma.impersonationSession.create({
      data: { adminId: req.user!.id, targetUserId: target.id, mode, reason },
    });
    const token = signAccessToken({
      sub: target.id,
      role: target.role,
      email: target.email,
      name: target.name,
      schoolId: target.schoolId,
      vendorId: target.vendorId,
      ver: target.refreshTokenVersion,
      impersonatedBy: req.user!.id,
      impersonationMode: mode,
      sessionId: session.id,
    });
    await writeAudit({ req, action: 'IMPERSONATE_START', entity: 'User', entityId: target.id, after: { reason, mode } });
    res.json({ success: true, data: { accessToken: token, sessionId: session.id, mode } });
  }),
);

router.delete(
  '/impersonate/:sessionId',
  asyncHandler(async (req: Request, res: Response) => {
    const session = await prisma.impersonationSession.findUnique({ where: { id: req.params.sessionId } });
    if (!session) throw ApiError.notFound('SESSION_NOT_FOUND');
    if (session.adminId !== req.user!.id && req.user!.role !== 'SUPER_ADMIN') {
      throw ApiError.forbidden('NO_ACCESS', 'You cannot end another admin session');
    }
    await prisma.impersonationSession.update({
      where: { id: session.id },
      data: { endedAt: new Date() },
    });
    await writeAudit({ req, action: 'IMPERSONATE_END', entity: 'ImpersonationSession', entityId: session.id });
    res.json({ success: true, data: { ended: true } });
  }),
);

router.get(
  '/blocks',
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query as Record<string, unknown>);
    const [rows, total] = await Promise.all([
      prisma.accessBlock.findMany({ orderBy: { at: 'desc' }, skip, take: limit }),
      prisma.accessBlock.count(),
    ]);
    res.json({ success: true, data: rows, meta: { page, limit, total } });
  }),
);

router.post(
  '/blocks',
  asyncHandler(async (req: Request, res: Response) => {
    const body = z
      .object({
        entityType: z.enum(['SCHOOL', 'VENDOR', 'USER', 'VACANCY', 'APPLICANT', 'CATALOG_ITEM', 'ORDER', 'PAYMENT', 'SETTLEMENT', 'EMAIL', 'PHONE', 'IP']),
        entityId: z.string().optional(),
        value: z.string().optional(),
        action: z.enum(['BLOCK', 'UNBLOCK']),
        mode: z.enum(['NONE', 'FREEZE_ORDERS', 'LET_ORDERS_FINISH']).default('NONE'),
        reason: z.string().min(3),
        expiresAt: z.string().datetime().optional(),
      })
      .parse(req.body);

    const blocking = body.action === 'BLOCK';
    const type = body.entityType as BlockEntityType;

    if (['SCHOOL', 'VENDOR', 'USER', 'VACANCY', 'CATALOG_ITEM', 'ORDER', 'PAYMENT', 'SETTLEMENT'].includes(type)) {
      if (!body.entityId) throw ApiError.badRequest('ENTITY_ID_REQUIRED', 'entityId is required');
    }

    if (type === 'SCHOOL' && body.entityId) {
      await prisma.school.update({ where: { id: body.entityId }, data: { status: blocking ? 'BLOCKED' : 'ACTIVE', blockedReason: blocking ? body.reason : null, blockedAt: blocking ? new Date() : null } });
      if (blocking) {
        await prisma.user.updateMany({ where: { schoolId: body.entityId }, data: { refreshTokenVersion: { increment: 1 } } });
        await prisma.vacancy.updateMany({ where: { schoolId: body.entityId, status: 'PUBLISHED' }, data: { status: 'UNPUBLISHED' } });
      }
    } else if (type === 'VENDOR' && body.entityId) {
      await prisma.vendor.update({ where: { id: body.entityId }, data: { status: blocking ? 'BLOCKED' : 'ACTIVE', blockedReason: blocking ? body.reason : null, blockedAt: blocking ? new Date() : null } });
      if (blocking) {
        await prisma.user.updateMany({ where: { vendorId: body.entityId }, data: { refreshTokenVersion: { increment: 1 } } });
        await prisma.catalogItem.updateMany({ where: { vendorId: body.entityId }, data: { blockedAt: new Date() } });
      } else {
        await prisma.catalogItem.updateMany({ where: { vendorId: body.entityId }, data: { blockedAt: null } });
      }
    } else if (type === 'USER' && body.entityId) {
      await prisma.user.update({ where: { id: body.entityId }, data: { isActive: !blocking, blockedReason: blocking ? body.reason : null, blockedAt: blocking ? new Date() : null, refreshTokenVersion: { increment: 1 } } });
    } else if (type === 'VACANCY' && body.entityId) {
      await prisma.vacancy.update({ where: { id: body.entityId }, data: { status: blocking ? 'UNPUBLISHED' : 'PUBLISHED' } });
    } else if (type === 'CATALOG_ITEM' && body.entityId) {
      await prisma.catalogItem.update({ where: { id: body.entityId }, data: { blockedAt: blocking ? new Date() : null } });
    } else if (type === 'ORDER' && body.entityId) {
      await prisma.order.update({ where: { id: body.entityId }, data: { frozen: blocking } });
    } else if (type === 'PAYMENT' && body.entityId) {
      await prisma.payment.update({ where: { id: body.entityId }, data: { status: blocking ? 'FAILED' : 'CAPTURED' } });
    } else if (type === 'SETTLEMENT' && body.entityId) {
      await prisma.settlement.update({ where: { id: body.entityId }, data: { status: blocking ? 'ON_HOLD' : 'PENDING' } });
    } else if (['EMAIL', 'PHONE', 'IP'].includes(type)) {
      const val = body.value ?? body.entityId;
      if (!val) throw ApiError.badRequest('VALUE_REQUIRED', 'value is required');
      if (blocking) {
        await prisma.blocklist.upsert({
          where: { type_value: { type: type as 'EMAIL' | 'PHONE' | 'IP', value: val } },
          create: { type: type as 'EMAIL' | 'PHONE' | 'IP', value: val, reason: body.reason, createdBy: req.user!.id },
          update: { reason: body.reason },
        });
      } else {
        await prisma.blocklist.deleteMany({ where: { type: type as 'EMAIL' | 'PHONE' | 'IP', value: val } });
      }
    }

    const record = await prisma.accessBlock.create({
      data: {
        entityType: type,
        entityId: body.entityId,
        value: body.value,
        action: body.action,
        mode: body.mode,
        reason: body.reason,
        byAdminId: req.user!.id,
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined,
      },
    });
    await writeAudit({ req, action: body.action, entity: 'AccessBlock', entityId: record.id, after: record });
    res.status(201).json({ success: true, data: record });
  }),
);

router.get(
  '/blocklist',
  asyncHandler(async (_req: Request, res: Response) => {
    const rows = await prisma.blocklist.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ success: true, data: rows });
  }),
);

router.post(
  '/blocklist',
  asyncHandler(async (req: Request, res: Response) => {
    const { type, value, reason } = z
      .object({ type: z.enum(['EMAIL', 'PHONE', 'IP']), value: z.string().min(2), reason: z.string().optional() })
      .parse(req.body);
    const row = await prisma.blocklist.create({ data: { type, value, reason, createdBy: req.user!.id } });
    await writeAudit({ req, action: 'BLOCKLIST_ADD', entity: 'Blocklist', entityId: row.id });
    res.status(201).json({ success: true, data: row });
  }),
);

router.delete(
  '/blocklist/:id',
  asyncHandler(async (req: Request, res: Response) => {
    await prisma.blocklist.delete({ where: { id: req.params.id } });
    await writeAudit({ req, action: 'BLOCKLIST_REMOVE', entity: 'Blocklist', entityId: req.params.id });
    res.json({ success: true, data: { deleted: true } });
  }),
);

router.get(
  '/feature-flags',
  asyncHandler(async (_req: Request, res: Response) => {
    const rows = await prisma.featureFlag.findMany({ orderBy: { key: 'asc' } });
    res.json({ success: true, data: rows });
  }),
);

router.put(
  '/feature-flags',
  asyncHandler(async (req: Request, res: Response) => {
    const body = z
      .object({
        key: z.string().min(2),
        scope: z.enum(['GLOBAL', 'SCHOOL', 'VENDOR']).default('GLOBAL'),
        scopeId: z.string().nullish(),
        enabled: z.boolean(),
      })
      .parse(req.body);
    const existing = await prisma.featureFlag.findFirst({
      where: { key: body.key, scope: body.scope, scopeId: body.scopeId ?? null },
    });
    const row = existing
      ? await prisma.featureFlag.update({ where: { id: existing.id }, data: { enabled: body.enabled, updatedBy: req.user!.id } })
      : await prisma.featureFlag.create({ data: { ...body, scopeId: body.scopeId ?? null, updatedBy: req.user!.id } });
    await writeAudit({ req, action: 'SET_FEATURE_FLAG', entity: 'FeatureFlag', entityId: row.id, after: row });
    invalidateFeatureFlag(row.key);
    res.json({ success: true, data: row });
  }),
);

router.put(
  '/settings/maintenance',
  asyncHandler(async (req: Request, res: Response) => {
    const { enabled, message } = z
      .object({ enabled: z.boolean(), message: z.string().optional() })
      .parse(req.body);
    const value = { enabled, message: message ?? null } as Prisma.InputJsonValue;
    const row = await prisma.systemSetting.upsert({
      where: { key: 'maintenance' },
      create: { key: 'maintenance', value, updatedBy: req.user!.id },
      update: { value, updatedBy: req.user!.id },
    });
    await writeAudit({ req, action: 'MAINTENANCE_MODE', entity: 'SystemSetting', entityId: 'maintenance', after: value });
    invalidateSetting('maintenance');
    res.json({ success: true, data: row });
  }),
);

router.get(
  '/settings',
  asyncHandler(async (_req: Request, res: Response) => {
    const rows = await prisma.systemSetting.findMany();
    res.json({ success: true, data: rows });
  }),
);

router.put(
  '/settings/:key',
  asyncHandler(async (req: Request, res: Response) => {
    const key = req.params.key;
    if (key === 'maintenance') throw ApiError.badRequest('USE_MAINTENANCE_ROUTE', 'Use PUT /settings/maintenance');
    const value = z.record(z.any()).parse(req.body?.value ?? req.body);
    const row = await prisma.systemSetting.upsert({
      where: { key },
      create: { key, value: value as Prisma.InputJsonValue, updatedBy: req.user!.id },
      update: { value: value as Prisma.InputJsonValue, updatedBy: req.user!.id },
    });
    await writeAudit({ req, action: 'SET_SETTING', entity: 'SystemSetting', entityId: key, after: value });
    invalidateSetting(key);
    res.json({ success: true, data: row });
  }),
);

router.get(
  '/cms/pages',
  asyncHandler(async (_req: Request, res: Response) => {
    const rows = await prisma.cmsPage.findMany({ orderBy: { slug: 'asc' } });
    res.json({ success: true, data: rows });
  }),
);

router.get(
  '/cms/pages/:slug',
  asyncHandler(async (req: Request, res: Response) => {
    const page = await prisma.cmsPage.findUnique({ where: { slug: req.params.slug } });
    if (!page) throw ApiError.notFound('PAGE_NOT_FOUND');
    res.json({ success: true, data: page });
  }),
);

router.put(
  '/cms/pages/:slug',
  asyncHandler(async (req: Request, res: Response) => {
    const body = z
      .object({ title: z.string().min(1), content: z.record(z.any()), status: z.enum(['DRAFT', 'PUBLISHED']).default('PUBLISHED') })
      .parse(req.body);
    const page = await prisma.cmsPage.upsert({
      where: { slug: req.params.slug },
      create: { slug: req.params.slug, ...body, content: body.content as Prisma.InputJsonValue, updatedBy: req.user!.id },
      update: { ...body, content: body.content as Prisma.InputJsonValue, updatedBy: req.user!.id },
    });
    await writeAudit({ req, action: 'UPSERT_CMS', entity: 'CmsPage', entityId: page.id, after: page });
    res.json({ success: true, data: page });
  }),
);

router.get(
  '/admins',
  asyncHandler(async (_req: Request, res: Response) => {
    const rows = await prisma.user.findMany({
      where: { role: { in: ['ADMIN', 'SUPER_ADMIN'] } },
      select: { id: true, name: true, email: true, role: true, isActive: true, twoFactorEnabled: true, lastLoginAt: true },
    });
    const permissions = await prisma.adminPermission.findMany();
    res.json({
      success: true,
      data: rows.map((r) => ({ ...r, permissions: permissions.filter((p) => p.adminId === r.id).map((p) => p.permission) })),
    });
  }),
);

router.post(
  '/admins',
  asyncHandler(async (req: Request, res: Response) => {
    if (req.user!.role !== 'SUPER_ADMIN') throw ApiError.forbidden('SUPER_ADMIN_ONLY');
    const body = z
      .object({
        name: z.string().min(2),
        email: z.string().email(),
        password: z.string().min(8),
        role: z.enum(['ADMIN', 'SUPER_ADMIN']).default('ADMIN'),
        permissions: z.array(z.string()).default([]),
      })
      .parse(req.body);
    const passwordHash = await bcrypt.hash(body.password, 12);
    const admin = await prisma.user.create({
      data: {
        name: body.name,
        email: body.email.toLowerCase(),
        passwordHash,
        role: body.role,
        isActive: true,
        isEmailVerified: true,
      },
    });
    if (body.permissions.length) {
      await prisma.adminPermission.createMany({
        data: body.permissions.map((permission) => ({ adminId: admin.id, permission, grantedBy: req.user!.id })),
      });
    }
    await writeAudit({ req, action: 'CREATE_ADMIN', entity: 'User', entityId: admin.id });
    res.status(201).json({ success: true, data: { id: admin.id, name: admin.name, email: admin.email, role: admin.role } });
  }),
);

router.put(
  '/admins/:id/permissions',
  asyncHandler(async (req: Request, res: Response) => {
    if (req.user!.role !== 'SUPER_ADMIN') throw ApiError.forbidden('SUPER_ADMIN_ONLY');
    const { permissions } = z.object({ permissions: z.array(z.string()) }).parse(req.body);
    await prisma.$transaction([
      prisma.adminPermission.deleteMany({ where: { adminId: req.params.id } }),
      prisma.adminPermission.createMany({
        data: permissions.map((permission) => ({ adminId: req.params.id, permission, grantedBy: req.user!.id })),
      }),
    ]);
    await writeAudit({ req, action: 'GRANT_PERMISSIONS', entity: 'User', entityId: req.params.id, after: permissions });
    res.json({ success: true, data: { permissions } });
  }),
);

router.post(
  '/bulk',
  asyncHandler(async (req: Request, res: Response) => {
    const body = z
      .object({
        entity: z.enum(['schools', 'vendors', 'vacancies', 'applications']),
        ids: z.array(z.string()).min(1),
        action: z.enum(['delete', 'activate', 'block', 'publish', 'close']),
        reason: z.string().optional(),
      })
      .parse(req.body);
    let count = 0;
    if (body.entity === 'schools') {
      if (body.action === 'delete') count = (await prisma.school.updateMany({ where: { id: { in: body.ids } }, data: { deletedAt: new Date(), status: 'BLOCKED' } })).count;
      else if (body.action === 'block') count = (await prisma.school.updateMany({ where: { id: { in: body.ids } }, data: { status: 'BLOCKED', blockedReason: body.reason } })).count;
      else count = (await prisma.school.updateMany({ where: { id: { in: body.ids } }, data: { status: 'ACTIVE', blockedReason: null } })).count;
    } else if (body.entity === 'vendors') {
      if (body.action === 'delete') count = (await prisma.vendor.updateMany({ where: { id: { in: body.ids } }, data: { deletedAt: new Date(), status: 'BLOCKED' } })).count;
      else if (body.action === 'block') count = (await prisma.vendor.updateMany({ where: { id: { in: body.ids } }, data: { status: 'BLOCKED', blockedReason: body.reason } })).count;
      else count = (await prisma.vendor.updateMany({ where: { id: { in: body.ids } }, data: { status: 'ACTIVE', blockedReason: null } })).count;
    } else if (body.entity === 'vacancies') {
      if (body.action === 'publish') count = (await prisma.vacancy.updateMany({ where: { id: { in: body.ids } }, data: { status: 'PUBLISHED', publishedAt: new Date() } })).count;
      else count = (await prisma.vacancy.updateMany({ where: { id: { in: body.ids } }, data: { status: 'CLOSED' } })).count;
    } else {
      count = (await prisma.application.updateMany({
        where: { id: { in: body.ids } },
        data: { status: body.action === 'close' ? 'REJECTED' : 'SHORTLISTED' },
      })).count;
    }
    await writeAudit({ req, action: `BULK_${body.action.toUpperCase()}`, entity: body.entity, after: body.ids });
    res.json({ success: true, data: { affected: count } });
  }),
);

router.post(
  '/export',
  asyncHandler(async (req: Request, res: Response) => {
    const { entity } = z
      .object({ entity: z.enum(['schools', 'vendors', 'orders', 'applications', 'vacancies', 'payments']) })
      .parse(req.body);
    const data =
      entity === 'schools'
        ? await prisma.school.findMany({ where: { deletedAt: null } })
        : entity === 'vendors'
        ? await prisma.vendor.findMany({ where: { deletedAt: null } })
        : entity === 'orders'
        ? await prisma.order.findMany()
        : entity === 'applications'
        ? await prisma.application.findMany()
        : entity === 'vacancies'
        ? await prisma.vacancy.findMany()
        : await prisma.payment.findMany();
    await writeAudit({ req, action: 'EXPORT', entity });
    res.json({ success: true, data });
  }),
);

export default router;
