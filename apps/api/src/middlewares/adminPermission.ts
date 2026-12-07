import { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError';
import { hasAdminPermission, loadAdminPermissions } from '../utils/adminPermissions';

export function requireAdminPermission(...permissions: string[]) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      if (req.user.role === 'SUPER_ADMIN') return next();
      const granted = req.user.permissions ?? (await loadAdminPermissions(req.user.id));
      req.user.permissions = granted;
      const ok = permissions.length === 0 || permissions.some((p) => hasAdminPermission(granted, p));
      if (!ok) throw ApiError.forbidden('MISSING_PERMISSION', 'You do not have permission for this module');
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireAnyAdminPermission(...permissions: string[]) {
  return requireAdminPermission(...permissions.length ? permissions : ['__none__']);
}
