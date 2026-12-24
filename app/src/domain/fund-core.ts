import { EXPIRY_DAYS, FEE_CAP_MYR, MAX_ACTIVE_PER_RESCUER } from './config';
import { predictLongStay } from './model';
import type { FundState, LedgerEntry, Listing, ScoredListing, Waiver } from './types';

/**
 * Pure fund lifecycle: new state out, inputs never mutated. Ledger
 * entries are only appended within a run. The demo can be reset to its
 * seeded history, and the copy says so. Invariant: balanceMYR equals
 * total gifts minus released payouts. A payout is deducted only when
 * the 14 day hold has passed and the money is released.
 */
export const clone = (s: FundState): FundState => ({
  day: s.day, balanceMYR: s.balanceMYR, poolMYR: s.poolMYR,
  earmarks: s.earmarks.map((e) => ({ ...e })),
  waivers: s.waivers.map((w) => ({ ...w })),
  ledger: s.ledger.map((e) => ({ ...e })),
  receipts: s.receipts.map((r) => ({ ...r })),
});
export const scored = (listings: Listing[]): ScoredListing[] =>
  listings.map((l) => ({ ...l, pLongStay: predictLongStay(l).pLongStay }));
export const byRisk = (a: ScoredListing, b: ScoredListing): number =>
  b.pLongStay - a.pLongStay || a.id.localeCompare(b.id);
export const waiverFor = (l: Listing): number => Math.min(Math.floor(l.feeMYR), FEE_CAP_MYR);

/** Eligible for a new waiver: a fee to cover, not already covered, not
 *  already adopted through the fund, rescuer below the active cap. */
export function uncovered(state: FundState, listings: Listing[], excludeId?: string): ScoredListing[] {
  const issued = state.waivers.filter((w) => w.status === 'issued');
  const covered = new Set(issued.map((w) => w.listingId));
  const adopted = new Set(state.waivers.filter((w) => w.status === 'redeemed').map((w) => w.listingId));
  const rescuerOf = new Map(listings.map((l) => [l.id, l.rescuerId]));
  const active = new Map<string, number>();
  for (const w of issued) {
    const r = rescuerOf.get(w.listingId);
    if (r) active.set(r, (active.get(r) ?? 0) + 1);
  }
  return scored(listings)
    .filter((l) => l.feeMYR > 0 && l.id !== excludeId && !covered.has(l.id) &&
      !adopted.has(l.id) && (active.get(l.rescuerId) ?? 0) < MAX_ACTIVE_PER_RESCUER)
    .sort(byRisk);
}
export function nextId(prefix: string, existing: { id: string }[]): string {
  let n = existing.length + 1;
  while (existing.some((e) => e.id === `${prefix}-${n}`)) n += 1;
  return `${prefix}-${n}`;
}
export function append(state: FundState, entry: Omit<LedgerEntry, 'id'>): void {
  state.ledger.push({ ...entry, id: nextId('ledger', state.ledger) });
}
export function issue(state: FundState, listing: ScoredListing, amountMYR: number,
  donorLabel: string, cycle: number, issuedDay: number, note: string): Waiver {
  const waiver: Waiver = {
    id: nextId('waiver', state.waivers), listingId: listing.id, amountMYR,
    status: 'issued', issuedDay, expiryDay: issuedDay + EXPIRY_DAYS, donorLabel, cycle,
  };
  state.waivers.push(waiver);
  append(state, { day: issuedDay, kind: 'issued', listingId: listing.id,
    waiverId: waiver.id, amountMYR, note });
  return waiver;
}
/** Issue waivers from pooled money while the pool can pay a full fee. */
export function issueFromPool(state: FundState, listings: Listing[], day: number) {
  const issued: { listing: ScoredListing; waiverMYR: number; waiverId: string }[] = [];
  for (;;) {
    const target = uncovered(state, listings).find((l) => waiverFor(l) <= state.poolMYR);
    if (!target) break;
    const amount = waiverFor(target);
    state.poolMYR -= amount;
    const w = issue(state, target, amount, 'Pooled donors (sandbox)', 1, day,
      'Waiver issued from the donor pool. The pool had reached a full fee.');
    issued.push({ listing: target, waiverMYR: amount, waiverId: w.id });
  }
  return issued;
}

