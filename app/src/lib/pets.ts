import 'server-only';
import { db } from './db';
import { env } from './env';
import { coveredChance, outlook, type PetFacts } from './model';
import { DIRECT } from './promises';
import { byFund } from './service';

export interface Pet {
  id: string; code: string; slug: string; owner_id: string; name: string; species: 'dog' | 'cat'; age_months: number;
  sex: PetFacts['sex']; size: PetFacts['size']; coat: PetFacts['coat']; mixed: boolean; health: PetFacts['health'];
  vaccinated: boolean; dewormed: boolean; sterilised: boolean; fee_sen: number; photo_count: number; story: string; area: string;
  photo_ids: string[]; photo_path: string | null; photo_alt: string; photo_credit: string; photo_focus: string; sample: boolean;
  review: 'waiting' | 'approved' | 'rejected'; status: 'listed' | 'chosen' | 'adopted' | 'withdrawn';
  p30: number; p30_covered: number; p100: number; named_sen: number; listed_at: Date; adopted_at: Date | null;
  /** The rescuer is paid straight by a donor, on a payment page that has been checked. */
  direct: boolean;
  /** Money from the fund may cover this pet. */
  fund: boolean;
  promise_until: Date | null; promise_sen: number | null; marked: boolean;
  rescuer: string; cover_sen: number | null; cover_until: Date | null;
}

const columns = () => db()`
  p.id, p.code, p.slug, p.owner_id, p.name, p.species, p.age_months, p.sex, p.size, p.coat, p.mixed, p.health, p.vaccinated, p.dewormed,
  p.sterilised, p.fee_sen, p.photo_count, p.story, p.area, p.photo_ids, p.photo_path, p.photo_alt, p.photo_credit, p.photo_focus, p.sample,
  p.review, p.status, p.p30, p.p30_covered, p.p100, p.listed_at, p.adopted_at, case when c.id is null then coalesce(n.named_sen, 0) else 0 end as named_sen, u.name as rescuer, c.amount_sen as cover_sen, c.expires_at as cover_until,
  ${DIRECT(db())} as direct, ${byFund(db())} as fund, r.expires_at as promise_until, r.amount_sen as promise_sen,
  p.sample and exists (select 1 from waivnest.pets x where not x.sample and x.review = 'approved' and x.status in ('listed', 'chosen', 'adopted')) as marked`;
const source = () => db()`
  waivnest.pets p join waivnest.users u on u.id = p.owner_id left join waivnest.covers c on c.pet_id = p.id and c.status = 'open'
  left join waivnest.named_money n on n.pet_id = p.id
  left join waivnest.promises r on r.pet_id = p.id and r.status = 'open'`;

/** With real money on, sample pets are never shown. */
const shown = () => db()`p.review = 'approved' and p.status in ('listed', 'chosen', 'adopted') and (${!env.live} or not p.sample)`;

export type Sort = 'wait' | 'fee' | 'new';
export interface Filter { species?: 'dog' | 'cat'; cover?: 'open' | 'needed'; sort?: Sort; q?: string; limit?: number }

export async function listPets(f: Filter = {}): Promise<Pet[]> {
  const sql = db();
  const order = f.sort === 'fee' ? sql`p.fee_sen, p.name` : f.sort === 'new' ? sql`p.listed_at desc, p.name` : sql`(p.status = 'adopted'), p.p100 desc, p.name`;
  const words = (f.q ?? '').split(/\s+/).filter(Boolean).slice(0, 8);
  const text = sql`concat_ws(' ', p.name, p.species || 's', p.sex, p.size, p.coat || ' hair', p.area, p.story)`;
  const first = words[0] ? sql`(p.name ilike ${like(words[0]).slice(1)}) desc, (p.species || 's' ilike ${like(words[0]).slice(1)}) desc,` : sql``;
  return sql<Pet[]>`
    select ${columns()} from ${source()} where ${shown()}
      ${f.species ? sql`and p.species = ${f.species}` : sql``}
      ${f.cover === 'open' ? sql`and (c.id is not null or r.id is not null)` : f.cover === 'needed' ? sql`and c.id is null and r.id is null and p.status <> 'adopted' and p.fee_sen > 0` : sql``}
      ${words.length ? words.map((w) => sql`and ${text} ilike ${like(w)}`) : sql``}
    order by ${first} p.sample, ${order} limit ${f.limit ?? 60}`;
}
const like = (q: string): string => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** A pet still being checked can be opened by its link on the test site, but is not listed or indexed. */
export async function petBySlug(slug: string): Promise<Pet | null> {
  const [pet] = await db()<Pet[]>`
    select ${columns()} from ${source()} where p.slug = ${slug} and p.status <> 'withdrawn' and (p.review = 'approved' or (${!env.live} and p.review = 'waiting')) and (${!env.live} or not p.sample)`;
  return pet ?? null;
}

export async function ownPets(ownerId: string): Promise<(Pet & { requests: number })[]> {
  return db()<(Pet & { requests: number })[]>`
    select ${columns()}, (select count(*)::int from waivnest.applications a where a.pet_id = p.id and a.status = 'new') as requests
    from ${source()} where p.owner_id = ${ownerId} and p.status <> 'withdrawn' order by p.listed_at desc`;
}

export async function ownPet(ownerId: string, id: string): Promise<Pet | null> {
  const [pet] = await db()<Pet[]>`select ${columns()} from ${source()} where p.owner_id = ${ownerId} and p.id = ${id}`;
  return pet ?? null;
}

export function facts(p: Pick<Pet, 'species' | 'age_months' | 'sex' | 'size' | 'coat' | 'mixed' | 'health' | 'vaccinated' | 'dewormed' | 'sterilised' | 'fee_sen' | 'photo_count' | 'story'>): PetFacts {
  return {
    species: p.species, ageMonths: p.age_months, sex: p.sex, size: p.size, coat: p.coat, mixed: p.mixed, health: p.health,
    vaccinated: p.vaccinated, dewormed: p.dewormed, sterilised: p.sterilised, feeSen: p.fee_sen, photoCount: p.photo_count, storyLength: p.story.length,
  };
}
export const score = (p: Parameters<typeof facts>[0]) => ({ ...outlook(facts(p)), covered: coveredChance(facts(p)) });

export const photoUrls = (p: Pick<Pet, 'photo_ids' | 'photo_path'>): string[] => (p.photo_path ? [p.photo_path] : p.photo_ids.map((id) => `/photo/${id}`));
/** The chance to show: once a cover or promise is open, the adopter no longer pays that part of the fee. */
export const chanceNow = (p: Pick<Pet, 'p30' | 'p30_covered' | 'cover_sen' | 'promise_until'>): number => (p.cover_sen || p.promise_until ? p.p30_covered : p.p30);

/** Can a donor pay this pet's fee now, and where do they start? */
export const needsDonor = (p: Pet): boolean => p.fee_sen > 0 && !p.cover_sen && !p.promise_until && (p.status === 'listed' || p.status === 'chosen') && (p.fund || (p.direct && p.review === 'approved'));
export const donorPath = (p: Pick<Pet, 'direct' | 'slug'>): string => `${p.direct ? '/promise' : '/give'}?pet=${p.slug}`;
