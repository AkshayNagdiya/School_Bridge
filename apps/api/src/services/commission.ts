import { CommissionRule, Prisma } from '@prisma/client';
import { prisma } from '../config/db';

export type ResolvedRule = CommissionRule | null;

export async function resolveCommissionRule(
  vendorId: string,
  category?: string | null,
): Promise<ResolvedRule> {
  const now = new Date();
  const rules = await prisma.commissionRule.findMany({
    where: {
      status: 'ACTIVE',
      effectiveFrom: { lte: now },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: now } }],
    },
    orderBy: { createdAt: 'desc' },
  });

  const vendorRule = rules.find((r) => r.scope === 'VENDOR' && r.vendorId === vendorId);
  const categoryRule = category
    ? rules.find((r) => r.scope === 'CATEGORY' && r.category === category)
    : undefined;
  const globalRule = rules.find((r) => r.scope === 'GLOBAL');
  return vendorRule ?? categoryRule ?? globalRule ?? null;
}

export function ruleToInput(rule: CommissionRule) {
  return {
    type: rule.type,
    rateBps: rule.rateBps,
    flatPaise: rule.flatPaise,
    slabs: rule.slabs as Prisma.JsonValue,
    minPaise: rule.minPaise,
    maxPaise: rule.maxPaise,
    gstOnCommission: rule.gstOnCommission,
  };
}
