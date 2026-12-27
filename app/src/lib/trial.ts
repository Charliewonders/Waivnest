import 'server-only';
import { fetchBeacon } from './beacon';
import { day, DAY } from './dates';
import { db, withFund, type Tx } from './db';
import { pick } from './draw';
import { env } from './env';
import { write } from './ledger';
import { tell } from './mail';
import { Problem } from './problem';
import { DIRECT, dropNew, endPromise, letters, promised, type OpenPromise } from './promises';
import { RULES } from './rules';
import { sumUp, type TrialSum } from './trial-sum';

/**
 * The public trial. Does a promised fee help a pet go home sooner? A rescuer enters two similar
 * pets. A donor promises one fee for the two, and a public random number picks the pet that gets it.
 * After 30 days we compare. Every pair that was drawn counts, whatever happens to it afterwards.
 */
export interface Pair {
  id: string; code: string; owner_id: string; status: 'open' | 'sealed' | 'drawn' | 'done' | 'left'; rescuer: string; created_at: Date;
  first_pet: string; second_pet: string; first: string; second: string; first_code: string; second_code: string; first_slug: string; second_slug: string;
  first_chance: number; second_chance: number; first_fee: number; second_fee: number; round: number | null; draw_at: Date | null; randomness: string | null; signature: string | null;
  picked: 1 | 2 | null; drawn_at: Date | null; closes_at: Date | null; final_at: Date | null; first_said: Said; second_said: Said; first_home: boolean | null; second_home: boolean | null;
  first_adopted: Date | null; second_adopted: Date | null; public: boolean;
}
type Said = '' | 'home' | 'waiting' | 'gone';

const pairs = (sql: Tx | ReturnType<typeof db>) => sql`
  select t.id, t.code, t.owner_id, t.status, u.name as rescuer, t.created_at, t.first_pet, t.second_pet, a.name as first, b.name as second, a.code as first_code, b.code as second_code, a.slug as first_slug, b.slug as second_slug,
    t.first_chance, t.second_chance, a.fee_sen as first_fee, b.fee_sen as second_fee, t.round::float8 as round, t.draw_at, t.randomness, t.signature, t.picked, t.drawn_at, t.closes_at, t.final_at,
    t.first_said, t.second_said, t.first_home, t.second_home, case when a.status = 'adopted' then a.adopted_at end as first_adopted, case when b.status = 'adopted' then b.adopted_at end as second_adopted,
    a.review = 'approved' and b.review = 'approved' and a.status = 'listed' and b.status = 'listed' as public
  from waivnest.trial_pairs t join waivnest.pets a on a.id = t.first_pet join waivnest.pets b on b.id = t.second_pet join waivnest.users u on u.id = t.owner_id`;

/** Pets that can still enter: real, checked, looking for a home, with a fee that nobody has offered to pay, from a rescuer whose payment page is checked. */
const free = (tx: Tx | ReturnType<typeof db>) => tx`
  not p.sample and p.review = 'approved' and p.status = 'listed' and p.fee_sen > 0 and ${DIRECT(tx)}
  and not exists (select 1 from waivnest.promises r where r.pet_id = p.id and r.status in ('new', 'draw', 'open'))
  and not exists (select 1 from waivnest.trial_pairs t where p.id in (t.first_pet, t.second_pet) and t.status <> 'left')`;

interface Free { id: string; name: string; species: string; code: string; p30: number }
const alike = (a: Free, b: Free) => a.species === b.species && Math.abs(a.p30 - b.p30) <= RULES.trialGap;

/** Pairs a rescuer could enter now, the most alike first. Each pet is offered once. */
export async function matches(ownerId: string): Promise<[Free, Free][]> {
  const pets = await db()<Free[]>`select p.id, p.name, p.species, p.code, p.p30 from waivnest.pets p join waivnest.users u on u.id = p.owner_id where p.owner_id = ${ownerId} and ${free(db())} order by p.code limit 60`;
  const all = pets.flatMap((a, i) => pets.slice(i + 1).filter((b) => alike(a, b)).map((b) => [a, b] as [Free, Free])).sort((x, y) => Math.abs(x[0].p30 - x[1].p30) - Math.abs(y[0].p30 - y[1].p30));
  const used = new Set<string>();
  return all.filter(([a, b]) => !used.has(a.id) && !used.has(b.id) && !!used.add(a.id) && !!used.add(b.id));
}

