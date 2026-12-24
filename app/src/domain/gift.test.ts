import { describe, expect, it } from 'vitest';
import { LISTINGS } from '../data/listings';
import { applyGift, completeAdoption, createInitialFund, previewGift } from './lifecycle';

const empty = () => createInitialFund([]);

describe('pooled gifts', () => {
  it('lets an RM 50 gift join the pool instead of dead-ending', () => {
    const { state, plan } = applyGift(empty(), LISTINGS, 50, 'Demo donor');
    expect(plan.selected).toEqual([]);
    expect(plan.pooledMYR).toBe(47);
    expect(plan.reserveMYR).toBe(3);
    expect(state.poolMYR).toBe(47);
    expect(state.ledger.some((e) => e.kind === 'pool')).toBe(true);
    expect(state.balanceMYR).toBe(50);
  });

  it('issues a waiver when pooled gifts reach a full fee, with share stated', () => {
    let state = empty();
    let last = applyGift(state, LISTINGS, 50, 'Donor one');
    state = last.state;
    last = applyGift(state, LISTINGS, 50, 'Donor two');
    state = last.state;
    // Pool is RM 94, still short of the cheapest RM 100 fee.
    expect(state.waivers.filter((w) => w.status === 'issued')).toEqual([]);
    last = applyGift(state, LISTINGS, 50, 'Donor three');
    state = last.state;
    expect(last.plan.poolIssued).toHaveLength(1);
    expect(last.plan.poolIssued[0].waiverMYR).toBe(100);
    expect(last.plan.poolSharePct).toBe(33);
    expect(state.poolMYR).toBe(41);
    const issued = state.waivers.find((w) => w.status === 'issued');
    expect(issued?.donorLabel).toBe('Pooled donors (sandbox)');
  });
});

describe('cover a specific animal', () => {
  it('issues for the chosen animal first when the gift reaches its fee', () => {
    const kopi = LISTINGS.find((l) => l.name.startsWith('Kopi'))!;
    const { state, plan } = applyGift(empty(), LISTINGS, 264, 'Demo donor', kopi.id);
    expect(plan.preferredCovered).toBe(true);
    expect(plan.selected[0].listing.id).toBe(kopi.id);
    expect(state.waivers.some((w) => w.listingId === kopi.id && w.status === 'issued')).toBe(true);
  });

  it('holds a smaller gift toward the chosen animal until the fee is reached', () => {
    const kopi = LISTINGS.find((l) => l.name.startsWith('Kopi'))!;
    const first = applyGift(empty(), LISTINGS, 150, 'Demo donor', kopi.id);
    expect(first.plan.selected).toEqual([]);
    expect(first.plan.earmarkedMYR).toBe(142);
    expect(first.plan.earmarkNeededMYR).toBe(108);
    expect(first.state.earmarks).toEqual([{ listingId: kopi.id, amountMYR: 142 }]);
    const second = applyGift(first.state, LISTINGS, 150, 'Demo donor', kopi.id);
    expect(second.plan.earmarkIssued?.listing.id).toBe(kopi.id);
    expect(second.plan.earmarkIssued?.waiverMYR).toBe(250);
    expect(second.state.earmarks).toEqual([]);
    expect(second.state.waivers.some(
      (w) => w.listingId === kopi.id && w.status === 'issued')).toBe(true);
  });
});

describe('preview equals confirmation', () => {
  it('produces identical plans and reconciling totals', () => {
    const start = createInitialFund(LISTINGS);
    for (const budget of [20, 50, 150, 450, 1000, 5000]) {
      const preview = previewGift(start, LISTINGS, budget);
      const { plan } = applyGift(start, LISTINGS, budget, 'You (sandbox donor)');
      expect(plan.selected.map((s) => [s.listing.id, s.waiverMYR]))
        .toEqual(preview.selected.map((s) => [s.listing.id, s.waiverMYR]));
      expect(plan.poolIssued.map((s) => s.listing.id))
        .toEqual(preview.poolIssued.map((s) => s.listing.id));
      expect(plan.selectedTotalMYR + plan.pooledMYR + plan.earmarkedMYR + plan.reserveMYR)
        .toBe(budget);
    }
  });

  it('never previews an animal that already has cover', () => {
    const start = createInitialFund(LISTINGS);
    const covered = new Set(start.waivers
      .filter((w) => w.status === 'issued').map((w) => w.listingId));
    const preview = previewGift(start, LISTINGS, 450);
    for (const s of preview.selected) expect(covered.has(s.listing.id)).toBe(false);
  });
});

describe('receipt next animal honesty', () => {
  it('does not claim the next animal is covered when no waiver was issued', () => {
    const { state } = applyGift(empty(), LISTINGS, 150, 'Demo donor');
    const waiver = state.waivers.find((w) => w.status === 'issued')!;
    const done = completeAdoption(state, LISTINGS, waiver.id);
    expect(done.receipt?.nextListingId).toBeDefined();
    expect(done.receipt?.nextWaiverId).toBeUndefined();
    expect(done.state.waivers.some(
      (w) => w.listingId === done.receipt?.nextListingId && w.status === 'issued',
    )).toBe(false);
  });

  it('issues a real waiver for the next animal when the pool can pay', () => {
    let { state } = applyGift(empty(), LISTINGS, 150, 'Demo donor');
    // Top the pool up past a full fee without issuing yet is impossible
    // through gifts alone, so seed the pool directly for this case.
    state = { ...state, poolMYR: 140 };
    const waiver = state.waivers.find((w) => w.status === 'issued')!;
    const done = completeAdoption(state, LISTINGS, waiver.id);
    expect(done.receipt?.nextWaiverId).toBeDefined();
    const nextWaiver = done.state.waivers.find((w) => w.id === done.receipt?.nextWaiverId);
    expect(nextWaiver?.status).toBe('issued');
    expect(nextWaiver?.listingId).toBe(done.receipt?.nextListingId);
  });
});
