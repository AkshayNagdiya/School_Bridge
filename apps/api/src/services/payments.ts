import { prisma } from '../config/db';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { ApiError } from '../utils/ApiError';
import { notifySchoolAdmins, notifyVendorAdmins } from '../utils/notify';

/**
 * Captures a payment, writes the ledger split (commission, GST on commission,
 * vendor payable) and updates the invoice/order. Idempotent by payment id.
 */
export async function capturePayment(paymentId: string, gatewayPaymentId?: string) {
  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { id: paymentId } });
    if (!payment) throw ApiError.notFound('PAYMENT_NOT_FOUND');
    if (payment.status === 'REFUNDED') throw ApiError.conflict('PAYMENT_REFUNDED');
    if (payment.status === 'FAILED') throw ApiError.badRequest('PAYMENT_FAILED');
    if (payment.status === 'CAPTURED') return { payment, alreadyCaptured: true };

    const order = await tx.order.findUnique({ where: { id: payment.orderId } });
    if (!order) throw ApiError.notFound('ORDER_NOT_FOUND');

    const claimed = await tx.payment.updateMany({
      where: { id: paymentId, status: 'CREATED' },
      data: {
        status: 'CAPTURED',
        paidAt: new Date(),
        gatewayPaymentId: gatewayPaymentId ?? payment.gatewayPaymentId ?? `mock_${payment.id}`,
      },
    });
    if (claimed.count === 0) {
      const current = await tx.payment.findUnique({ where: { id: paymentId } });
      if (current?.status === 'CAPTURED') return { payment: current, alreadyCaptured: true };
      throw ApiError.conflict('PAYMENT_STATE_CHANGED', 'Payment state changed, please retry');
    }

    const rateBps = BigInt(order.commissionRateBps);
    const fullCommission = (order.subtotalPaise * rateBps + 5000n) / 10000n;
    const commissionPaise =
      order.totalPaise > 0n
        ? (fullCommission * payment.amountPaise) / order.totalPaise
        : 0n;
    const gstRate = BigInt(env.PLATFORM_GST_RATE_BPS);
    const gstPaise = (commissionPaise * gstRate + 5000n) / 10000n;
    const vendorPayablePaise =
      payment.amountPaise - commissionPaise - gstPaise > 0n
        ? payment.amountPaise - commissionPaise - gstPaise
        : 0n;

    const existing = await tx.ledgerEntry.count({ where: { paymentId } });
    if (existing === 0) {
      await tx.ledgerEntry.createMany({
        data: [
          { orderId: order.id, paymentId, account: 'SCHOOL', direction: 'DEBIT', amountPaise: payment.amountPaise },
          { orderId: order.id, paymentId, account: 'PLATFORM_COMMISSION', direction: 'CREDIT', amountPaise: commissionPaise },
          { orderId: order.id, paymentId, account: 'GST_ON_COMMISSION', direction: 'CREDIT', amountPaise: gstPaise },
          { orderId: order.id, paymentId, account: 'VENDOR_PAYABLE', direction: 'CREDIT', amountPaise: vendorPayablePaise },
        ],
      });
    }

    const updated = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });

    const captured = await tx.payment.aggregate({
      where: { invoiceId: payment.invoiceId, status: 'CAPTURED' },
      _sum: { amountPaise: true },
    });
    const invoice = await tx.invoice.findUnique({ where: { id: payment.invoiceId } });
    if (invoice) {
      const paid = captured._sum.amountPaise ?? 0n;
      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          status: paid >= invoice.totalPaise ? 'PAID' : 'PARTIALLY_PAID',
        },
      });
      await tx.order.update({
        where: { id: order.id },
        data: { paymentStatus: paid >= invoice.totalPaise ? 'PAID' : 'PARTIALLY_PAID' },
      });
    }

    return { payment: updated, alreadyCaptured: false, order, commissionPaise, gstPaise, vendorPayablePaise };
  });

  if (!result.alreadyCaptured && result.order) {
    await Promise.all([
      notifySchoolAdmins(result.order.schoolId, {
        type: 'PAYMENT_RECEIVED',
        title: 'Payment received',
        body: `Payment recorded for order ${result.order.orderNo}.`,
        link: `/school/orders/${result.order.id}`,
      }),
      notifyVendorAdmins(result.order.vendorId, {
        type: 'PAYMENT_RECEIVED',
        title: 'Payment received for your order',
        body: `Order ${result.order.orderNo} has been paid. Your payable is being calculated.`,
        link: `/vendor/orders/${result.order.id}`,
      }),
    ]).catch((err) => logger.warn({ err }, 'payment notification failed'));
  }

  return result.payment;
}

export async function refundPayment(paymentId: string, actorId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw ApiError.notFound('PAYMENT_NOT_FOUND');
  if (payment.status !== 'CAPTURED') throw ApiError.badRequest('NOT_REFUNDABLE', 'Only captured payments can be refunded');

  await prisma.$transaction(async (tx) => {
    const entries = await tx.ledgerEntry.findMany({ where: { paymentId } });
    const reversals = entries.map((e) => ({
      orderId: e.orderId,
      paymentId: e.paymentId,
      account: e.account,
      direction: e.direction === 'DEBIT' ? ('CREDIT' as const) : ('DEBIT' as const),
      amountPaise: e.amountPaise,
    }));
    if (reversals.length) await tx.ledgerEntry.createMany({ data: reversals });
    await tx.payment.update({ where: { id: paymentId }, data: { status: 'REFUNDED' } });
    const invoice = await tx.invoice.findUnique({ where: { id: payment.invoiceId } });
    if (invoice) {
      const captured = await tx.payment.aggregate({
        where: { invoiceId: invoice.id, status: 'CAPTURED' },
        _sum: { amountPaise: true },
      });
      const paid = captured._sum.amountPaise ?? 0n;
      await tx.invoice.update({
        where: { id: invoice.id },
        data: { status: paid > 0n ? 'PARTIALLY_PAID' : 'ISSUED' },
      });
      await tx.order.update({
        where: { id: payment.orderId },
        data: { paymentStatus: paid > 0n ? 'PARTIALLY_PAID' : 'UNPAID' },
      });
    }
  });

  await prisma.auditLog.create({
    data: {
      actorId,
      action: 'REFUND_PAYMENT',
      entity: 'Payment',
      entityId: paymentId,
    },
  });
  return { refunded: true };
}
