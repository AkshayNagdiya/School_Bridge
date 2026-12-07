import { Prisma, WalletTxnType } from '@prisma/client';
import { prisma } from '../config/db';
import { ApiError } from '../utils/ApiError';

export async function ensureWallet(tx: Prisma.TransactionClient, schoolId: string) {
  return tx.schoolWallet.upsert({
    where: { schoolId },
    create: { schoolId, balancePaise: 0n },
    update: {},
  });
}

export async function creditWallet(
  schoolId: string,
  amountPaise: bigint,
  type: WalletTxnType,
  description: string,
  userId?: string,
  reference?: string,
) {
  if (amountPaise <= 0n) throw ApiError.badRequest('INVALID_AMOUNT', 'Amount must be positive');
  return prisma.$transaction(async (tx) => {
    const wallet = await ensureWallet(tx, schoolId);
    const updated = await tx.schoolWallet.update({
      where: { id: wallet.id },
      data: { balancePaise: { increment: amountPaise } },
    });
    const txn = await tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        schoolId,
        type,
        amountPaise,
        balanceAfterPaise: updated.balancePaise,
        description,
        reference,
        createdBy: userId,
      },
    });
    return { wallet: updated, transaction: txn };
  });
}

export async function debitWallet(
  tx: Prisma.TransactionClient,
  schoolId: string,
  amountPaise: bigint,
  description: string,
  userId?: string,
  reference?: string,
) {
  const wallet = await ensureWallet(tx, schoolId);
  const updated = await tx.schoolWallet.updateMany({
    where: { id: wallet.id, balancePaise: { gte: amountPaise } },
    data: { balancePaise: { decrement: amountPaise } },
  });
  if (updated.count === 0) {
    const current = await tx.schoolWallet.findUnique({ where: { id: wallet.id } });
    throw ApiError.badRequest(
      'INSUFFICIENT_WALLET',
      'Insufficient wallet balance. Add funds before continuing.',
      { requiredPaise: amountPaise, balancePaise: current?.balancePaise ?? 0n },
    );
  }
  const fresh = await tx.schoolWallet.findUnique({ where: { id: wallet.id } });
  const txn = await tx.walletTransaction.create({
    data: {
      walletId: wallet.id,
      schoolId,
      type: 'DEBIT',
      amountPaise,
      balanceAfterPaise: fresh?.balancePaise ?? 0n,
      description,
      reference,
      createdBy: userId,
    },
  });
  return { wallet: fresh, transaction: txn };
}

export async function getWalletSummary(schoolId: string) {
  const wallet = await ensureWallet(prisma, schoolId);
  const transactions = await prisma.walletTransaction.findMany({
    where: { schoolId },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return { wallet, transactions };
}
