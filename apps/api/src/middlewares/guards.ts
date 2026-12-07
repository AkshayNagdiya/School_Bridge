import { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError';
import { isFeatureEnabled, isMaintenanceEnabled } from '../utils/settings';

export async function maintenanceGuard(req: Request, _res: Response, next: NextFunction) {
  try {
    const path = req.path;
    if (
      path.startsWith('/api/v1/health') ||
      path === '/health' ||
      path === '/ready' ||
      path === '/api/v1/ready' ||
      path.startsWith('/api/v1/auth') ||
      path.startsWith('/api/v1/admin')
    ) {
      return next();
    }
    const { enabled, message } = await isMaintenanceEnabled();
    if (enabled) {
      return next(
        ApiError.serviceUnavailable(
          'MAINTENANCE_MODE',
          message || 'The platform is temporarily under maintenance. Please try again shortly.',
        ),
      );
    }
    next();
  } catch (err) {
    next(err);
  }
}

export function requireFeature(key: string) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const scopeId = req.user?.schoolId ?? req.user?.vendorId ?? null;
      if (!(await isFeatureEnabled(key, scopeId))) {
        return next(ApiError.serviceUnavailable('FEATURE_DISABLED', 'This feature is currently unavailable'));
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