export const enterTrial = (ownerId: string, one: string, two: string): Promise<string> =>
  withFund(async (tx) => {
    const [a, b] = await tx<Free[]>`select p.id, p.name, p.species, p.code, p.p30 from waivnest.pets p join waivnest.users u on u.id = p.owner_id where p.owner_id = ${ownerId} and p.id in (${one}, ${two}) and ${free(tx)} order by p.code collate "C" for update of p`;
    if (!a || !b) throw new Problem('One of these pets can no longer enter the trial. Reload the page to see the latest.');
    if (!alike(a, b)) throw new Problem('These two pets are too different to compare.');
    const code = `TR-${letters(6)}`;
    await tx`insert into waivnest.trial_pairs (code, owner_id, first_pet, second_pet, first_chance, second_chance) values (${code}, ${ownerId}, ${a.id}, ${b.id}, ${a.p30}, ${b.p30})`;
    await write(tx, { kind: 'trial_joined', pet: a.code, ref: `${code} with ${b.code}`, live: true });
    return code;
  });

async function leave(tx: Tx, p: Pick<Pair, 'id' | 'code' | 'first_code'>): Promise<void> {
  await tx`update waivnest.trial_pairs set status = 'left' where id = ${p.id} and status = 'open'`;
  await dropNew(tx, tx`r.pair_id = ${p.id}`);
  await write(tx, { kind: 'trial_left', pet: p.first_code, ref: p.code, live: true });
}

/** Only before a donor has promised. After that the pair stays, or the result could be bent by taking pairs out. */
export const leaveTrial = (ownerId: string, pairId: string): Promise<void> =>
  withFund(async (tx) => {
    const [p] = await tx<Pair[]>`${pairs(tx)} where t.id = ${pairId} and t.owner_id = ${ownerId} and t.status = 'open' for update of t`;
    if (!p) throw new Problem('This pair can no longer leave the trial. A donor has promised a fee for it.');
    await leave(tx, p);
  });

/** Draws every pair whose random number is out. The numbers are fetched first and all at once, so a slow answer never holds up the fund. After a miss it rests for half a minute, so it never holds up visitors either. */
let restUntil = 0;
export async function runDraws(rest = true): Promise<void> {
  if (rest && Date.now() < restUntil) return;
  const due = await db()<{ id: string; code: string; round: number; draw_at: Date }[]>`select id, code, round::float8 as round, draw_at from waivnest.trial_pairs where status = 'sealed' and draw_at <= now() order by draw_at limit 10`;
  const numbers = await Promise.all(due.map((d) => fetchBeacon(d.round)));
  for (const [i, d] of due.entries()) {
    const b = numbers[i];
    if (!b) { // not out yet, or no address answers: tried again at a later visit
      if (Date.now() - d.draw_at.getTime() > 10_000) restUntil = Date.now() + 30_000;
      continue;
    }
    const picked = await pick(b.randomness, d.code);
    await withFund(async (tx) => {
      const now = new Date(), closes = new Date(now.getTime() + RULES.coverDays * DAY), final = new Date(closes.getTime() + RULES.payoutHoldDays * DAY);
      const [t] = await tx<{ pet_id: string }[]>`update waivnest.trial_pairs set status = 'drawn', randomness = ${b.randomness}, signature = ${b.signature}, picked = ${picked}, drawn_at = ${now}, closes_at = ${closes}, final_at = ${final}
        where id = ${d.id} and status = 'sealed' returning case when picked = 1 then first_pet else second_pet end as pet_id`;
      if (!t) return; // another visit was quicker
      const [pet] = await tx<{ code: string; name: string; fee_sen: number; fine: boolean; owner_id: string }[]>`select p.code, p.name, p.fee_sen, p.owner_id, p.status in ('listed', 'chosen') and p.review = 'approved' and ${DIRECT(tx)} as fine from waivnest.pets p join waivnest.users u on u.id = p.owner_id where p.id = ${t.pet_id}`;
      await write(tx, { kind: 'trial_drawn', pet: pet!.code, ref: `${d.code} number ${d.round}`, live: true });
      const [r] = await tx<OpenPromise[]>`update waivnest.promises set status = 'open', pet_id = ${t.pet_id}, amount_sen = ${promised(pet!.fee_sen)}, expires_at = ${closes} where pair_id = ${d.id} and status = 'draw' returning id, code, amount_sen, ${pet!.code} as pet, false as sample`;
      if (!r) return;
      await write(tx, { kind: 'promise_made', amount: r.amount_sen, pet: pet!.code, ref: r.code, live: true });
      if (!pet!.fine) await endPromise(tx, r);
      await tell(tx, { user: pet!.owner_id }, `The draw picked ${pet!.name}`, [`A donor pays ${pet!.name}'s fee if ${pet!.name} is adopted by ${day(closes)}. The other pet of the pair stays on the list as before.`, `Your pets: ${env.siteUrl}/desk`]);
    });
  }
}

