import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { env } from '../../config/env';
import { authenticate } from '../../middlewares/authenticate';
import { authLimiter } from '../../middlewares/rateLimit';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendEmail, emailTemplate } from '../../utils/email';
import {
  generateOpaqueToken,
  hashToken,
  refreshExpiryDate,
  signAccessToken,
} from '../../utils/token';
import { writeAudit } from '../../utils/audit';

const router = Router();

const cookieOptions = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: 'strict' as const,
  path: '/api/v1/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

function publicUser(user: {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  schoolId: string | null;
  vendorId: string | null;
  isEmailVerified: boolean;
  twoFactorEnabled: boolean;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    schoolId: user.schoolId,
    vendorId: user.vendorId,
    isEmailVerified: user.isEmailVerified,
    twoFactorEnabled: user.twoFactorEnabled,
  };
}

async function issueSession(user: {
  id: string;
  name: string;
  email: string;
  role: string;
  schoolId: string | null;
  vendorId: string | null;
  refreshTokenVersion: number;
}) {
  const refresh = generateOpaqueToken();
  await prisma.authToken.create({
    data: {
      userId: user.id,
      type: 'REFRESH',
      tokenHash: hashToken(refresh),
      expiresAt: refreshExpiryDate(),
    },
  });
  const accessToken = signAccessToken({
    sub: user.id,
    role: user.role,
    email: user.email,
    name: user.name,
    schoolId: user.schoolId,
    vendorId: user.vendorId,
    ver: user.refreshTokenVersion,
  });
  return { accessToken, refresh };
}

router.post(
  '/login',
  authLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const body = z
      .object({ email: z.string().email(), password: z.string().min(1) })
      .parse(req.body);

    const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (!user || user.deletedAt) throw ApiError.unauthorized('INVALID_CREDENTIALS', 'Invalid email or password');
    if (!user.isActive) throw ApiError.forbidden('ACCOUNT_DISABLED', user.blockedReason || 'Account is disabled');

    const ok = await bcrypt.compare(body.password, user.passwordHash);
    if (!ok) throw ApiError.unauthorized('INVALID_CREDENTIALS', 'Invalid email or password');

    if (user.schoolId) {
      const school = await prisma.school.findUnique({ where: { id: user.schoolId } });
      if (!school || school.status === 'BLOCKED') throw ApiError.forbidden('SCHOOL_BLOCKED', 'School account is blocked');
    }
    if (user.vendorId) {
      const vendor = await prisma.vendor.findUnique({ where: { id: user.vendorId } });
      if (!vendor || vendor.status === 'BLOCKED') throw ApiError.forbidden('VENDOR_BLOCKED', 'Vendor account is blocked');
    }

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const { accessToken, refresh } = await issueSession(user);
    res.cookie('refresh_token', refresh, cookieOptions);

    const permissions =
      user.role === 'ADMIN' || user.role === 'SUPER_ADMIN'
        ? (
            await prisma.adminPermission.findMany({ where: { adminId: user.id } })
          ).map((p) => p.permission)
        : [];

    res.json({ success: true, data: { user: publicUser(user), accessToken, permissions } });
  }),
);

router.post(
  '/refresh',
  asyncHandler(async (req: Request, res: Response) => {
    const token = (req.cookies?.refresh_token as string) || (req.body?.refreshToken as string);
    if (!token) throw ApiError.unauthorized('NO_REFRESH_TOKEN', 'No refresh token');

    const stored = await prisma.authToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!stored || stored.type !== 'REFRESH' || stored.expiresAt < new Date()) {
      res.clearCookie('refresh_token', cookieOptions);
      throw ApiError.unauthorized('INVALID_REFRESH_TOKEN', 'Invalid refresh token');
    }
    if (stored.usedAt) {
      await prisma.$transaction([
        prisma.user.update({ where: { id: stored.userId }, data: { refreshTokenVersion: { increment: 1 } } }),
        prisma.authToken.deleteMany({ where: { userId: stored.userId } }),
      ]);
      res.clearCookie('refresh_token', cookieOptions);
      throw ApiError.unauthorized('REFRESH_REUSE', 'Session has been revoked. Please sign in again.');
    }

    const user = await prisma.user.findUnique({ where: { id: stored.userId } });
    if (!user || !user.isActive || user.deletedAt) {
      res.clearCookie('refresh_token', cookieOptions);
      throw ApiError.unauthorized('ACCOUNT_DISABLED', 'Account is disabled');
    }
    if (user.schoolId) {
      const school = await prisma.school.findUnique({ where: { id: user.schoolId } });
      if (!school || school.status === 'BLOCKED' || school.deletedAt) {
        res.clearCookie('refresh_token', cookieOptions);
        throw ApiError.forbidden('SCHOOL_BLOCKED', 'Your school account is blocked');
      }
    }
    if (user.vendorId) {
      const vendor = await prisma.vendor.findUnique({ where: { id: user.vendorId } });
      if (!vendor || vendor.status === 'BLOCKED' || vendor.deletedAt) {
        res.clearCookie('refresh_token', cookieOptions);
        throw ApiError.forbidden('VENDOR_BLOCKED', 'Your vendor account is blocked');
      }
    }

    const claimed = await prisma.authToken.updateMany({ where: { id: stored.id, usedAt: null }, data: { usedAt: new Date() } });
    if (claimed.count === 0) {
      res.clearCookie('refresh_token', cookieOptions);
      throw ApiError.unauthorized('INVALID_REFRESH_TOKEN', 'Invalid refresh token');
    }
    const { accessToken, refresh } = await issueSession(user);
    res.cookie('refresh_token', refresh, cookieOptions);
    const permissions =
      user.role === 'ADMIN' || user.role === 'SUPER_ADMIN'
        ? (await prisma.adminPermission.findMany({ where: { adminId: user.id } })).map((p) => p.permission)
        : [];
    res.json({ success: true, data: { user: publicUser(user), accessToken, permissions } });
  }),
);

