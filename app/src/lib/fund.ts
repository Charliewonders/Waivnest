import { RULES } from './rules';

export interface Pledge {
  amountSen: number;
  /** Model chance that the pet is adopted while the cover is open. */
  chance: number;
}

const STEP = 1_000; // work in RM 10 steps, always rounded up

function distribution(promises: readonly Pledge[], lift: number): Float64Array {
  const units = promises.map((p) => Math.ceil(p.amountSen / STEP));
  const total = units.reduce((a, b) => a + b, 0);
  const dist = new Float64Array(total + 1);
  dist[0] = 1;
  let reach = 0;
  promises.forEach((p, i) => {
    const chance = Math.min(1, Math.max(0, p.chance) * lift);
    const u = units[i]!;
    for (let k = reach; k >= 0; k--) {
      const mass = dist[k]!;
      if (mass === 0) continue;
      dist[k] = mass * (1 - chance);
      dist[k + u] = dist[k + u]! + mass * chance;
    }
    reach += u;
  });
  return dist;
}

/**
 * Cash needed so that every adoption fee falling due can be paid with the
 * chosen confidence. It is the exact distribution of total payouts, mixing a
 * normal month with a busy one, not a bell-curve shortcut.
 */
export function cashNeeded(promises: readonly Pledge[], confidence: number = RULES.confidence): number {
  if (promises.length === 0) return 0;
  const normal = distribution(promises, RULES.stress);
  const busy = distribution(promises, RULES.stress * RULES.busyLift);
  let seen = 0;
  for (let k = 0; k < normal.length; k++) {
    seen += (1 - RULES.busyShare) * normal[k]! + RULES.busyShare * busy[k]!;
    if (seen >= confidence) return k * STEP;
  }
  return (normal.length - 1) * STEP;
}

/** True when the fund can safely add these promises to the cash it holds. */
export function canPromise(cashSen: number, promises: readonly Pledge[], stretchAllowed: boolean): boolean {
  const promised = promises.reduce((sum, p) => sum + p.amountSen, 0);
  if (promised <= cashSen) return true;
  if (!stretchAllowed) return false;
  return promised <= cashSen * RULES.maxStretch && cashNeeded(promises) <= cashSen;
}

export interface Candidate extends Pledge {
  id: string;
  rescuerId: string;
  /** A donor chose this pet by name. Lower number is earlier. */
  namedAt: number | null;
  /** Unspent money given for this pet by name. */
  namedSen: number;
  /** Model chance of still waiting after 100 days. */
  waitRisk: number;
}

/** Order: pets a donor named, oldest first, then the pets most likely to be left waiting. */
export function rank(candidates: readonly Candidate[]): Candidate[] {
  return [...candidates].sort(
    (a, b) =>
      (a.namedAt ?? Infinity) - (b.namedAt ?? Infinity) || b.waitRisk - a.waitRisk || a.amountSen - b.amountSen || a.id.localeCompare(b.id),
  );
}

/**
 * Which pets get a cover next.
 *
 * Money given for a pet by name backs that pet alone. A pet whose fee has been
 * given in full is therefore always covered. For every other pet, only the
 * missing part comes from the shared money, and that part has to pass the
 * 99-in-100 test together with what the shared money already stands behind.
 *
 * `sharedSen` is the cash left after setting aside all money given by name, and
 * `open` holds the part of each open cover that the shared money would pay.
 */
export function chooseCovers(
  sharedSen: number,
  open: readonly (Pledge & { rescuerId: string })[],
  candidates: readonly Candidate[],
  stretchAllowed: boolean,
  sharedLimit = Infinity,
): Candidate[] {
  const promises: Pledge[] = open.filter((o) => o.amountSen > 0);
  const perRescuer = new Map<string, number>();
  for (const o of open) perRescuer.set(o.rescuerId, (perRescuer.get(o.rescuerId) ?? 0) + 1);
  const chosen: Candidate[] = [];
  let shared = 0;
  for (const c of rank(candidates)) {
    if (c.amountSen <= 0) continue;
    const rest = { amountSen: Math.max(0, c.amountSen - c.namedSen), chance: c.chance };
    if (rest.amountSen > 0) {
      if (shared >= sharedLimit || (perRescuer.get(c.rescuerId) ?? 0) >= RULES.maxOpenPerRescuer) continue;
      if (!canPromise(sharedSen, [...promises, rest], stretchAllowed)) continue;
      promises.push(rest);
      shared++;
    }
    perRescuer.set(c.rescuerId, (perRescuer.get(c.rescuerId) ?? 0) + 1);
    chosen.push(c);
  }
  return chosen;
}

export interface Reach {
  promisedSen: number;
  pets: number;
  neededSen: number;
}

/** How many average covers a sum can stand behind. Used by the slider on the home page. */
export function reach(cashSen: number, typicalSen: number, typicalChance: number): Reach {
  const one = { amountSen: typicalSen, chance: typicalChance };
  let n = 0;
  while (n < 200 && canPromise(cashSen, Array(n + 1).fill(one), true)) n++;
  return { pets: n, promisedSen: n * typicalSen, neededSen: cashNeeded(Array(n).fill(one)) };
}