/** Ends pairs that cannot be drawn any more, and writes down the result of pairs whose time is over. */
export async function tidyTrial(tx: Tx): Promise<void> {
  const broken = await tx<Pair[]>`${pairs(tx)} where t.status = 'open' and (a.status <> 'listed' or b.status <> 'listed' or a.review <> 'approved' or b.review <> 'approved' or not ${DIRECT(tx)}) for update of t`;
  for (const p of broken) await leave(tx, p);
  // Both pets are asked about in one message, once when the 30 days are over and once more before the end.
  for (const [column, days] of [['asked_at', 0], ['reminded_at', RULES.trialRemindDays]] as const) {
    const quiet = await tx<Pair[]>`${pairs(tx)} where t.status = 'drawn' and t.${tx(column)} is null and t.closes_at <= ${new Date(Date.now() - days * DAY)} for update of t`;
    for (const p of quiet) {
      await tx`update waivnest.trial_pairs set ${tx(column)} = now() where id = ${p.id}`;
      const names = ([1, 2] as const).filter((w) => !heard(p, w)).map((w) => (w === 1 ? p.first : p.second));
      if (names.length) await tell(tx, { user: p.owner_id }, `Where ${names.length > 1 ? 'are' : 'is'} ${names.join(' and ')}?`, [`The trial of ${p.first} and ${p.second} compares where each pet was on ${day(p.closes_at!)}. Please tell us by ${day(p.final_at!)}. If we do not hear from you, a pet counts as not home.`, `Your pets: ${env.siteUrl}/desk#trial`]);
    }
  }
  // An adoption in time that a person still has to check keeps its pair open.
  const over = await tx<Pair[]>`${pairs(tx)} where t.status = 'drawn' and t.final_at <= now()
    and not exists (select 1 from waivnest.applications h join waivnest.pets q on q.id = h.pet_id where q.id in (t.first_pet, t.second_pet) and h.status = 'adopted' and h.held and q.adopted_at <= t.closes_at) for update of t`;
  for (const p of over) {
    const first = atHome(p, 1), second = atHome(p, 2), word = (home: boolean) => (home ? 'home' : 'not home');
    await tx`update waivnest.trial_pairs set status = 'done', first_home = ${first}, second_home = ${second} where id = ${p.id}`;
    const [c, o] = p.picked === 1 ? [first, second] : [second, first];
    await write(tx, { kind: 'trial_done', pet: p.picked === 1 ? p.first_code : p.second_code, ref: `${p.code} picked ${word(c)}, other ${word(o)}`, live: true });
  }
}

/** Do we know where this pet is? */
export const heard = (p: Pair, which: 1 | 2): boolean => atHome(p, which) || (which === 1 ? p.first_said : p.second_said) !== '';

/** Home in time: adopted within the 30 days and still there at the end, or the rescuer says it found a home without us. The same test for both pets. */
export function atHome(p: Pair, which: 1 | 2): boolean {
  const adopted = which === 1 ? p.first_adopted : p.second_adopted, said = which === 1 ? p.first_said : p.second_said;
  return (!!adopted && !!p.closes_at && adopted <= p.closes_at) || said === 'home';
}

/** The rescuer says where a pet is. Asked in the same way about the pet that was picked and the one that was not. */
export const sayWhere = (ownerId: string, petId: string, said: Exclude<Said, ''>): Promise<string> =>
  withFund(async (tx) => {
    const [p] = await tx<Pair[]>`${pairs(tx)} where t.owner_id = ${ownerId} and t.status = 'drawn' and ${petId} in (t.first_pet, t.second_pet) for update of t, a, b`;
    if (!p || (said === 'waiting' && p.closes_at! > new Date())) throw new Problem('This page is out of date. Reload it to see the latest.');
    const one = p.first_pet === petId, name = one ? p.first : p.second;
    if (one ? p.first_said : p.second_said) throw new Problem(`You have already told us about ${name}, and an answer cannot be changed.`);
    if (one ? p.first_adopted : p.second_adopted) throw new Problem(`${name}’s adoption is already confirmed here, so there is nothing to add.`);
    const [chosen] = await tx`select 1 from waivnest.pets where id = ${petId} and status = 'chosen'`;
    if (said !== 'waiting' && chosen) throw new Problem(`You have chosen a home for ${name} here. Confirm that adoption, or close it first.`);
    await tx`update waivnest.trial_pairs set ${one ? tx`first_said` : tx`second_said`} = ${said} where id = ${p.id}`;
    await write(tx, { kind: 'trial_said', pet: one ? p.first_code : p.second_code, ref: `${p.code} ${said}`, live: true });
    if (said === 'waiting') return `Thank you. ${name} is counted as still waiting on ${day(p.closes_at!)}.`;
    for (const r of await tx<OpenPromise[]>`select r.id, r.code, r.amount_sen, x.code as pet, x.sample from waivnest.promises r join waivnest.pets x on x.id = r.pet_id where r.pet_id = ${petId} and r.status = 'open' for update of r`) await endPromise(tx, r);
    await tx`update waivnest.pets set status = 'withdrawn' where id = ${petId} and status = 'listed'`;
    await tx`update waivnest.applications set status = 'declined' where pet_id = ${petId} and status = 'new'`;
    return `${name} is off the list and counts as ${said === 'home' ? 'home' : 'not home'}.`;
  });