router.post(
  '/logout',
  asyncHandler(async (req: Request, res: Response) => {
    const token = (req.cookies?.refresh_token as string) || (req.body?.refreshToken as string);
    if (token) {
      await prisma.authToken
        .updateMany({ where: { tokenHash: hashToken(token) }, data: { usedAt: new Date() } })
        .catch(() => undefined);
    }
    res.clearCookie('refresh_token', cookieOptions);
    res.json({ success: true, data: { loggedOut: true } });
  }),
);

router.post(
  '/forgot-password',
  authLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (user) {
      const token = generateOpaqueToken();
      await prisma.authToken.create({
        data: {
          userId: user.id,
          type: 'RESET',
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      const link = `${env.clientUrls[0]}/reset-password?token=${token}`;
      await sendEmail(
        user.email,
        'Reset your password',
        emailTemplate('Reset your password', '<p>Click the button below to choose a new password. The link expires in 1 hour.</p>', {
          label: 'Reset password',
          url: link,
        }),
      );
      if (!env.isProd) {
        return res.json({ success: true, data: { sent: true, resetToken: token } });
      }
    }
    res.json({ success: true, data: { sent: true } });
  }),
);

router.post(
  '/reset-password',
  authLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const { token, password } = z
      .object({ token: z.string().min(10), password: z.string().min(8) })
      .parse(req.body);
    const stored = await prisma.authToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!stored || stored.type !== 'RESET' || stored.usedAt || stored.expiresAt < new Date()) {
      throw ApiError.badRequest('INVALID_TOKEN', 'Reset link is invalid or expired');
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: stored.userId },
        data: { passwordHash, refreshTokenVersion: { increment: 1 } },
      }),
      prisma.authToken.update({ where: { id: stored.id }, data: { usedAt: new Date() } }),
    ]);
    res.json({ success: true, data: { reset: true } });
  }),
);

router.post(
  '/accept-invite',
  asyncHandler(async (req: Request, res: Response) => {
    const { token, password } = z
      .object({ token: z.string().min(10), password: z.string().min(8) })
      .parse(req.body);
    const stored = await prisma.authToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!stored || stored.type !== 'INVITE' || stored.usedAt || stored.expiresAt < new Date()) {
      throw ApiError.badRequest('INVALID_TOKEN', 'Invite link is invalid or expired');
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: stored.userId },
        data: { passwordHash, isActive: true, isEmailVerified: true },
      });
      await tx.authToken.update({ where: { id: stored.id }, data: { usedAt: new Date() } });
      return u;
    });
    await writeAudit({ req, action: 'ACCEPT_INVITE', entity: 'User', entityId: user.id });
    res.json({ success: true, data: { accepted: true } });
  }),
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw ApiError.notFound('USER_NOT_FOUND');
    const permissions =
      user.role === 'ADMIN' || user.role === 'SUPER_ADMIN'
        ? (await prisma.adminPermission.findMany({ where: { adminId: user.id } })).map((p) => p.permission)
        : [];
    let tenant: unknown = null;
    if (user.schoolId) tenant = await prisma.school.findUnique({ where: { id: user.schoolId } });
    if (user.vendorId) tenant = await prisma.vendor.findUnique({ where: { id: user.vendorId } });
    res.json({ success: true, data: { user: publicUser(user), permissions, tenant } });
  }),
);

export default router;
