import { describe, expect, it } from 'vitest';
import {
  CSR_TIERS_MYR, FEE_CAP_MYR, GRACE_DAYS, ISSUANCE_RATE, MAX_ROLLOVER_CYCLES,
  MAX_TRANCHE_DAYS, PAYOUT_HOLD_DAYS, PRESELECTED_GIFT_MYR, PRODUCT_NAME,
  RESERVE_RATE, SUGGESTED_GIFTS_MYR,
} from './config';
import { costScenarios } from './cost';
import { formatMYR, formatPct, formatUSDApprox } from './format';

describe('waiver terms config', () => {
  it('carries the agreed defaults in one place', () => {
    expect(PRODUCT_NAME).toBe('Waivnest');
    expect(FEE_CAP_MYR).toBe(350);
    expect(GRACE_DAYS).toBe(14);
    expect(SUGGESTED_GIFTS_MYR).toEqual([50, 150, 450]);
    expect(PRESELECTED_GIFT_MYR).toBe(150);
    expect(CSR_TIERS_MYR).toEqual([1000, 5000, 25000]);
    expect(MAX_ROLLOVER_CYCLES).toBe(3);
    expect(MAX_TRANCHE_DAYS).toBe(90);
    expect(ISSUANCE_RATE + RESERVE_RATE).toBe(1);
    expect(PAYOUT_HOLD_DAYS).toBe(14);
  });
});

describe('costScenarios', () => {
  it('returns low, base and high with zero server inference', () => {
    const scenarios = costScenarios();
    expect(scenarios.map((s) => s.label)).toEqual(['Low', 'Base', 'High']);
    for (const s of scenarios) {
      expect(s.inferenceMYR).toBe(0);
      expect(s.assumptions).toContain('browser inference');
      expect(s.assumptions).toContain('Assumption');
    }
  });

  it('computes cost and funds per 1,000 users from the assumptions', () => {
    for (const s of costScenarios()) {
      expect(s.costPer1000MYR).toBeCloseTo(((s.hostingMYR + s.inferenceMYR) / s.users) * 1000, 2);
      expect(s.fundsPer1000MYR).toBeCloseTo(1000 * s.conversion * s.avgGiftMYR, 2);
      expect(s.fundsPer1000MYR).toBeGreaterThan(s.costPer1000MYR);
    }
  });
});

describe('format helpers', () => {
  it('formats MYR primary, percent, and dated USD secondary', () => {
    expect(formatMYR(1250)).toBe('RM 1,250');
    expect(formatMYR(49.5)).toBe('RM 49.50');
    expect(formatPct(0.423)).toBe('42%');
    expect(formatUSDApprox(150)).toContain('US$36');
    expect(formatUSDApprox(150)).toContain('24 Dec 2026');
    expect(formatUSDApprox(20)).toContain('US$4.80');
  });
});
