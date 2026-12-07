import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';
import { logger } from '../config/logger';

export async function verifyCaptcha(req: Request, _res: Response, next: NextFunction) {
  if (!env.CAPTCHA_ENABLED) return next();
  const token = (req.body?.captchaToken as string) || (req.headers['x-captcha-token'] as string);
  if (!token) return next(ApiError.badRequest('CAPTCHA_REQUIRED', 'Captcha is required'));

  try {
    const url = `https://hcaptcha.com/siteverify`;
    const params = new URLSearchParams({
      secret: env.CAPTCHA_SECRET ?? '',
      response: token,
      remoteip: req.ip ?? '',
    });
    const res = await fetch(url, { method: 'POST', body: params });
    const data = (await res.json()) as { success: boolean };
    if (!data.success) return next(ApiError.badRequest('CAPTCHA_FAILED', 'Captcha verification failed'));
    next();
  } catch (err) {
    logger.warn({ err }, 'captcha verification error');
    next(ApiError.badRequest('CAPTCHA_FAILED', 'Captcha verification failed'));
  }
}
