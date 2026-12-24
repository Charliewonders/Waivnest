import { describe, expect, it } from 'vitest';
import { MODEL_VERSION, predictLongStay } from './model';
import type { ListingInput } from './types';

const base: ListingInput = {
  species: 'Dog', ageMonths: 24, gender: 'Female', feeMYR: 150, health: 'Healthy',
  vaccinated: true, dewormed: true, sterilised: true, photoCount: 4, descriptionLength: 300,
};
const p = (patch: Partial<ListingInput>): number => predictLongStay({ ...base, ...patch }).pLongStay;

describe('predictLongStay (demo model)', () => {
  it('is labelled demo with a version and plain-word reasons', () => {
    const result = predictLongStay(base);
    expect(result.demo).toBe(true);
    expect(result.modelVersion).toBe(MODEL_VERSION);
    expect(result.reasons.length).toBeGreaterThan(0);
    expect(result.reasons.length).toBeLessThanOrEqual(3);
  });

  it('keeps probabilities inside (0, 1) even at extremes', () => {
    const easiest = p({ ageMonths: 2, feeMYR: 0, photoCount: 12, descriptionLength: 2000 });
    const hardest = p({
      species: 'Cat', ageMonths: 240, feeMYR: 5000, health: 'Serious',
      vaccinated: false, dewormed: false, sterilised: false, photoCount: 0, descriptionLength: 0,
    });
    expect(easiest).toBeGreaterThan(0);
    expect(hardest).toBeLessThan(1);
    expect(hardest).toBeGreaterThan(easiest);
  });

  it('rises with fee, age and health severity', () => {
    expect(p({ feeMYR: 350 })).toBeGreaterThan(p({ feeMYR: 50 }));
    expect(p({ feeMYR: 50 })).toBeGreaterThan(p({ feeMYR: 0 }));
    expect(p({ ageMonths: 120 })).toBeGreaterThan(p({ ageMonths: 12 }));
    expect(p({ health: 'Serious' })).toBeGreaterThan(p({ health: 'Minor' }));
    expect(p({ health: 'Minor' })).toBeGreaterThan(p({ health: 'Healthy' }));
  });

  it('falls with more photos, longer description and completed care', () => {
    expect(p({ photoCount: 8 })).toBeLessThan(p({ photoCount: 0 }));
    expect(p({ descriptionLength: 500 })).toBeLessThan(p({ descriptionLength: 20 }));
    expect(p({ vaccinated: false })).toBeGreaterThan(p({ vaccinated: true }));
    expect(p({ sterilised: false })).toBeGreaterThan(p({ sterilised: true }));
  });

  it('explains a senior, unvaccinated, photo-less listing in plain words', () => {
    const result = predictLongStay({
      ...base, ageMonths: 132, vaccinated: false, photoCount: 0, descriptionLength: 10,
    });
    expect(result.band).toMatch(/High/);
    expect(result.reasons.join(' ')).toMatch(/Senior|vaccinated|photos/);
  });

  it('handles zero fee and junk numbers without NaN', () => {
    const result = predictLongStay({ ...base, feeMYR: 0, ageMonths: Number.NaN, photoCount: -3 });
    expect(Number.isFinite(result.pLongStay)).toBe(true);
  });
});
