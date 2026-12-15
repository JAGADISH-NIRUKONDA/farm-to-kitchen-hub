export interface BulkPricingTier {
  min_qty: number;
  max_qty?: number | null;
  discount_percent: number;
  label?: string;
}

export interface BulkPriceResult {
  baseUnitPrice: number;
  effectiveUnitPrice: number;
  discountPercent: number;
  savingsPerUnit: number;
  totalSavings: number;
  lineTotal: number;
  appliedTier: BulkPricingTier | null;
}

function toPaise(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) return 0;
  return Math.round(amount * 100);
}

function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

export function calculateBulkPrice(
  basePrice: number,
  quantity: number,
  tiers: BulkPricingTier[] = []
): BulkPriceResult {
  const price = Number(basePrice);
  const qty = Number(quantity);

  if (!Number.isFinite(price) || price < 0 || !Number.isFinite(qty) || qty <= 0) {
    return {
      baseUnitPrice: 0,
      effectiveUnitPrice: 0,
      discountPercent: 0,
      savingsPerUnit: 0,
      totalSavings: 0,
      lineTotal: 0,
      appliedTier: null,
    };
  }

  const eligibleTiers = (Array.isArray(tiers) ? tiers : [])
    .filter((t) => {
      const min = Number(t.min_qty);
      const max = t.max_qty !== undefined && t.max_qty !== null ? Number(t.max_qty) : null;
      const disc = Number(t.discount_percent);
      return (
        Number.isFinite(min) &&
        Number.isFinite(disc) &&
        disc > 0 &&
        disc <= 100 &&
        qty >= min &&
        (max === null || qty <= max)
      );
    })
    .sort((a, b) => Number(b.discount_percent) - Number(a.discount_percent));

  const appliedTier = eligibleTiers[0] || null;
  const discountPercent = appliedTier ? Number(appliedTier.discount_percent) : 0;

  const basePaise = toPaise(price);
  const discountPaisePerUnit = Math.round((basePaise * discountPercent) / 100);
  const effectivePaisePerUnit = Math.max(0, basePaise - discountPaisePerUnit);

  return {
    baseUnitPrice: fromPaise(basePaise),
    effectiveUnitPrice: fromPaise(effectivePaisePerUnit),
    discountPercent,
    savingsPerUnit: fromPaise(discountPaisePerUnit),
    totalSavings: fromPaise(Math.round(discountPaisePerUnit * qty)),
    lineTotal: fromPaise(Math.round(effectivePaisePerUnit * qty)),
    appliedTier: appliedTier
      ? {
          min_qty: Number(appliedTier.min_qty),
          max_qty:
            appliedTier.max_qty !== undefined && appliedTier.max_qty !== null
              ? Number(appliedTier.max_qty)
              : null,
          discount_percent: discountPercent,
          label: appliedTier.label || `${discountPercent}% Bulk Discount`,
        }
      : null,
  };
}