export async function pairByCode(code: string): Promise<Pair | null> {
  const [p] = await db()<Pair[]>`${pairs(db())} where t.code = ${code}`;
  return p ?? null;
}
export const ownPairs = (ownerId: string): Promise<Pair[]> => db()<Pair[]>`${pairs(db())} where t.owner_id = ${ownerId} and t.status <> 'left' order by t.created_at desc limit 100`.then((r) => [...r]);
/** The latest pair a pet was in, unless it left. */
export async function pairOf(petId: string): Promise<Pair | null> {
  const [p] = await db()<Pair[]>`${pairs(db())} where ${petId} in (t.first_pet, t.second_pet) and t.status <> 'left'`;
  return p ?? null;
}

interface Both { covered: number; other: number }
export interface TrialState extends TrialSum { waiting: Pair[]; drawn: Pair[]; running: number; /** Homes that rest on the rescuer's word. */ word: Both; /** Pets we did not hear about. */ silent: Both; /** The same sum without the pairs in which we did not hear about a pet. */ known: TrialSum }
/** Everything the public page shows. The answer is read from the first pairs that were drawn, so it cannot be put off until it looks better. */
export async function trialState(): Promise<TrialState> {
  const all = await db()<Pair[]>`${pairs(db())} where t.status <> 'left' order by t.drawn_at nulls last, t.created_at`;
  const drawn = all.filter((p) => p.status === 'drawn' || p.status === 'done');
  const counted = drawn.slice(0, RULES.trialPairs).filter((p) => p.status === 'done');
  const result = (p: Pair) => (p.picked === 1 ? { covered: p.first_home!, other: p.second_home! } : { covered: p.second_home!, other: p.first_home! });
  const count = (is: (home: boolean, said: Said) => boolean): Both => counted.reduce((n, p) => {
    const one = Number(is(p.first_home!, p.first_said)), two = Number(is(p.second_home!, p.second_said));
    return p.picked === 1 ? { covered: n.covered + one, other: n.other + two } : { covered: n.covered + two, other: n.other + one };
  }, { covered: 0, other: 0 });
  const silent = (home: boolean, said: Said) => !home && said === '';
  return {
    ...sumUp(counted.map(result)), waiting: all.filter((p) => p.status === 'open' && p.public), drawn, running: drawn.filter((p) => p.status === 'drawn').length,
    word: count((home, said) => home && said === 'home'), silent: count(silent),
    known: sumUp(counted.filter((p) => !silent(p.first_home!, p.first_said) && !silent(p.second_home!, p.second_said)).map(result)),
  };
}

/** Every pair, also the ones that left before their draw, for the download and the check in the browser. */
export const trialRecords = () => db()<{
  code: string; status: Pair['status']; first_pet: string; second_pet: string; first_chance: number; second_chance: number; joined_at: Date; round: number | null; draw_at: Date | null; randomness: string | null; signature: string | null;
  picked_pet: string | null; drawn_at: Date | null; closes_at: Date | null; final_at: Date | null; first_said: Said; second_said: Said; first_home: boolean | null; second_home: boolean | null;
}[]>`
  select t.code, t.status, a.code as first_pet, b.code as second_pet, t.first_chance, t.second_chance, t.created_at as joined_at, t.round::float8 as round, t.draw_at, t.randomness, t.signature,
    case t.picked when 1 then a.code when 2 then b.code end as picked_pet, t.drawn_at, t.closes_at, t.final_at, t.first_said, t.second_said, t.first_home, t.second_home
  from waivnest.trial_pairs t join waivnest.pets a on a.id = t.first_pet join waivnest.pets b on b.id = t.second_pet order by t.created_at, t.code`;
