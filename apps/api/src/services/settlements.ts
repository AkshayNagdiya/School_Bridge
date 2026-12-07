import { prisma } from '../config/db';
import { ApiError } from '../utils/ApiError';

export async function generateSettlement(vendorId: string, periodFrom: Date, periodTo: Date) {
  const orders = await prisma.order.findMany({
    where: {
      vendorId,
      status: { in: ['DELIVERED', 'COMPLETED'] },
      paymentStatus: 'PAID',
      deliveredAt: { gte: periodFrom, lte: periodTo },
    },
    select: { id: true, totalPaise: true, subtotalPaise: true },
  });

  const settled = await prisma.settlementOrder.findMany({
    where: { orderId: { in: orders.map((o) => o.id) } },
    select: { orderId: true },
  });
  const settledIds = new Set(settled.map((s) => s.orderId));
  const eligible = orders.filter((o) => !settledIds.has(o.id));

  if (!eligible.length) {
    throw ApiError.badRequest('NOTHING_TO_SETTLE', 'No eligible orders in this period');
  }

  const entries = await prisma.ledgerEntry.findMany({
    where: { orderId: { in: eligible.map((o) => o.id) } },
  });

  let gross = 0n;
  let commission = 0n;
  let gst = 0n;
  let payable = 0n;
  for (const entry of entries) {
    const signed = entry.direction === 'DEBIT' ? entry.amountPaise : entry.amountPaise;
    if (entry.account === 'SCHOOL' && entry.direction === 'DEBIT') gross += signed;
    if (entry.account === 'PLATFORM_COMMISSION' && entry.direction === 'CREDIT') commission += signed;
    if (entry.account === 'GST_ON_COMMISSION' && entry.direction === 'CREDIT') gst += signed;
    if (entry.account === 'VENDOR_PAYABLE' && entry.direction === 'CREDIT') payable += signed;
  }
  const net = payable > 0n ? payable : gross - commission - gst;

  const settlement = await prisma.settlement.create({
    data: {
      vendorId,
      periodFrom,
      periodTo,
      grossPaise: gross,
      commissionPaise: commission,
      gstOnCommissionPaise: gst,
      netPayablePaise: net,
      status: 'PENDING',
      orders: { create: eligible.map((o) => ({ orderId: o.id })) },
    },
  });
  return settlement;
}

export async function setSettlementStatus(
  settlementId: string,
  status: 'APPROVED' | 'PAID' | 'ON_HOLD' | 'FAILED' | 'PENDING',
  actorId: string,
  payoutRef?: string,
) {
  const settlement = await prisma.settlement.findUnique({ where: { id: settlementId } });
  if (!settlement) throw ApiError.notFound('SETTLEMENT_NOT_FOUND');

  return prisma.settlement.update({
    where: { id: settlementId },
    data: {
      status,
      approvedBy: status === 'APPROVED' ? actorId : settlement.approvedBy,
      paidAt: status === 'PAID' ? new Date() : settlement.paidAt,
      payoutRef: payoutRef ?? settlement.payoutRef,
    },
  });
}
