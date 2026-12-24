import { EXPIRY_DAYS, MAX_ROLLOVER_CYCLES, MAX_TRANCHE_DAYS,
  PAYOUT_HOLD_DAYS, SANDBOX_LABEL } from './config';
import { append, byRisk, clone, issue, issueFromPool, nextId, scored,
  uncovered, waiverFor } from './fund-core';
import type { FundState, Listing, Receipt, Waiver } from './types';

export { applyGift, previewGift } from './gift';
export type { GiftPlan } from './gift';

/** Seeded demo history ending at day 45, failures included: one
 *  redeemed and paid after its hold, one expired, one rolled, and
 *  waivers still issued. All seed entries are labelled demo. */
export function createInitialFund(listings: Listing[]): FundState {
  const state: FundState = { day: 45, balanceMYR: 0, poolMYR: 0, earmarks: [],
    waivers: [], ledger: [], receipts: [] };
  const pool = scored(listings).filter((l) => l.feeMYR > 0).sort(byRisk);
  if (pool.length === 0) return { ...state, day: 0 };
  state.balanceMYR = 1000;
  append(state, { day: 0, kind: 'gift', amountMYR: 1000,
    note: 'Seed gift (demo). 5% held as reserve.' });
  const [first, second, third, fourth, fifth] = pool;
  if (first) {
    const w = issue(state, first, waiverFor(first), 'Seed donor (demo)', 1, 0, 'Seed waiver issued (demo).');
    w.status = 'redeemed'; w.payoutDueDay = 39; w.payoutReleased = true;
    append(state, { day: 25, kind: 'redeemed', listingId: first.id, waiverId: w.id,
      amountMYR: w.amountMYR, note: 'Adoption completed (demo).' });
    append(state, { day: 25, kind: 'payout-held', listingId: first.id, waiverId: w.id,
      amountMYR: w.amountMYR, note: `Payout held until day 39, ${PAYOUT_HOLD_DAYS} days after adoption (demo).` });
    append(state, { day: 39, kind: 'payout', listingId: first.id, waiverId: w.id,
      amountMYR: w.amountMYR, note: `Payout released to the rescuer after the hold (demo). ${SANDBOX_LABEL}.` });
    state.balanceMYR -= w.amountMYR;
    state.receipts.push({ id: 'receipt-1', listingId: first.id, amountMYR: w.amountMYR,
      day: 25, donorLabel: 'Seed donor (demo)', nextListingId: second?.id, payoutDueDay: 39,
      note: `Payout held ${PAYOUT_HOLD_DAYS} days after adoption. ${SANDBOX_LABEL}.` });
  }
  if (second) {
    const w = issue(state, second, waiverFor(second), 'Seed donor (demo)', 1, 5, 'Seed waiver issued (demo).');
    w.status = 'expired';
    append(state, { day: 35, kind: 'expired', listingId: second.id, waiverId: w.id,
      amountMYR: w.amountMYR, note: 'Expired unused. Amount returned to the fund balance (demo seed).' });
  }
  if (third && fourth) {
    const w = issue(state, third, waiverFor(third), 'Seed donor (demo)', 1, 10, 'Seed waiver issued (demo).');
    w.status = 'rolled'; w.rolledToListingId = fourth.id;
    append(state, { day: 40, kind: 'expired', listingId: third.id, waiverId: w.id,
      amountMYR: w.amountMYR, note: 'Waiver expired unused (demo).' });
    const amount = Math.min(w.amountMYR, waiverFor(fourth));
    const rolled = issue(state, fourth, amount, 'Seed donor (demo)', 2, 40,
      'Rollover waiver issued (demo).');
    append(state, { day: 40, kind: 'rolled', listingId: fourth.id, waiverId: rolled.id,
      amountMYR: amount, note: 'Rolled to the next animal in the book (demo).' });
  }
  if (fifth) issue(state, fifth, waiverFor(fifth), 'Seed donor (demo)', 1, 42, 'Seed waiver issued (demo).');
  return state;
}

/** Redeem an issued waiver. The payout is held, not paid, for 14 days.
 *  A waiver for the next animal is claimed only if one was issued. */
