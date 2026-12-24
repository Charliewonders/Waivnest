import type { ListingInput } from './types';

export const MODEL_VERSION = 'demo-logistic-v0';

export type RiskBand = 'Lower' | 'Raised' | 'High' | 'Highest';

export interface LongStayPrediction {
  pLongStay: number;
  band: RiskBand;
  reasons: string[];
  modelVersion: string;
  demo: true;
}

/**
 * Shared feature schema (keep in sync with notebook/train.py FEATURES):
 *   species, ageMonths, gender, feeMYR, health,
 *   vaccinated, dewormed, sterilised, photoCount, descriptionLength
 * Target (once real data is approved): long stay = AdoptionSpeed >= 3
 * in the PetFinder.my dataset. See notebook/MODEL_CARD.md.
 *
 * DEMO MODEL: the coefficients below are hand-set from domain intuition
 * (older, costlier, less healthy, less documented animals wait longer).
 * They are NOT fitted to competition data, which has not been approved
 * for download. Every prediction is labelled demo:true so the UI can
 * say so plainly. The shape is a real logistic regression, so swapping
 * in trained coefficients later changes numbers, not interfaces.
 */
const COEF = {
  intercept: -1.35,
  cat: 0.15,
  male: 0.05,
  /** Per log-year of age: age effect grows fast early, then flattens. */
  logAgeYears: 0.55,
  seniorBonus: 0.45, // age >= 8 years
  /** Per log unit of fee (fee scaled by RM 100). */
  logFee: 0.45,
  healthMinor: 0.45,
  healthSerious: 1.0,
  notVaccinated: 0.35,
  notDewormed: 0.2,
  notSterilised: 0.3,
  /** Each photo (up to 8) lowers the score; sparse listings wait longer. */
  perPhoto: -0.12,
  /** A full-length description (500+ chars) lowers the score. */
  fullDescription: -0.25,
} as const;

const SENIOR_MONTHS = 96;
const clampNonNegative = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

interface Contribution {
  value: number;
  reason: string;
  /** False for reason-only markers that explain a missing negative term. */
  scored?: boolean;
}

function contributions(input: ListingInput): Contribution[] {
  const ageMonths = clampNonNegative(input.ageMonths);
  const feeMYR = clampNonNegative(input.feeMYR);
  const photoCount = clampNonNegative(input.photoCount);
  const descriptionLength = clampNonNegative(input.descriptionLength);
  const parts: Contribution[] = [
    { value: COEF.intercept, reason: '' },
    {
      value: COEF.logAgeYears * Math.log1p(ageMonths / 12),
      reason: ageMonths >= SENIOR_MONTHS ? 'Senior animal, often overlooked' : 'Older animals usually wait longer',
    },
    {
      value: COEF.logFee * Math.log1p(feeMYR / 100),
      reason: 'Higher adoption fee can slow enquiries',
    },
    {
      value: COEF.perPhoto * Math.min(photoCount, 8),
      reason: 'Few photos make the listing harder to fall for',
    },
    {
      value: COEF.fullDescription * (Math.min(descriptionLength, 500) / 500),
      reason: 'Short description tells adopters very little',
    },
  ];
  if (input.species === 'Cat') parts.push({ value: COEF.cat, reason: 'Cats often wait longer than dogs' });
  if (input.gender === 'Male') parts.push({ value: COEF.male, reason: '' });
  if (ageMonths >= SENIOR_MONTHS) parts.push({ value: COEF.seniorBonus, reason: 'Senior animal, often overlooked' });
  if (input.health === 'Minor') parts.push({ value: COEF.healthMinor, reason: 'Minor health issue needs explaining to adopters' });
  if (input.health === 'Serious') parts.push({ value: COEF.healthSerious, reason: 'Serious health issue narrows the adopter pool' });
  if (!input.vaccinated) parts.push({ value: COEF.notVaccinated, reason: 'Not yet vaccinated' });
  if (!input.dewormed) parts.push({ value: COEF.notDewormed, reason: 'Not yet dewormed' });
  if (!input.sterilised) parts.push({ value: COEF.notSterilised, reason: 'Not yet sterilised' });
  // Sparse-photo / short-description risk is the *absence* of a negative
  // term, so surface it as a reason even though its value is near zero.
  if (photoCount <= 1) parts.push({ value: 0.3, scored: false, reason: 'Few photos make the listing harder to fall for' });
  if (descriptionLength < 80) parts.push({ value: 0.2, scored: false, reason: 'Short description tells adopters very little' });
  if (feeMYR === 0) parts.push({ value: 0, reason: 'No adoption fee to cover' });
  return parts;
}

function bandFor(p: number): RiskBand {
  if (p < 0.35) return 'Lower';
  if (p < 0.55) return 'Raised';
  if (p < 0.75) return 'High';
  return 'Highest';
}

export function predictLongStay(input: ListingInput): LongStayPrediction {
  const parts = contributions(input);
  // Reason-only markers (sparse photos etc.) must not move the score:
  // they describe missing negative terms already counted above.
  const logit = parts
    .filter((p) => p.scored !== false)
    .reduce((sum, p) => sum + p.value, 0);
  const pLongStay = 1 / (1 + Math.exp(-logit));

  const seen = new Set<string>();
  const reasons = [...parts]
    .filter((p) => p.reason !== '' && p.value > 0)
    .sort((a, b) => b.value - a.value)
    .map((p) => p.reason)
    .filter((r) => (seen.has(r) ? false : (seen.add(r), true)))
    .slice(0, 3);
  if (reasons.length === 0) {
    reasons.push(
      clampNonNegative(input.feeMYR) === 0
        ? 'No adoption fee to cover'
        : 'No major long-stay risk factors in this demo score',
    );
  }
  return { pLongStay, band: bandFor(pLongStay), reasons, modelVersion: MODEL_VERSION, demo: true };
}
