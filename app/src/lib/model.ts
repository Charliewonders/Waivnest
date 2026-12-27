import data from './model.json';
import { RULES } from './rules';

export type Species = 'dog' | 'cat';
export interface PetFacts {
  species: Species;
  ageMonths: number;
  sex: 'male' | 'female';
  size: 'small' | 'medium' | 'large';
  coat: 'short' | 'medium' | 'long';
  mixed: boolean;
  health: 'healthy' | 'minor' | 'serious';
  vaccinated: boolean;
  dewormed: boolean;
  sterilised: boolean;
  feeSen: number;
  photoCount: number;
  storyLength: number;
}

interface Tree { f: number[]; t: number[]; l: number[]; r: number[]; v: number[] }
type Head = { base: number; a: number; b: number } & ({ kind: 'trees'; trees: Tree[] } | { kind: 'linear'; weights: number[]; logged: number[] });
export interface ModelFile {
  version: string;
  trainedOn: 'starter' | 'petfinder';
  trainedAt: string;
  rows: number;
  features: string[];
  metrics: Record<string, number>;
  curve: { predicted: number; actual: number; n: number }[];
  heads: { home30: Head; wait100: Head };
}

export const model = data as unknown as ModelFile;

const real = data.trainedOn === 'petfinder';
/** Where the patterns come from, said wherever they are used as advice. */
export const patterns = real ? 'These are patterns in past listings. They do not promise a result.' : 'These patterns come from practice data that we wrote. They do not describe real pets yet.';

/** Said next to every estimate on the site. */
export const basis = real ? 'Worked out from past PetFinder.my listings.' : 'Worked out from practice data, not real pets yet.'

const ORDER = { small: 1, medium: 2, large: 3, short: 1, long: 3, healthy: 1, minor: 2, serious: 3 } as const;

/** Same order as FEATURES in notebook/waivnest.ipynb. A parity test checks both sides. */
export function toRow(p: PetFacts): number[] {
  return [
    p.species === 'cat' ? 1 : 0,
    p.ageMonths,
    p.sex === 'male' ? 1 : 0,
    ORDER[p.size],
    ORDER[p.coat],
    p.mixed ? 1 : 0,
    ORDER[p.health],
    p.vaccinated ? 1 : 0,
    p.dewormed ? 1 : 0,
    p.sterilised ? 1 : 0,
    p.feeSen / 100,
    p.photoCount,
    p.storyLength,
  ];
}

export function run(head: Head, row: number[]): number {
  let sum = head.base;
  if (head.kind === 'linear') head.weights.forEach((w, i) => { sum += w * (head.logged.includes(i) ? Math.log1p(row[i]!) : row[i]!); });
  else for (const tree of head.trees) {
    let i = 0;
    while (tree.f[i]! >= 0) i = row[tree.f[i]!]! <= tree.t[i]! ? tree.l[i]! : tree.r[i]!;
    sum += tree.v[i]!;
  }
  return 1 / (1 + Math.exp(-(head.a * sum + head.b)));
}

export interface Outlook { home30: number; wait100: number }

export function outlookFromRow(row: number[]): Outlook {
  const home30 = run(model.heads.home30, row);
  return { home30, wait100: Math.min(run(model.heads.wait100, row), 1 - home30) };
}
export const outlook = (p: PetFacts): Outlook => outlookFromRow(toRow(p));

/**
 * The chance the fund plans with. Past listings do not show that covering a fee speeds adoption, but if it does,
 * more fees fall due. So the fund counts with the higher of the two chances. No page shows this one as a benefit.
 */
export const coveredChance = (p: PetFacts): number => Math.max(outlook(p).home30, outlook({ ...p, feeSen: Math.max(0, p.feeSen - RULES.maxCoverSen) }).home30);

export interface Change { text: string; home30: number }

/** What a rescuer could change today, and the outlook of listings like that. The fee is left out: the data does not show that it matters. */
export function improvements(p: PetFacts): Change[] {
  const now = outlook(p).home30;
  const options: [boolean, string, Partial<PetFacts>][] = [
    [p.photoCount < RULES.maxPhotos, `Add photos, up to ${RULES.maxPhotos}`, { photoCount: RULES.maxPhotos }],
    [p.storyLength < 400, 'Write a fuller story, about 80 words', { storyLength: 400 }],
    [!p.dewormed, 'Deworm', { dewormed: true }],
    [!p.vaccinated, 'Vaccinate', { vaccinated: true }],
  ];
  return options
    .filter(([applies]) => applies)
    .map(([, text, change]) => ({ text, home30: outlook({ ...p, ...change }).home30 }))
    .filter((c) => c.home30 - now >= 0.01)
    .sort((a, b) => b.home30 - a.home30);
}

export { percent } from './percent';