export function completeAdoption(state: FundState, listings: Listing[], waiverId: string):
  { state: FundState; receipt: Receipt | null } {
  const target = state.waivers.find((w) => w.id === waiverId);
  if (!target || target.status !== 'issued') return { state: clone(state), receipt: null };
  const next = clone(state);
  const waiver = next.waivers.find((w) => w.id === waiverId) as Waiver;
  waiver.status = 'redeemed';
  waiver.payoutDueDay = next.day + PAYOUT_HOLD_DAYS;
  waiver.payoutReleased = false;
  append(next, { day: next.day, kind: 'redeemed', listingId: waiver.listingId,
    waiverId: waiver.id, amountMYR: waiver.amountMYR,
    note: 'Adoption completed. The fee is covered by the fund.' });
  append(next, { day: next.day, kind: 'payout-held', listingId: waiver.listingId,
    waiverId: waiver.id, amountMYR: waiver.amountMYR,
    note: `Payout held until day ${waiver.payoutDueDay}. It is released to the rescuer only after the ${PAYOUT_HOLD_DAYS} day hold. ${SANDBOX_LABEL}.` });
  const poolIssued = issueFromPool(next, listings, next.day);
  const receipt: Receipt = {
    id: nextId('receipt', next.receipts), listingId: waiver.listingId,
    amountMYR: waiver.amountMYR, day: next.day, donorLabel: waiver.donorLabel,
    nextListingId: poolIssued[0]?.listing.id ?? uncovered(next, listings)[0]?.id,
    nextWaiverId: poolIssued[0]?.waiverId, payoutDueDay: waiver.payoutDueDay,
    note: `Payout held ${PAYOUT_HOLD_DAYS} days after adoption before release to the rescuer. ${SANDBOX_LABEL}.`,
  };
  next.receipts.push(receipt);
  return { state: next, receipt };
}

/** Advance the clock. Held payouts release on their due day. Expired
 *  waivers roll to the next animal until the tranche closes at 3 cycles
 *  or 90 days. Events are processed in day order, so jumps cascade. */
export function advanceDays(state: FundState, listings: Listing[], days: number): FundState {
  const next = clone(state);
  next.day += Number.isFinite(days) ? Math.max(0, Math.floor(days)) : 0;
  for (;;) {
    const due = next.waivers.filter((w) => w.status === 'redeemed' && !w.payoutReleased &&
      (w.payoutDueDay ?? Infinity) <= next.day)
      .sort((a, b) => (a.payoutDueDay ?? 0) - (b.payoutDueDay ?? 0))[0];
    const expiring = next.waivers.filter((w) => w.status === 'issued' && w.expiryDay <= next.day)
      .sort((a, b) => a.expiryDay - b.expiryDay || a.id.localeCompare(b.id))[0];
    if (!due && !expiring) break;
    if (due && (!expiring || (due.payoutDueDay ?? 0) <= expiring.expiryDay)) {
      due.payoutReleased = true;
      next.balanceMYR -= due.amountMYR;
      append(next, { day: due.payoutDueDay ?? next.day, kind: 'payout',
        listingId: due.listingId, waiverId: due.id, amountMYR: due.amountMYR,
        note: `Payout released to the rescuer after the ${PAYOUT_HOLD_DAYS} day hold. ${SANDBOX_LABEL}.` });
      continue;
    }
    if (!expiring) break;
    const trancheAge = expiring.expiryDay - (expiring.issuedDay - (expiring.cycle - 1) * EXPIRY_DAYS);
    const trancheClosed = expiring.cycle >= MAX_ROLLOVER_CYCLES || trancheAge >= MAX_TRANCHE_DAYS;
    const target = trancheClosed ? undefined : uncovered(next, listings, expiring.listingId)[0];
    append(next, { day: expiring.expiryDay, kind: 'expired', listingId: expiring.listingId,
      waiverId: expiring.id, amountMYR: expiring.amountMYR,
      note: trancheClosed
        ? 'Tranche closed after 3 cycles or 90 days. The donor checkout choice is a planned term and is not simulated in this sandbox. The money stays in the fund balance.'
        : 'Waiver expired unused.' });
    if (target) {
      expiring.status = 'rolled';
      expiring.rolledToListingId = target.id;
      const amount = Math.min(expiring.amountMYR, waiverFor(target));
      const rolled = issue(next, target, amount, expiring.donorLabel, expiring.cycle + 1,
        expiring.expiryDay, 'Rollover waiver issued.');
      append(next, { day: expiring.expiryDay, kind: 'rolled', listingId: target.id,
        waiverId: rolled.id, amountMYR: amount,
        note: `Rolled to the next animal in the book, cycle ${expiring.cycle + 1} of ${MAX_ROLLOVER_CYCLES}.` });
      if (expiring.amountMYR > amount) next.poolMYR += expiring.amountMYR - amount;
      issueFromPool(next, listings, expiring.expiryDay);
    } else {
      expiring.status = 'expired';
      if (!trancheClosed) {
        next.poolMYR += expiring.amountMYR;
        append(next, { day: expiring.expiryDay, kind: 'pool', listingId: expiring.listingId,
          waiverId: expiring.id, amountMYR: expiring.amountMYR,
          note: 'No eligible animal to roll to. The amount joined the donor pool.' });
      }
    }
  }
  return next;
}
