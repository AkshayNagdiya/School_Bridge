import { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/db';
import { ApiError } from '../utils/ApiError';
import { verifyAccessToken } from '../utils/token';
import { loadAdminPermissions } from '../utils/adminPermissions';

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw ApiError.unauthorized('AUTH_REQUIRED', 'Authentication required');
    }
    const token = header.slice(7);
    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw ApiError.unauthorized('INVALID_TOKEN', 'Invalid or expired token');
    }

    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive || user.deletedAt) {
      throw ApiError.unauthorized('ACCOUNT_DISABLED', 'Account is disabled');
    }
    if (user.refreshTokenVersion !== payload.ver) {
      throw ApiError.unauthorized('SESSION_REVOKED', 'Session has been revoked');
    }

    if (payload.impersonatedBy) {
      if (!payload.sessionId) throw ApiError.unauthorized('IMPERSONATION_INVALID', 'Invalid impersonation session');
      const session = await prisma.impersonationSession.findUnique({ where: { id: payload.sessionId } });
      if (!session || session.endedAt || session.targetUserId !== user.id || session.adminId !== payload.impersonatedBy) {
        throw ApiError.unauthorized('IMPERSONATION_ENDED', 'Impersonation session has ended');
      }
      if (payload.impersonationMode === 'READ_ONLY' && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        throw ApiError.forbidden('READ_ONLY_IMPERSONATION', 'This impersonation session is read-only');
      }
    }

    if (user.schoolId) {
      const school = await prisma.school.findUnique({ where: { id: user.schoolId } });
      if (!school || school.status === 'BLOCKED' || school.deletedAt) {
        throw ApiError.forbidden('SCHOOL_BLOCKED', 'Your school account is blocked');
      }
    }
    if (user.vendorId) {
      const vendor = await prisma.vendor.findUnique({ where: { id: user.vendorId } });
      if (!vendor || vendor.status === 'BLOCKED' || vendor.deletedAt) {
        throw ApiError.forbidden('VENDOR_BLOCKED', 'Your vendor account is blocked');
      }
    }

    const permissions =
      user.role === 'ADMIN' || user.role === 'SUPER_ADMIN' ? await loadAdminPermissions(user.id) : [];

    req.user = {
      id: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
      schoolId: user.schoolId,
      vendorId: user.vendorId,
      permissions,
      impersonatedBy: payload.impersonatedBy,
      impersonationMode: payload.impersonationMode,
    };
    next();
  } catch (err) {
    next(err);
  }
}
