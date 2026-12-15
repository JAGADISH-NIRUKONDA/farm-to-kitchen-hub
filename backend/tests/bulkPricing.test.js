const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { calculateBulkPrice } = require('../src/utils/bulkPricing');

describe('Bulk Pricing (calculateBulkPrice)', () => {
  const configuredTiers = [
    { min_qty: 20, max_qty: 49, discount_percent: 5, label: 'Tier 1 (20-49 kg)' },
    { min_qty: 50, max_qty: 99, discount_percent: 10, label: 'Tier 2 (50-99 kg)' },
    { min_qty: 100, max_qty: null, discount_percent: 15, label: 'Tier 3 (100+ kg)' },
  ];

  it('1. applies standard pricing when quantity is below all tiers', () => {
    const res = calculateBulkPrice(40, 10, configuredTiers);
    assert.equal(res.effectiveUnitPrice, 40);
    assert.equal(res.discountPercent, 0);
    assert.equal(res.lineTotal, 400);
    assert.equal(res.appliedTier, null);
  });

  it('2. applies Tier 1 at minimum boundary', () => {
    const res = calculateBulkPrice(40, 20, configuredTiers);
    assert.equal(res.discountPercent, 5);
    assert.equal(res.effectiveUnitPrice, 38);
    assert.equal(res.totalSavings, 40);
    assert.equal(res.lineTotal, 760);
  });

  it('3. applies Tier 2 and Tier 3 accurately', () => {
    const t2 = calculateBulkPrice(100, 50, configuredTiers);
    assert.equal(t2.discountPercent, 10);
    assert.equal(t2.effectiveUnitPrice, 90);
    assert.equal(t2.lineTotal, 4500);

    const t3 = calculateBulkPrice(100, 100, configuredTiers);
    assert.equal(t3.discountPercent, 15);
    assert.equal(t3.effectiveUnitPrice, 85);
    assert.equal(t3.lineTotal, 8500);
  });

  it('4. handles invalid or zero quantity safely', () => {
    const res = calculateBulkPrice(40, -5, configuredTiers);
    assert.equal(res.lineTotal, 0);
    assert.equal(res.appliedTier, null);
  });
});
