import {
  FEE_CAP_MYR,
  MAX_ACTIVE_PER_RESCUER,
  MAX_PORTFOLIO_SHARE_PER_RESCUER,
} from './config';
import type { ScoredListing } from './types';

export interface Allocation {
  selected: { listing: ScoredListing; waiverMYR: number }[];
  totalMYR: number;
  unspentMYR: number;
  skipped: { id: string; reason: string }[];
}

/**
 * Greedy portfolio allocation: maximise expected long-stay coverage per
 * ringgit by ranking on pLongStay / waiverMYR, subject to:
 *  - waiver per listing capped at FEE_CAP_MYR (partial cover above it),
 *  - at most MAX_ACTIVE_PER_RESCUER (3) waivers per rescuer,
 *  - at most MAX_PORTFOLIO_SHARE_PER_RESCUER (20%) of the budget to one
 *    rescuer, applied to CSR-scale portfolios (budget >= RM1,000). Below
 *    that, 20% is smaller than one typical fee and would block a RM150
 *    gift from covering anything; the max-3-per-rescuer cap still binds.
 *  - zero-fee listings skipped (nothing to underwrite),
 *  - total never exceeds the budget.
 * A listing too expensive for the remaining budget is skipped and the
 * scan continues, so cheaper listings can still fill the gift.
 * Ties break deterministically: ratio, then pLongStay, then lower fee,
 * then listing id. Same input always gives the same portfolio.
 */
export function allocatePortfolio(listings: ScoredListing[], budgetMYR: number): Allocation {
  const budget = Number.isFinite(budgetMYR) ? Math.max(0, Math.floor(budgetMYR)) : 0;
  const shareCapMYR = MAX_PORTFOLIO_SHARE_PER_RESCUER * budget;
  const skipped: { id: string; reason: string }[] = [];
  const candidates: { listing: ScoredListing; waiverMYR: number; ratio: number }[] = [];

  for (const listing of listings) {
    if (listing.feeMYR <= 0) {
      skipped.push({ id: listing.id, reason: 'No adoption fee to cover' });
    } else {
      const waiverMYR = Math.min(Math.floor(listing.feeMYR), FEE_CAP_MYR);
      candidates.push({ listing, waiverMYR, ratio: listing.pLongStay / waiverMYR });
    }
  }

  candidates.sort(
    (a, b) =>
      b.ratio - a.ratio ||
      b.listing.pLongStay - a.listing.pLongStay ||
      a.waiverMYR - b.waiverMYR ||
      a.listing.id.localeCompare(b.listing.id),
  );

  const selected: Allocation['selected'] = [];
  const countByRescuer = new Map<string, number>();
  const totalByRescuer = new Map<string, number>();
  let totalMYR = 0;

  for (const { listing, waiverMYR } of candidates) {
    const count = countByRescuer.get(listing.rescuerId) ?? 0;
    const rescuerTotal = totalByRescuer.get(listing.rescuerId) ?? 0;
    const withinShare = budget < 1000 || rescuerTotal + waiverMYR <= shareCapMYR || count === 0;
    if (count >= MAX_ACTIVE_PER_RESCUER) {
      skipped.push({ id: listing.id, reason: 'Rescuer already has 3 active waivers' });
    } else if (!withinShare) {
      skipped.push({ id: listing.id, reason: 'Rescuer would exceed 20% of this portfolio' });
    } else if (totalMYR + waiverMYR > budget) {
      skipped.push({ id: listing.id, reason: 'Waiver does not fit the remaining budget' });
    } else {
      selected.push({ listing, waiverMYR });
      countByRescuer.set(listing.rescuerId, count + 1);
      totalByRescuer.set(listing.rescuerId, rescuerTotal + waiverMYR);
      totalMYR += waiverMYR;
    }
  }

  skipped.sort((a, b) => a.id.localeCompare(b.id));
  return { selected, totalMYR, unspentMYR: budget - totalMYR, skipped };
}
