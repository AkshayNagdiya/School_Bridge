import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { asyncHandler } from '../../utils/asyncHandler';
import { ApiError } from '../../utils/ApiError';
import { capturePayment } from '../../services/payments';

const router = Router();

export function signWebhookPayload(payload: unknown): string {
  return crypto.createHmac('sha256', env.PAYMENT_WEBHOOK_SECRET).update(JSON.stringify(payload)).digest('hex');
}

router.post(
  '/gateway',
  asyncHandler(async (req: Request, res: Response) => {
    const signature = String(req.headers['x-signature'] ?? req.headers['x-webhook-signature'] ?? '');
    const expected = signWebhookPayload(req.body);
    if (!signature || signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
      throw ApiError.unauthorized('INVALID_SIGNATURE', 'Invalid webhook signature');
    }

    const body = z
      .object({
        event: z.enum(['payment.captured', 'payment.failed']),
        paymentId: z.string().optional(),
        gatewayOrderId: z.string().optional(),
        gatewayPaymentId: z.string().optional(),
      })
      .parse(req.body);

    const payment = body.paymentId
      ? await prisma.payment.findUnique({ where: { id: body.paymentId } })
      : body.gatewayOrderId
      ? await prisma.payment.findFirst({ where: { gatewayOrderId: body.gatewayOrderId } })
      : null;
    if (!payment) throw ApiError.notFound('PAYMENT_NOT_FOUND');

    if (body.event === 'payment.captured') {
      await capturePayment(payment.id, body.gatewayPaymentId);
    } else {
      await prisma.payment.updateMany({ where: { id: payment.id, status: 'CREATED' }, data: { status: 'FAILED' } });
      logger.warn({ paymentId: payment.id }, 'payment failed via webhook');
    }

    res.json({ success: true, data: { received: true } });
  }),
);

export default router;
