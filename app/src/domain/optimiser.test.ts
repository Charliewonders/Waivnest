import { describe, expect, it } from 'vitest';
import { allocatePortfolio } from './optimiser';
import type { ScoredListing } from './types';

let seq = 0;
function listing(patch: Partial<ScoredListing>): ScoredListing {
  seq += 1;
  return {
    id: `l-${seq}`, name: `Demo ${seq}`, species: 'Cat', ageMonths: 24, gender: 'Female',
    feeMYR: 150, health: 'Healthy', vaccinated: true, dewormed: true, sterilised: true,
    photoCount: 4, descriptionLength: 300, rescuerId: `r-${seq}`, rescuerName: 'Demo',
    location: 'Demo', image: '/images/animal-01.webp', alt: 'demo', waitDaysDemo: 10,
    pLongStay: 0.5, ...patch,
  };
}

describe('allocatePortfolio', () => {
  it('respects the budget exactly and reports unspent', () => {
    const items = [listing({ feeMYR: 200 }), listing({ feeMYR: 200 }), listing({ feeMYR: 100 })];
    const result = allocatePortfolio(items, 450);
    expect(result.totalMYR).toBeLessThanOrEqual(450);
    expect(result.totalMYR + result.unspentMYR).toBe(450);
  });

  it('caps a waiver at RM350 and labels the cover partial by amount', () => {
    const pricey = listing({ feeMYR: 500, pLongStay: 0.9 });
    const result = allocatePortfolio([pricey], 1000);
    expect(result.selected[0]?.waiverMYR).toBe(350);
    expect(result.selected[0]?.waiverMYR).toBeLessThan(pricey.feeMYR);
  });

  it('skips zero-fee listings with a reason', () => {
    const free = listing({ feeMYR: 0, pLongStay: 0.99 });
    const result = allocatePortfolio([free, listing({})], 500);
    expect(result.selected.map((s) => s.listing.id)).not.toContain(free.id);
    expect(result.skipped).toContainEqual({ id: free.id, reason: 'No adoption fee to cover' });
  });

  it('prefers higher long-stay risk per ringgit', () => {
    const risky = listing({ feeMYR: 100, pLongStay: 0.8 });
    const safe = listing({ feeMYR: 100, pLongStay: 0.2 });
    const result = allocatePortfolio([safe, risky], 100);
    expect(result.selected.map((s) => s.listing.id)).toEqual([risky.id]);
  });

  it('allows at most 3 waivers per rescuer', () => {
    const items = Array.from({ length: 5 }, (_, i) =>
      listing({ rescuerId: 'same', feeMYR: 100, pLongStay: 0.9 - i * 0.05 }));
    const result = allocatePortfolio(items, 10_000);
    expect(result.selected).toHaveLength(3);
    expect(result.skipped.some((s) => s.reason.includes('3 active'))).toBe(true);
  });

  it('caps one rescuer at 20% of a large portfolio', () => {
    const items = Array.from({ length: 4 }, (_, i) =>
      listing({ rescuerId: 'same', feeMYR: 300, pLongStay: 0.9 - i * 0.05 }));
    const result = allocatePortfolio(items, 2000); // 20% = RM400
    expect(result.selected).toHaveLength(1);
    expect(result.skipped.some((s) => s.reason.includes('20%'))).toBe(true);
  });

  it('still allows one waiver on a small gift where 20% is below one fee', () => {
    const only = listing({ feeMYR: 150, pLongStay: 0.8 });
    const result = allocatePortfolio([only], 150); // 20% = RM30
    expect(result.selected).toHaveLength(1);
    expect(result.totalMYR).toBe(150);
  });

  it('is deterministic under ties', () => {
    const a = listing({ id: 'a', feeMYR: 100, pLongStay: 0.5 });
    const b = listing({ id: 'b', feeMYR: 100, pLongStay: 0.5 });
    const first = allocatePortfolio([b, a], 100);
    const second = allocatePortfolio([a, b], 100);
    expect(first.selected[0]?.listing.id).toBe('a');
    expect(second.selected[0]?.listing.id).toBe('a');
  });
});
