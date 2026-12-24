import { ISSUANCE_RATE, MIN_GIFT_MYR } from './config';
import { allocatePortfolio } from './optimiser';
import { append, clone, issue, issueFromPool, uncovered, waiverFor } from './fund-core';
import type { FundState, Listing, ScoredListing } from './types';

export interface GiftPlan {
  giftMYR: number; issuableMYR: number; reserveMYR: number;
  selected: { listing: ScoredListing; waiverMYR: number }[];
  selectedTotalMYR: number; pooledMYR: number; earmarkedMYR: number;
  earmarkTotalMYR: number; earmarkNeededMYR: number;
  earmarkIssued?: { listing: ScoredListing; waiverMYR: number };
  poolIssued: { listing: ScoredListing; waiverMYR: number; waiverId: string }[];
  poolBeforeMYR: number; poolAfterMYR: number; poolSharePct?: number;
  preferredId?: string; preferredCovered: boolean; preferredNote?: string;
  skipped: { id: string; reason: string }[]; refused?: string;
}

/** One code path for preview and confirmation, so they cannot differ.
 *  Totals reconcile: selected + pooled + earmarked + reserve = gift. */
function runGift(state: FundState, listings: Listing[], budgetMYR: number,
  donorLabel: string, preferredId?: string): { state: FundState; plan: GiftPlan } {
  const gift = Number.isFinite(budgetMYR) ? Math.floor(budgetMYR) : 0;
  const next = clone(state);
  const plan: GiftPlan = { giftMYR: gift, issuableMYR: 0, reserveMYR: 0, selected: [],
    selectedTotalMYR: 0, pooledMYR: 0, earmarkedMYR: 0, earmarkTotalMYR: 0,
    earmarkNeededMYR: 0, poolIssued: [], poolBeforeMYR: next.poolMYR,
    poolAfterMYR: next.poolMYR, preferredId, preferredCovered: false, skipped: [] };
  if (gift < MIN_GIFT_MYR) {
    plan.refused = `Minimum gift is RM ${MIN_GIFT_MYR}.`;
    return { state: next, plan };
  }
  plan.issuableMYR = Math.floor(gift * ISSUANCE_RATE);
  plan.reserveMYR = gift - plan.issuableMYR;
  next.balanceMYR += gift;
  append(next, { day: next.day, kind: 'gift', amountMYR: gift,
    note: `Gift from ${donorLabel}. Waivers issued against 95%, 5% held as reserve.` });
  const eligible = uncovered(next, listings);
  const preferred = preferredId ? eligible.find((l) => l.id === preferredId) : undefined;
  if (preferredId && !preferred) {
    plan.preferredNote = 'That animal is already covered, adopted, or has no fee to cover, so this gift follows the ranking instead.';
  }
  if (preferred && waiverFor(preferred) > plan.issuableMYR) {
    plan.earmarkedMYR = plan.issuableMYR;
    const held = next.earmarks.find((e) => e.listingId === preferred.id);
    if (held) held.amountMYR += plan.earmarkedMYR;
    else next.earmarks.push({ listingId: preferred.id, amountMYR: plan.earmarkedMYR });
    plan.earmarkTotalMYR = next.earmarks.find((e) => e.listingId === preferred.id)?.amountMYR ?? 0;
    append(next, { day: next.day, kind: 'pool', listingId: preferred.id,
      amountMYR: plan.earmarkedMYR,
      note: `Held toward the fee for ${preferred.name}. A waiver issues when the held amount reaches RM ${waiverFor(preferred)}.` });
    if (plan.earmarkTotalMYR >= waiverFor(preferred)) {
      const amount = waiverFor(preferred);
      next.earmarks = next.earmarks.filter((e) => e.listingId !== preferred.id);
      next.poolMYR += plan.earmarkTotalMYR - amount;
      issue(next, preferred, amount, donorLabel, 1, next.day,
        'Waiver issued from money held toward this animal.');
      plan.earmarkIssued = { listing: preferred, waiverMYR: amount };
      plan.preferredCovered = true;
      plan.poolIssued = issueFromPool(next, listings, next.day);
    } else {
      plan.earmarkNeededMYR = waiverFor(preferred) - plan.earmarkTotalMYR;
    }
  } else {
    let remaining = plan.issuableMYR;
    if (preferred) {
      plan.selected.push({ listing: preferred, waiverMYR: waiverFor(preferred) });
      plan.preferredCovered = true;
      remaining -= waiverFor(preferred);
    }
    const rest = allocatePortfolio(eligible.filter((l) => l.id !== preferred?.id), remaining);
    plan.selected.push(...rest.selected);
    plan.skipped = rest.skipped;
    plan.pooledMYR = remaining - rest.totalMYR;
    for (const { listing, waiverMYR } of plan.selected) {
      issue(next, listing, waiverMYR, donorLabel, 1, next.day,
        waiverMYR < listing.feeMYR ? 'Partial waiver issued. The fee is above the cap.' : 'Waiver issued.');
    }
    if (plan.pooledMYR > 0) {
      plan.poolBeforeMYR = next.poolMYR;
      next.poolMYR += plan.pooledMYR;
      append(next, { day: next.day, kind: 'pool', amountMYR: plan.pooledMYR,
        note: 'Pooled for the next animal. The pool issues a waiver when it reaches a full fee.' });
      plan.poolIssued = issueFromPool(next, listings, next.day);
      if (plan.poolIssued.length > 0) {
        plan.poolSharePct = Math.round((plan.pooledMYR / (plan.poolBeforeMYR + plan.pooledMYR)) * 100);
      }
    }
  }
  plan.selectedTotalMYR = plan.selected.reduce((sum, s) => sum + s.waiverMYR, 0);
  plan.poolAfterMYR = next.poolMYR;
  return { state: next, plan };
}
export function previewGift(state: FundState, listings: Listing[], budgetMYR: number,
  preferredId?: string): GiftPlan {
  return runGift(state, listings, budgetMYR, 'You (sandbox donor)', preferredId).plan;
}
export function applyGift(state: FundState, listings: Listing[], budgetMYR: number,
  donorLabel: string, preferredId?: string) {
  const { state: next, plan } = runGift(state, listings, budgetMYR, donorLabel, preferredId);
  const selectedIds = [...plan.selected.map((s) => s.listing.id),
    ...(plan.earmarkIssued ? [plan.earmarkIssued.listing.id] : []),
    ...plan.poolIssued.map((s) => s.listing.id)];
  return { state: next, plan, selectedIds,
    unspentMYR: plan.pooledMYR + plan.earmarkedMYR + plan.reserveMYR };
}

