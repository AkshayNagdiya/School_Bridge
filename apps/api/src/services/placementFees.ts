import { PlacementFeeRule, Prisma } from '@prisma/client';
import { prisma } from '../config/db';
import { env } from '../config/env';
import { getSetting } from '../utils/settings';

export interface ComputedFee {
  rule: PlacementFeeRule | null;
  feePaise: bigint;
  gstPaise: bigint;
  totalPaise: bigint;
  gstBps: number;
}

function clamp(value: bigint, rule: PlacementFeeRule | null): bigint {
  let out = value < 0n ? 0n : value;
  if (rule?.minPaise != null && out < rule.minPaise) out = rule.minPaise;
  if (rule?.maxPaise != null && out > rule.maxPaise) out = rule.maxPaise;
  return out;
}

export async function resolvePlacementFeeRule(schoolId: string, category?: string | null): Promise<PlacementFeeRule | null> {
  const now = new Date();
  const candidates = await prisma.placementFeeRule.findMany({
    where: {
      status: 'ACTIVE',
      effectiveFrom: { lte: now },
      AND: [{ OR: [{ effectiveTo: null }, { effectiveTo: { gte: now } }] }],
      OR: [
        { scope: 'SCHOOL', schoolId },
        { scope: 'CATEGORY', category: category ?? '__none__' },
        { scope: 'GLOBAL' },
      ],
    },
    orderBy: { effectiveFrom: 'desc' },
  });
  const school = candidates.find((r) => r.scope === 'SCHOOL' && r.schoolId === schoolId);
  if (school) return school;
  const cat = candidates.find((r) => r.scope === 'CATEGORY' && r.category && r.category === category);
  if (cat) return cat;
  return candidates.find((r) => r.scope === 'GLOBAL') ?? null;
}

export async function computePlacementFee(
  schoolId: string,
  annualCtcPaise: bigint | null,
  category?: string | null,
): Promise<ComputedFee> {
  const rule = await resolvePlacementFeeRule(schoolId, category);
  const fallback = await getSetting<{ flatPaise?: number; gstOnFee?: boolean; gstBps?: number }>(
    'placement_fee_default',
    { flatPaise: 500000, gstOnFee: true },
  );

  let fee = 0n;
  if (rule) {
    if (rule.type === 'FIXED') fee = rule.flatPaise ?? 0n;
    else fee = annualCtcPaise ? (annualCtcPaise * BigInt(rule.rateBps)) / 10000n : (rule.minPaise ?? 0n);
    fee = clamp(fee, rule);
  } else if (annualCtcPaise) {
    fee = (annualCtcPaise * 200n) / 10000n;
    fee = fee < BigInt(fallback.flatPaise ?? 500000) ? BigInt(fallback.flatPaise ?? 500000) : fee;
  } else {
    fee = BigInt(fallback.flatPaise ?? 500000);
  }

  const gstEnabled = rule ? rule.gstOnFee : fallback.gstOnFee !== false;
  const gstBps = fallback.gstBps ?? env.PLATFORM_GST_RATE_BPS;
  const gstPaise = gstEnabled ? (fee * BigInt(gstBps)) / 10000n : 0n;

  return { rule, feePaise: fee, gstPaise, totalPaise: fee + gstPaise, gstBps };
}
