export interface CommissionRuleLike {
  type: 'PERCENTAGE' | 'FLAT' | 'SLAB' | string;
  rateBps: number;
  flatPaise?: bigint | number | null;
  slabs?: unknown;
  minPaise?: bigint | number | null;
  maxPaise?: bigint | number | null;
  gstOnCommission?: boolean;
}

const toBig = (v: bigint | number | null | undefined): bigint =>
  v === null || v === undefined ? 0n : typeof v === 'bigint' ? v : BigInt(Math.round(v));

export function computeCommissionPaise(
  subtotalPaise: bigint,
  rule: CommissionRuleLike | null | undefined,
  gstRateBps = 1800,
): { commissionPaise: bigint; gstPaise: bigint } {
  if (!rule) return { commissionPaise: 0n, gstPaise: 0n };

  let commission = 0n;

  if (rule.type === 'FLAT') {
    commission = toBig(rule.flatPaise);
  } else if (rule.type === 'SLAB') {
    const slabs = Array.isArray(rule.slabs)
      ? (rule.slabs as Array<{ upto?: number | string; rateBps?: number }>)
      : [];
    const ordered = [...slabs].sort((a, b) => Number(a.upto ?? Infinity) - Number(b.upto ?? Infinity));
    let rateBps = ordered.length ? Number(ordered[ordered.length - 1]?.rateBps ?? 0) : rule.rateBps;
    for (const slab of ordered) {
      if (slab.upto === undefined || subtotalPaise <= BigInt(slab.upto)) {
        rateBps = Number(slab.rateBps ?? 0);
        break;
      }
    }
    commission = (subtotalPaise * BigInt(rateBps) + 5000n) / 10000n;
  } else {
    commission = (subtotalPaise * BigInt(rule.rateBps) + 5000n) / 10000n;
  }

  const min = toBig(rule.minPaise);
  const max = toBig(rule.maxPaise);
  if (min > 0n && commission < min) commission = min;
  if (max > 0n && commission > max) commission = max;

  const gstPaise =
    rule.gstOnCommission === false
      ? 0n
      : (commission * BigInt(gstRateBps) + 5000n) / 10000n;

  return { commissionPaise: commission, gstPaise };
}

export function splitPayment(
  totalPaise: bigint,
  commissionPaise: bigint,
  gstPaise: bigint,
): { commissionPaise: bigint; gstPaise: bigint; vendorPayablePaise: bigint } {
  const vendorPayable = totalPaise - commissionPaise - gstPaise;
  return {
    commissionPaise,
    gstPaise,
    vendorPayablePaise: vendorPayable < 0n ? 0n : vendorPayable,
  };
}
