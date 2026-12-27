import { RULES } from './rules';

export interface PairResult { covered: boolean; other: boolean }
export interface TrialSum { pairs: number; covered: number; other: number; gap: number; low: number; high: number; decided: boolean }

/** The gap between the two groups, with its 95% range. Pairs are compared pet by pet, so differences between shelters and kinds cancel out. */
export function sumUp(results: readonly PairResult[]): TrialSum {
  const n = results.length;
  const covered = results.filter((r) => r.covered).length, other = results.filter((r) => r.other).length;
  const gaps = results.map((r) => Number(r.covered) - Number(r.other));
  const gap = n ? (covered - other) / n : 0;
  const spread = n > 1 ? Math.sqrt(gaps.reduce((s, g) => s + (g - gap) ** 2, 0) / (n - 1) / n) : 0;
  return { pairs: n, covered, other, gap, low: gap - 1.96 * spread, high: gap + 1.96 * spread, decided: n >= RULES.trialPairs };
}

/** The smallest true gap that this many pairs show four times out of five, when about half of the pets go home in time. */
export const smallestGap = (pairs: number): number => (1.96 + 0.84) * Math.sqrt((2 * 0.5 * 0.5) / pairs);

/** The answer in words, fixed before the first draw. */
export function verdict(s: TrialSum): string {
  if (!s.decided) return `Too early to say. The answer is read once, when ${RULES.trialPairs} pairs have finished.`;
  if (s.low > 0) return 'In this trial, pets with a promised fee went home within 30 days more often than their partners.';
  if (s.high < 0) return 'In this trial, pets with a promised fee went home within 30 days less often than their partners.';
  return 'This trial did not show a difference between the two groups.';
}
