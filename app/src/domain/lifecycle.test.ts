import { describe, expect, it } from 'vitest';
import { LISTINGS } from '../data/listings';
import { EXPIRY_DAYS } from './config';
import { advanceDays, applyGift, completeAdoption, createInitialFund } from './lifecycle';
import type { FundState } from './types';

const ledgerTotal = (state: FundState, kind: string): number =>
  state.ledger.filter((e) => e.kind === kind).reduce((sum, e) => sum + e.amountMYR, 0);

/** Balance conservation: money in minus money paid out, always. */
const expectConserved = (state: FundState): void => {
  expect(state.balanceMYR).toBe(ledgerTotal(state, 'gift') - ledgerTotal(state, 'payout'));
};

describe('createInitialFund', () => {
  it('seeds day 45 with issued, redeemed, expired and rolled examples', () => {
    const state = createInitialFund(LISTINGS);
    expect(state.day).toBe(45);
    expect(state.ledger.every((e) => e.day >= 0)).toBe(true);
    const statuses = new Set(state.waivers.map((w) => w.status));
    expect(statuses).toEqual(new Set(['issued', 'redeemed', 'expired', 'rolled']));
    expect(state.receipts).toHaveLength(1);
    expectConserved(state);
  });
});

describe('applyGift', () => {
  it('issues against 95% and holds the 5% reserve in the balance', () => {
    const start = createInitialFund([]);
    const { state, selectedIds, unspentMYR } = applyGift(start, LISTINGS, 450, 'Demo donor');
    const issued = state.waivers.filter((w) => w.status === 'issued');
    const issuedTotal = issued.reduce((sum, w) => sum + w.amountMYR, 0);
    expect(selectedIds.length).toBeGreaterThan(0);
    expect(issuedTotal).toBeLessThanOrEqual(Math.floor(450 * 0.95));
    expect(unspentMYR).toBe(450 - issuedTotal);
    expect(unspentMYR).toBeGreaterThanOrEqual(22); // reserve held back
    expect(state.balanceMYR).toBe(450);
    expect(issued.every((w) => w.cycle === 1 && w.expiryDay === EXPIRY_DAYS)).toBe(true);
    expectConserved(state);
  });

  it('refuses a gift below the RM20 minimum, unchanged', () => {
    const start = createInitialFund(LISTINGS);
    const { state, selectedIds } = applyGift(start, LISTINGS, 10, 'Demo donor');
    expect(selectedIds).toEqual([]);
    expect(state.balanceMYR).toBe(start.balanceMYR);
    expect(state.ledger).toHaveLength(start.ledger.length);
  });

  it('never issues a waiver for the zero-fee listing', () => {
    const { state } = applyGift(createInitialFund([]), LISTINGS, 5000, 'Demo donor');
    const zeroFee = LISTINGS.find((l) => l.feeMYR === 0);
    expect(state.waivers.some((w) => w.listingId === zeroFee?.id)).toBe(false);
  });
});

describe('completeAdoption', () => {
  it('redeems an issued waiver and issues a receipt with the hold note', () => {
    const { state } = applyGift(createInitialFund([]), LISTINGS, 450, 'Demo donor');
    const waiver = state.waivers.find((w) => w.status === 'issued');
    expect(waiver).toBeDefined();
    const done = completeAdoption(state, LISTINGS, waiver?.id ?? '');
    expect(done.receipt?.listingId).toBe(waiver?.listingId);
    expect(done.receipt?.amountMYR).toBe(waiver?.amountMYR);
    expect(done.receipt?.note).toContain('14 days');
    expect(done.receipt?.note).toContain('Sandbox');
    expect(done.receipt?.nextListingId).toBeDefined();
    // Payout is held, not paid: balance does not move on adoption day.
    expect(done.state.balanceMYR).toBe(state.balanceMYR);
    expect(done.receipt?.payoutDueDay).toBe(state.day + 14);
    expect(done.state.ledger.some((e) => e.kind === 'payout-held')).toBe(true);
    expect(done.state.ledger.some((e) => e.kind === 'payout')).toBe(false);
    const released = advanceDays(done.state, LISTINGS, 14);
    expect(released.balanceMYR).toBe(state.balanceMYR - (waiver?.amountMYR ?? 0));
    expect(released.ledger.some((e) => e.kind === 'payout')).toBe(true);
    expectConserved(released);
    expectConserved(done.state);
    // A redeemed waiver cannot be redeemed twice.
    expect(completeAdoption(done.state, LISTINGS, waiver?.id ?? '').receipt).toBeNull();
  });

  it('refuses unknown waiver ids', () => {
    const state = createInitialFund(LISTINGS);
    expect(completeAdoption(state, LISTINGS, 'waiver-nope').receipt).toBeNull();
  });
});

describe('advanceDays', () => {
  it('expires unused waivers and rolls them to the next animal, cycle + 1', () => {
    const { state } = applyGift(createInitialFund([]), LISTINGS, 1000, 'Demo donor');
    const advanced = advanceDays(state, LISTINGS, EXPIRY_DAYS + 1);
    expect(advanced.day).toBe(EXPIRY_DAYS + 1);
    expect(advanced.waivers.some((w) => w.status === 'rolled')).toBe(true);
    expect(advanced.waivers.some((w) => w.status === 'issued' && w.cycle === 2)).toBe(true);
    expect(advanced.ledger.some((e) => e.kind === 'expired')).toBe(true);
    expect(advanced.ledger.some((e) => e.kind === 'rolled')).toBe(true);
    expect(advanced.ledger.length).toBeGreaterThan(state.ledger.length); // append-only
    expect(advanced.balanceMYR).toBe(state.balanceMYR);
    expectConserved(advanced);
  });

  it('closes the tranche after 3 cycles / 90 days and returns funds to balance', () => {
    const { state } = applyGift(createInitialFund([]), LISTINGS, 1000, 'Demo donor');
    const advanced = advanceDays(state, LISTINGS, 200);
    expect(advanced.waivers.every((w) => w.cycle <= 3)).toBe(true);
    expect(advanced.waivers.some((w) => w.status === 'issued')).toBe(false);
    expect(
      advanced.ledger.some((e) => e.note.startsWith('Tranche closed')),
    ).toBe(true);
    expect(advanced.balanceMYR).toBe(1000);
    expectConserved(advanced);
  });

  it('is pure: inputs are never mutated', () => {
    const { state } = applyGift(createInitialFund([]), LISTINGS, 450, 'Demo donor');
    const snapshot = JSON.stringify(state);
    advanceDays(state, LISTINGS, 60);
    completeAdoption(state, LISTINGS, state.waivers[0]?.id ?? '');
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});
