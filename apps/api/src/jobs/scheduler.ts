import { prisma } from '../config/db';
import { logger } from '../config/logger';

let timer: NodeJS.Timeout | null = null;

export async function runDueJobs(): Promise<void> {
  try {
    const now = new Date();
    const [vacancies, quotations, tokens] = await Promise.all([
      prisma.vacancy.updateMany({
        where: { status: 'PUBLISHED', lastDate: { lt: now } },
        data: { status: 'EXPIRED' },
      }),
      prisma.quotation.updateMany({
        where: { status: 'SUBMITTED', validTill: { lt: now } },
        data: { status: 'EXPIRED' },
      }),
      prisma.authToken.deleteMany({ where: { expiresAt: { lt: now } } }),
    ]);
    const expiredBlocks = await releaseExpiredBlocks(now);
    if (vacancies.count || quotations.count || tokens.count || expiredBlocks) {
      logger.info(
        { vacancies: vacancies.count, quotations: quotations.count, tokens: tokens.count, expiredBlocks },
        'scheduler: expiry job completed',
      );
    }
  } catch (err) {
    logger.error({ err }, 'scheduler: job failed');
  }
}

async function releaseExpiredBlocks(now: Date): Promise<number> {
  const blocks = await prisma.accessBlock.findMany({
    where: { expiresAt: { lt: now, not: null }, expiredAt: null, action: 'BLOCK' },
    orderBy: { at: 'desc' },
  });
  let released = 0;
  for (const block of blocks) {
    try {
      const id = block.entityId ?? undefined;
      if (block.entityType === 'SCHOOL' && id) {
        await prisma.school.update({ where: { id }, data: { status: 'ACTIVE', blockedReason: null, blockedAt: null } });
      } else if (block.entityType === 'VENDOR' && id) {
        await prisma.vendor.update({ where: { id }, data: { status: 'ACTIVE', blockedReason: null, blockedAt: null } });
        await prisma.catalogItem.updateMany({ where: { vendorId: id }, data: { blockedAt: null } });
      } else if (block.entityType === 'USER' && id) {
        await prisma.user.update({ where: { id }, data: { isActive: true, blockedReason: null, blockedAt: null } });
      } else if (block.entityType === 'VACANCY' && id) {
        await prisma.vacancy.update({ where: { id }, data: { status: 'PUBLISHED' } }).catch(() => undefined);
      } else if (block.entityType === 'CATALOG_ITEM' && id) {
        await prisma.catalogItem.update({ where: { id }, data: { blockedAt: null } });
      } else if (block.entityType === 'ORDER' && id) {
        await prisma.order.update({ where: { id }, data: { frozen: false } });
      } else if (block.entityType === 'SETTLEMENT' && id) {
        await prisma.settlement.update({ where: { id }, data: { status: 'PENDING' } });
      } else if (['EMAIL', 'PHONE', 'IP'].includes(block.entityType)) {
        const value = block.value ?? block.entityId;
        if (value) {
          await prisma.blocklist.deleteMany({
            where: { type: block.entityType as 'EMAIL' | 'PHONE' | 'IP', value },
          });
        }
      }
      await prisma.accessBlock.update({ where: { id: block.id }, data: { expiredAt: new Date() } });
      released += 1;
    } catch (err) {
      logger.warn({ err, blockId: block.id }, 'scheduler: failed to release expired block');
    }
  }
  return released;
}

export function startScheduler(intervalMs = 5 * 60 * 1000): void {
  if (timer) return;
  void runDueJobs();
  timer = setInterval(() => void runDueJobs(), intervalMs);
  logger.info({ intervalMs }, 'scheduler started');
}

export function stopScheduler(): void {
  if (timer) clearInterval(timer);
  timer = null;
}
