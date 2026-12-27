import 'server-only';
import { withFund, db, type Tx } from './db';
import { env, stretchAllowed } from './env';
import { chooseCovers, type Candidate } from './fund';
import { balance, write } from './ledger';
import { DAY } from './dates';
import { coveredChance, model, outlook, type PetFacts } from './model';
import { Problem } from './problem';
import { tell } from './mail';
import { appSecret } from './keys';
import { answerPromise, decide, DIRECT, HELD_BACK, dropNew, endPromise, promiseHome, tidyPromises, wrongs, type Answer, type OpenPromise } from './promises';
import { RULES } from './rules';
import { tidyTrial } from './trial';
import { keyed, token } from './tokens';


export { Problem };

/** With real money on, a listing can be used only after it has been checked. */
const visible = (sql: Tx | ReturnType<typeof db>) => (env.live ? sql`review = 'approved' and not sample` : sql`review <> 'rejected'`);

/**
 * Pets the fund may cover. A pet whose rescuer is paid directly never is. On the test site the
 * money is not real, so it covers only example pets and listings that nobody has checked yet.
 * With real money, a person must have made sure who the rescuer is before anything is promised.
 */
export const byFund = (sql: Tx | ReturnType<typeof db>) => sql`(not ${DIRECT(sql)} and not ${HELD_BACK(sql)} and not exists (select 1 from waivnest.promises o where o.pet_id = p.id and o.status = 'open') and (case when ${env.live} then u.identity_at is not null else p.sample or p.review = 'waiting' end))`;

const openPromises = (tx: Tx, where: ReturnType<Tx>, states = ['open']) => tx<OpenPromise[]>`
  select r.id, r.code, r.amount_sen, p.code as pet, p.sample from waivnest.promises r join waivnest.pets p on p.id = r.pet_id where r.status in ${tx(states)} and ${where}`;

interface OpenCover {
  id: string;
  pet_id: string;
  code: string;
  amount_sen: number;
  expires_at: Date;
  extended: boolean;
  p30_covered: number;
  owner_id: string;
  chosen: boolean;
  named_sen: number;
}

/** Once a home is chosen, an adoption is close to certain, so the fund counts nearly the whole fee. */
const CHOSEN_CHANCE = 0.97;

/**
 * Brings the fund up to date: ends covers that ran out, gives a chosen home a
 * little longer, then opens covers for the next pets the money can stand behind.
 */
export async function syncFund(tx: Tx): Promise<void> {
  const now = new Date();
  await tidyTrial(tx);
  await tidyPromises(tx);
  let open = await tx<OpenCover[]>`
    select c.id, c.pet_id, p.code, c.amount_sen, c.expires_at, c.extended, p.p30_covered, p.owner_id, coalesce((select named_sen from waivnest.named_money n where n.pet_id = p.id), 0) as named_sen,
      exists (select 1 from waivnest.applications a where a.pet_id = p.id and a.status = 'chosen') as chosen
    from waivnest.covers c join waivnest.pets p on p.id = c.pet_id
    where c.status = 'open' order by c.opened_at`;

  for (const c of open.filter((o) => o.expires_at <= now)) {
    if (c.chosen && !c.extended) {
      await tx`update waivnest.covers set extended = true, expires_at = ${new Date(now.getTime() + RULES.extensionDays * DAY)} where id = ${c.id}`;
      await write(tx, { kind: 'cover_extended', amount: c.amount_sen, pet: c.code, live: env.live });
    } else {
      await tx`update waivnest.covers set status = 'expired', closed_at = now() where id = ${c.id}`;
      await write(tx, { kind: 'cover_expired', amount: c.amount_sen, pet: c.code, live: env.live });
      open = open.filter((o) => o.id !== c.id) as unknown as typeof open;
    }
  }

  const [due] = await tx<{ sum: string }[]>`select coalesce(sum(amount_sen), 0) as sum from waivnest.payouts where status = 'due'`;
  // Money given by name is set aside for its pet, whatever stage its listing is at, unless the listing was turned down.
  const [aside] = await tx<{ sum: string }[]>`
    select coalesce(sum(least(n.named_sen, p.fee_sen, ${RULES.maxCoverSen})), 0) as sum from waivnest.named_money n join waivnest.pets p on p.id = n.pet_id
    join waivnest.users u on u.id = p.owner_id where p.status in ('listed', 'chosen') and p.review <> 'rejected' and ${byFund(tx)}`;
  const shared = (await balance(tx)) - Number(due!.sum) - Number(aside!.sum);

  const pets = await tx<{ id: string; code: string; owner_id: string; fee_sen: number; p30_covered: number; p100: number; named_at: Date | null; named_sen: number }[]>`
    select p.id, p.code, p.owner_id, p.fee_sen, p.p30_covered, p.p100, n.named_at, coalesce(n.named_sen, 0) as named_sen
    from waivnest.pets p join waivnest.users u on u.id = p.owner_id left join waivnest.named_money n on n.pet_id = p.id
    where p.status in ('listed', 'chosen') and p.fee_sen > 0 and ${byFund(tx)}
      and (p.review = 'approved' or (${!env.live} and p.review = 'waiting' and n.named_sen >= least(p.fee_sen, ${RULES.maxCoverSen})))
      and not exists (select 1 from waivnest.covers c where c.pet_id = p.id and c.status = 'open')
      and (n.named_sen is not null or not exists (
        select 1 from waivnest.covers c where c.pet_id = p.id and c.status = 'expired' and c.closed_at > now() - (case when p.sample then make_interval(hours => ${RULES.testCoverHours}) else make_interval(days => ${RULES.coverDays}) end)))`;

  const candidates: Candidate[] = pets.map((p) => ({
    id: p.id,
    rescuerId: p.owner_id,
    amountSen: Math.min(p.fee_sen, RULES.maxCoverSen),
    chance: p.p30_covered,
    waitRisk: p.p100,
    namedAt: p.named_at?.getTime() ?? null,
    namedSen: p.named_sen,
  }));
  const standing = open.map((o) => ({ amountSen: Math.max(0, o.amount_sen - o.named_sen), chance: o.chosen ? CHOSEN_CHANCE : o.p30_covered, rescuerId: o.owner_id }));

  const limit = env.live ? Infinity : RULES.testSharedCovers - standing.filter((o) => o.amountSen > 0).length;
  for (const c of chooseCovers(shared, standing, candidates, stretchAllowed, limit)) {
    await tx`insert into waivnest.covers (pet_id, amount_sen, expires_at)
      values (${c.id}, ${c.amountSen}, ${new Date(now.getTime() + RULES.coverDays * DAY)})`;
    await write(tx, { kind: 'cover_opened', amount: c.amountSen, pet: pets.find((p) => p.id === c.id)!.code, live: env.live });
  }
  await tx`insert into waivnest.settings (key, value) values ('synced_at', ${now.toISOString()})
    on conflict (key) do update set value = excluded.value`;
}

/** Stops test money and real money from ever sharing one database. */
export async function checkMode(tx: Tx): Promise<void> {
  const mode = env.live ? 'live' : 'test';
  const [row] = await tx<{ value: string }[]>`
    insert into waivnest.settings (key, value) values ('mode', ${mode})
    on conflict (key) do update set value = waivnest.settings.value returning value`;
  if (row!.value !== mode) throw new Problem('Gifts are paused. This site is set up for a different payment mode.');
}

export async function createGift(input: { amountSen: number; petId: string | null; donorName: string; utm: Record<string, string> }) {
  const provider = env.stripeKey ? 'stripe' : 'test';
  return withFund(async (tx) => {
    await checkMode(tx);
    if (input.petId) {
      const [pet] = await tx<{ fund: boolean }[]>`select ${byFund(tx)} as fund from waivnest.pets p join waivnest.users u on u.id = p.owner_id where p.id = ${input.petId} and p.status in ('listed', 'chosen') and ${visible(tx)}`;
      if (!pet) throw new Problem('This pet is no longer looking for a home. Your gift can go to the next pet instead.');
      if (!pet.fund) throw new Problem('The fund does not cover this pet. Open its page to see how its fee is paid.');
    }
    const [gift] = await tx<{ id: string; token: string }[]>`
      insert into waivnest.gifts (token, amount_sen, pet_id, donor_name, live, provider, utm)
      values (${token()}, ${input.amountSen}, ${input.petId}, ${input.donorName}, ${env.live}, ${provider}, ${tx.json(input.utm)})
      returning id, token`;
    return { ...gift!, provider } as const;
  });
}

/** Marks a gift as received. Safe to call twice: the second call changes nothing. */
export async function receiveGift(id: string, paid: { amountSen: number; currency: string; intent?: string | null }): Promise<boolean> {
  return withFund(async (tx) => {
    const [gift] = await tx<{ amount_sen: number; status: string; live: boolean; code: string | null }[]>`
      select g.amount_sen, g.status, g.live, p.code from waivnest.gifts g left join waivnest.pets p on p.id = g.pet_id where g.id = ${id} for update of g`;
    if (!gift || !['pending', 'failed'].includes(gift.status)) return false;
    if (paid.currency !== 'myr' || paid.amountSen !== gift.amount_sen || gift.live !== env.live) {
      throw new Error(`gift ${id}: payment does not match the gift`);
    }
    await tx`update waivnest.gifts set status = 'received', received_at = now(), payment_intent = ${paid.intent ?? null} where id = ${id}`;
    await write(tx, { kind: 'gift', amount: gift.amount_sen, change: gift.amount_sen, pet: gift.code ?? '', ref: giftRef(id), live: env.live });
    await syncFund(tx);
    return true;
  });
}

export const giftRef = (id: string): string => `G-${id.slice(0, 8).toUpperCase()}`;

export async function failGift(id: string): Promise<void> {
  await db()`update waivnest.gifts set status = 'failed' where id = ${id} and status = 'pending'`;
}

/**
 * Books money that has gone back to a donor. `totalSen` is everything returned
 * so far, so the same message can arrive twice. Only money that has not paid a
 * fee can leave the ledger; the fund holder makes good anything beyond that.
 */
export async function refundGift(id: string, totalSen: number): Promise<void> {
  await withFund(async (tx) => {
    const [gift] = await tx<{ amount_sen: number; used_sen: number; refunded_sen: number; status: string }[]>`
      select amount_sen, used_sen, refunded_sen, status from waivnest.gifts where id = ${id} for update`;
    if (!gift || gift.status !== 'received') return;
    const left = gift.amount_sen - gift.used_sen - gift.refunded_sen;
    const back = Math.min(totalSen - gift.refunded_sen, left);
    if (totalSen - gift.refunded_sen > left) console.error(`gift ${id}: more was returned than was left, the fund holder has to make good the difference`);
    if (back <= 0) return;
    await tx`update waivnest.gifts set refunded_sen = refunded_sen + ${back}, refunded_at = now(), status = ${back === left ? 'refunded' : 'received'} where id = ${id}`;
    await write(tx, { kind: 'refund', amount: back, change: -back, ref: giftRef(id), live: env.live });
    await syncFund(tx);
  });
}

/** One form for a phone number or email however it was typed, so the same person can be recognised. Stored only as a keyed hash. */
export async function contactKey(contact: string): Promise<string> {
  const v = contact.trim().toLowerCase();
  const plain = v.includes('@') ? v : v.replace(/\D/g, '').slice(-8);
  return plain ? keyed(`contact:${plain}`, await appSecret()).slice(0, 32) : '';
}

export async function apply(input: { petId: string; name: string; contact: string; home: string; message: string; from?: string }): Promise<string> {
  const key = await contactKey(input.contact);
  return (await db().begin(async (tx) => {
    const [row] = await tx<{ token: string; owner_id: string; pet: string }[]>`
      with p as (select id, owner_id, name from waivnest.pets where id = ${input.petId} and status = 'listed' and ${visible(tx)}),
        a as (insert into waivnest.applications (token, pet_id, name, contact, contact_key, home, message, adopter_from)
          select ${token()}, id, ${input.name}, ${input.contact}, ${key}, ${input.home}, ${input.message}, ${input.from ? [input.from] : []}::text[] from p returning token)
      select a.token, p.owner_id, p.name as pet from a, p`;
    if (!row) throw new Problem('This pet already has a home lined up, so it is not taking new requests.');
    await tell(tx, { user: row.owner_id }, `${input.name} asks to adopt ${row.pet}`, [`${input.name} sent a request for ${row.pet}.`, `Read it and answer them here: ${env.siteUrl}/desk/${input.petId}`]);
    return row.token;
  })) as string;
}

export async function chooseHome(ownerId: string, applicationId: string): Promise<void> {
  await withFund(async (tx) => {
    const [a] = await tx<{ pet_id: string }[]>`
      select a.pet_id from waivnest.applications a join waivnest.pets p on p.id = a.pet_id
      where a.id = ${applicationId} and p.owner_id = ${ownerId} and p.status = 'listed' and a.status = 'new' for update of p`;
    if (!a) throw new Problem('This request can no longer be chosen. Reload the page to see the latest.');
    // The number that decides may be out already, so nothing about the two pets can change until it has been used.
    if ((await tx`select 1 from waivnest.trial_pairs where status = 'sealed' and ${a.pet_id} in (first_pet, second_pet)`).length) throw new Problem('The trial draw for this pet is running. Try again in a minute.');
    await tx`update waivnest.applications set status = 'chosen' where id = ${applicationId}`;
    await tx`update waivnest.pets set status = 'chosen' where id = ${a.pet_id}`;
  });
}

/** The visit did not work out. The pet goes back on the list. */
export async function releaseHome(ownerId: string, applicationId: string): Promise<void> {
  await withFund(async (tx) => {
    const [a] = await tx<{ pet_id: string }[]>`
      select a.pet_id from waivnest.applications a join waivnest.pets p on p.id = a.pet_id
      where a.id = ${applicationId} and p.owner_id = ${ownerId} and p.status = 'chosen' and a.status = 'chosen' for update of p`;
    if (!a) throw new Problem('This request has already changed. Reload the page to see the latest.');
    await tx`update waivnest.applications set status = 'declined' where id = ${applicationId}`;
    await tx`update waivnest.pets set status = 'listed' where id = ${a.pet_id}`;
    await syncFund(tx);
  });
}

/** An adoption counts only when the adopter and the rescuer have both confirmed it. */
async function confirm(tx: Tx, applicationId: string, side: 'adopter' | 'rescuer', from = ''): Promise<boolean> {
  const column = side === 'adopter' ? tx`adopter_confirmed_at` : tx`rescuer_confirmed_at`;
  const [a] = await tx<{ id: string; pet_id: string; both: boolean }[]>`
    update waivnest.applications set ${column} = coalesce(${column}, now()), ${side === 'rescuer' ? tx`rescuer_from = ${from}` : tx`adopter_from = ${from ? tx`array_append(adopter_from, ${from})` : tx`adopter_from`}`}
    where id = ${applicationId} and status = 'chosen' and exists (select 1 from waivnest.pets p where p.id = pet_id and p.review <> 'rejected')
    returning id, pet_id, (adopter_confirmed_at is not null and rescuer_confirmed_at is not null) as both`;
  if (!a) throw new Problem('This adoption cannot be confirmed yet. The rescuer has to choose this home first.');
  if (!a.both) return false;

  const [pet] = await tx<{ code: string; owner_id: string }[]>`
    update waivnest.pets set status = 'adopted', adopted_at = now() where id = ${a.pet_id} and status = 'chosen' returning code, owner_id`;
  if (!pet) return false;
  await tx`update waivnest.applications set status = 'adopted' where id = ${a.id}`;
  await tx`update waivnest.applications set status = 'declined' where pet_id = ${a.pet_id} and status = 'new'`;
  const [cover] = await tx<{ id: string; amount_sen: number }[]>`
    update waivnest.covers set status = 'used', closed_at = now() where pet_id = ${a.pet_id} and status = 'open' returning id, amount_sen`;
  // One adoption is paid once: by the fund, or by the donor who promised.
  const [promise] = cover ? [] : await promiseHome(tx, a.pet_id);
  const [trial] = await tx`select 1 from waivnest.trial_pairs where status = 'drawn' and closes_at > now() and ${a.pet_id} in (first_pet, second_pet)`;
  if (trial || (promise ? !promise.sample : cover && env.live)) await lookFirst(tx, a.id, pet.owner_id, !!trial);
  await write(tx, { kind: 'adopted', amount: cover?.amount_sen ?? promise?.amount_sen ?? 0, pet: pet.code, live: promise ? !promise.sample : env.live });
  if (cover) {
    const dueAt = env.live ? new Date(Date.now() + RULES.payoutHoldDays * DAY) : new Date();
    const [payout] = await tx<{ id: string }[]>`
      insert into waivnest.payouts (cover_id, pet_id, rescuer_id, amount_sen, live, due_at)
      values (${cover.id}, ${a.pet_id}, ${pet.owner_id}, ${cover.amount_sen}, ${env.live}, ${dueAt}) returning id`;
    if (!env.live) await settle(tx, payout!.id, 'TEST');
  }
  await syncFund(tx);
  return true;
}

/**
 * Real money never follows an adoption that looks wrong until a person has looked at it. The first
 * paid adoption of every rescuer is always looked at. After that, only the ones with a warning sign.
 */
async function lookFirst(tx: Tx, applicationId: string, ownerId: string, trial: boolean): Promise<void> {
  const [owner] = await tx<{ email: string }[]>`select email from waivnest.users where id = ${ownerId}`;
  const own = await contactKey(owner!.email);
  const [f] = await tx<{ first: boolean; own: boolean; donor: string | null; again: boolean; near: boolean; name: string; pet: string; contact_key: string }[]>`
    select a.name, p.name as pet, a.contact_key, a.contact_key = ${own} as own,
      (select r.contact from waivnest.promises r where r.pet_id = p.id and r.status = 'home') as donor,
      not exists (select 1 from waivnest.applications o join waivnest.pets q on q.id = o.pet_id where q.owner_id = ${ownerId} and o.id <> a.id and o.status = 'adopted' and o.looked_by is not null and not o.held) as first,
      a.contact_key <> '' and exists (select 1 from waivnest.applications o join waivnest.pets q on q.id = o.pet_id where q.owner_id = ${ownerId} and o.id <> a.id and o.status = 'adopted' and o.contact_key = a.contact_key) as again,
      a.rescuer_from <> '' and a.rescuer_from = any(a.adopter_from) as near
    from waivnest.applications a join waivnest.pets p on p.id = a.pet_id where a.id = ${applicationId}`;
  const signs = [
    trial && 'This pet is in the trial, where every adoption is checked', // the picked pet and the other one alike
    f!.first && 'First paid adoption from this rescuer',
    f!.own && 'The adopter gave the rescuer’s own contact',
    f!.donor && (await contactKey(f!.donor)) === f!.contact_key && 'The adopter and the donor gave the same contact',
    f!.again && 'The same person has adopted from this rescuer before',
    f!.near && 'The adopter and the rescuer used the same internet address',
  ].filter((s): s is string => !!s);
  if (!signs.length) return;
  await tx`update waivnest.applications set held = true, warnings = ${signs} where id = ${applicationId}`;
  await tell(tx, 'desk', `Check the adoption of ${f!.pet}`, [`${signs.join('. ')}.`, `Nothing moves on until you have decided: ${env.siteUrl}/admin`]);
}

/** Undoes an adoption that fell through or never happened, as long as the money has not moved. The pet goes back on the list. */
async function undo(tx: Tx, petId: string, review?: 'waiting'): Promise<void> {
  const [pet] = await tx<{ code: string }[]>`
    update waivnest.pets p set status = 'listed', adopted_at = null, review = ${review ?? tx`review`} where id = ${petId} and status = 'adopted'
      and not exists (select 1 from waivnest.payouts o where o.pet_id = p.id and o.status = 'paid')
      and not exists (select 1 from waivnest.promises r where r.pet_id = p.id and r.status in ('sent', 'asked', 'kept')) returning code`;
  if (!pet) throw new Problem('The fee has already been paid, so this can no longer be undone here. Write to us instead.');
  for (const r of await openPromises(tx, tx`p.id = ${petId}`, ['home', 'due', 'missed'])) await endPromise(tx, r);
  const [out] = await tx<{ amount_sen: number }[]>`update waivnest.payouts set status = 'cancelled' where pet_id = ${petId} and status = 'due' returning amount_sen`;
  if (out) await write(tx, { kind: 'payout_cancelled', amount: out.amount_sen, pet: pet.code, live: env.live });
  await tx`update waivnest.applications set status = 'declined', held = false where pet_id = ${petId} and status = 'adopted'`;
  await syncFund(tx);
}

export const cameBack = (ownerId: string, petId: string): Promise<void> =>
  withFund(async (tx) => {
    const [own] = await tx`select 1 from waivnest.pets where id = ${petId} and owner_id = ${ownerId} and not sample`;
    if (!own) throw new Problem('This pet belongs to another rescuer.');
    await undo(tx, petId);
  });

/** Can the adopter still say that the pet is not with them? Always in the first days, and after that for as long as the money has not moved. Expects `a` and `p`. */
export const canSayNo = (sql: Tx | ReturnType<typeof db>) => sql`(a.status = 'adopted' and not p.sample
  and not exists (select 1 from waivnest.payouts o where o.pet_id = p.id and o.status = 'paid')
  and not exists (select 1 from waivnest.promises r where r.pet_id = p.id and r.status in ('sent', 'asked', 'kept'))
  and (a.held or p.adopted_at > ${new Date(Date.now() - RULES.payoutHoldDays * DAY)}
    or exists (select 1 from waivnest.payouts o where o.pet_id = p.id and o.status = 'due')
    or exists (select 1 from waivnest.promises r where r.pet_id = p.id and r.status in ('home', 'due'))))`;

/** The adopter says the pet is not with them. That alone stops the money. */
export const notWithMe = (link: string): Promise<void> =>
  withFund(async (tx) => {
    const [a] = await tx<{ pet_id: string; pet: string; owner_id: string }[]>`select a.pet_id, p.name as pet, p.owner_id from waivnest.applications a join waivnest.pets p on p.id = a.pet_id
      where a.token = ${link} and ${canSayNo(tx)}`;
    if (!a) throw new Problem('This can no longer be undone here. Write to us instead.');
    await undo(tx, a.pet_id);
    await tell(tx, { user: a.owner_id }, `The adopter says ${a.pet} is not with them`, [`The adoption is undone, and ${a.pet} is on the list again. If this is wrong, talk to the adopter first.`]);
  });

/** What the desk found out about an adoption that was held. */
export const judge = (applicationId: string, real: boolean, deskId: string): Promise<void> =>
  withFund(async (tx) => {
    const [a] = await tx<{ pet_id: string }[]>`update waivnest.applications set held = false, looked_by = ${deskId} where id = ${applicationId} and held and status = 'adopted' returning pet_id`;
    if (!a) throw new Problem('This adoption has already been decided. Reload the page.');
    if (!real) await undo(tx, a.pet_id, 'waiting');
    await syncFund(tx);
  });

/** The desk decides about money. A rescuer who was wrong twice loses the payment page at once. */
export async function decidePayment(id: string, answer: 'paid' | 'unpaid'): Promise<string> {
  const { owner, wrong } = await decide(id, answer);
  if (answer === 'unpaid') return 'The donor is asked to pay.';
  if (wrong < RULES.maxWrong) return 'The promise is marked as paid.';
  await turnDownPayPage(owner);
  return `The promise is marked as paid. This rescuer was wrong ${wrong} times, so the payment page is taken down.`;
}

/** The rescuer's own answer about a promise. It can be the one that shows they were wrong twice. */
export async function rescuerAnswers(ownerId: string, id: string, answer: Answer): Promise<string> {
  const before = await wrongs(db(), ownerId), text = await answerPromise(ownerId, id, answer), after = await wrongs(db(), ownerId);
  if (after === before || after < RULES.maxWrong) return text;
  await turnDownPayPage(ownerId);
  return `The fee is marked as received. You have now said ${after} times that money had not arrived when it had, so your payment page is taken down.`;
}

export const confirmAsRescuer = (ownerId: string, applicationId: string, from = ''): Promise<boolean> =>
  withFund(async (tx) => {
    const [own] = await tx`select 1 from waivnest.applications a join waivnest.pets p on p.id = a.pet_id where a.id = ${applicationId} and p.owner_id = ${ownerId}`;
    if (!own) throw new Problem('This adoption belongs to another rescuer.');
    return confirm(tx, applicationId, 'rescuer', from);
  });

export const confirmAsAdopter = (link: string, from = ''): Promise<boolean> =>
  withFund(async (tx) => {
    const [a] = await tx<{ id: string }[]>`select id from waivnest.applications where token = ${link}`;
    if (!a) throw new Problem('This link is not valid.');
    return confirm(tx, a.id, 'adopter', from);
  });

/** Records a payout and matches it to the gifts that paid for it: gifts for this pet first, then the oldest, and money kept for another pet last. */
async function settle(tx: Tx, payoutId: string, reference: string): Promise<void> {
  const [p] = await tx<{ amount_sen: number; pet_id: string; code: string; due_at: Date }[]>`
    select o.amount_sen, o.pet_id, p.code, o.due_at from waivnest.payouts o join waivnest.pets p on p.id = o.pet_id
    where o.id = ${payoutId} and o.status = 'due' for update of o`;
  if (!p) throw new Problem('This payout has already been recorded.');
  if (env.live) {
    if (p.due_at > new Date()) throw new Problem('This payout is still inside its holding period.');
    const [stop] = await tx<{ held: boolean; known: boolean }[]>`select u.identity_at is not null as known, exists (select 1 from waivnest.applications a where a.pet_id = p.id and a.status = 'adopted' and a.held) as held
      from waivnest.pets p join waivnest.users u on u.id = p.owner_id where p.id = ${p.pet_id}`;
    if (!stop!.known) throw new Problem('Check who this rescuer is before you pay them.');
    if (stop!.held) throw new Problem('Decide first whether this adoption is real. It is on this desk under Adoptions to check.');
  }
  if ((await balance(tx)) < p.amount_sen) {
    if (!env.live) return; // stays due, first in line for the next gift
    throw new Problem('The fund does not hold enough for this payout yet. It is first in line for the next gift.');
  }
  let left = p.amount_sen;
  const gifts = await tx<{ id: string; free: number }[]>`
    select g.id, g.amount_sen - g.used_sen - g.refunded_sen as free from waivnest.gifts g
    where g.status = 'received' and g.used_sen + g.refunded_sen < g.amount_sen
    order by (g.pet_id = ${p.pet_id}) desc nulls last, exists (
      select 1 from waivnest.named_money n join waivnest.pets o on o.id = n.pet_id
      where n.pet_id = g.pet_id and o.status in ('listed', 'chosen') and o.review <> 'rejected'
    ), g.received_at, g.id for update of g`;
  for (const g of gifts) {
    if (left === 0) break;
    const part = Math.min(left, g.free);
    await tx`update waivnest.gifts set used_sen = used_sen + ${part} where id = ${g.id}`;
    await tx`insert into waivnest.gift_uses (gift_id, payout_id, amount_sen) values (${g.id}, ${payoutId}, ${part})`;
    left -= part;
  }
  if (left > 0) throw new Error(`payout ${payoutId}: gifts do not add up to the balance`);
  await tx`update waivnest.payouts set status = 'paid', paid_at = now(), reference = ${reference} where id = ${payoutId}`;
  await write(tx, { kind: 'payout', amount: p.amount_sen, change: -p.amount_sen, pet: p.code, ref: reference, live: env.live });
}

export const recordPayout = (payoutId: string, reference: string): Promise<void> => withFund((tx) => settle(tx, payoutId, reference));

/** Shows a checked listing to everyone. It can get a cover straight away. */
export const approve = (petId: string): Promise<void> =>
  withFund(async (tx) => {
    const [ok] = await tx<{ yes: boolean }[]>`select (p.sample or p.fee_sen = 0 or ${DIRECT(tx)} or (${env.live} and u.identity_at is not null)) as yes from waivnest.pets p join waivnest.users u on u.id = p.owner_id where p.id = ${petId}`;
    if (!ok?.yes) throw new Problem(env.live ? 'Check who this rescuer is first.' : 'Check this rescuer’s payment page first. Until then a donor could give only test money for this pet.');
    await tx`update waivnest.pets set review = 'approved' where id = ${petId} and status <> 'withdrawn'`;
    await syncFund(tx);
  });

/** Takes a listing down. Any cover on it ends, so the money can cover another pet. */
export const turnDown = (petId: string): Promise<void> =>
  withFund(async (tx) => {
    const [pet] = await tx<{ code: string }[]>`update waivnest.pets set review = 'rejected' where id = ${petId} and status in ('listed', 'chosen') returning code`;
    if (!pet) throw new Problem('This listing can no longer be turned down.');
    const [cover] = await tx<{ amount_sen: number }[]>`update waivnest.covers set status = 'expired', closed_at = now() where pet_id = ${petId} and status = 'open' returning amount_sen`;
    if (cover) await write(tx, { kind: 'cover_expired', amount: cover.amount_sen, pet: pet.code, live: env.live });
    for (const p of await openPromises(tx, tx`p.id = ${petId}`)) await endPromise(tx, p);
    await syncFund(tx);
  });

/**
 * Lets donors pay a rescuer on the rescuer's own payment page, once a person has checked it.
 * From then on the fund leaves this rescuer's pets alone.
 */
export interface Proof { by: string; proof: string; lookedAt: string; reached: string }

/** Writes down how a person made sure who this rescuer is. Without it no payment page is approved and no payout is recorded. */
async function identity(tx: Tx, userId: string, p: Proof): Promise<void> {
  await tx`insert into waivnest.identity_checks (user_id, checked_by, proof, looked_at, reached) values (${userId}, ${p.by}, ${p.proof}, ${p.lookedAt}, ${p.reached})`;
  await tx`update waivnest.users set identity_at = now() where id = ${userId}`;
}
export const checkIdentity = (userId: string, p: Proof): Promise<void> => withFund(async (tx) => { await identity(tx, userId, p); await syncFund(tx); });

export const approvePayPage = (userId: string, seen: { url: string; name: string }, proof: Proof): Promise<void> =>
  withFund(async (tx) => {
    await identity(tx, userId, proof);
    const [user] = await tx`update waivnest.users set pay_checked_at = now() where id = ${userId} and pay_url <> '' and pay_url = ${seen.url} and pay_name = ${seen.name} and pay_checked_at is null returning id`;
    if (!user) throw new Problem('This payment page was changed or answered after you opened this desk. Reload and check it again.');
    await tx`update waivnest.promises r set due_at = ${new Date(Date.now() + RULES.promiseDueDays * DAY)} from waivnest.pets p where p.id = r.pet_id and p.owner_id = ${userId} and r.status = 'due'`;
    const covers = await tx<{ amount_sen: number; code: string }[]>`update waivnest.covers c set status = 'expired', closed_at = now() from waivnest.pets p
      where p.id = c.pet_id and p.owner_id = ${userId} and c.status = 'open' returning c.amount_sen, p.code`;
    for (const c of covers) await write(tx, { kind: 'cover_expired', amount: c.amount_sen, pet: c.code, live: env.live });
    await syncFund(tx);
  });

/** Refuses a payment page, or takes down one that was checked before. Donors who have not paid owe nothing. */
export const turnDownPayPage = (userId: string): Promise<void> =>
  withFund(async (tx) => {
    await tx`update waivnest.users set pay_url = '', pay_name = '', pay_checked_at = null, identity_at = null where id = ${userId}`;
    await dropNew(tx, tx`p.owner_id = ${userId}`);
    await tx`update waivnest.promises r set status = 'ended', from_key = '', closed_at = now() from waivnest.pets p where p.id = r.pet_id and r.status = 'draw' and p.owner_id = ${userId}`;
    for (const p of await openPromises(tx, tx`p.owner_id = ${userId}`, ['open', 'home', 'due', 'missed'])) await endPromise(tx, p);
  });

/** Used when an adoption falls through inside the holding period. */
export const cancelPayout = (payoutId: string): Promise<void> =>
  withFund(async (tx) => {
    const [p] = await tx<{ pet_id: string }[]>`select pet_id from waivnest.payouts where id = ${payoutId} and status = 'due' for update`;
    if (!p) throw new Problem('Only a payout that is still due can be cancelled.');
    await undo(tx, p.pet_id);
  });

/** Test site only, sample pets only: plays the two endings a cover can have. */
export async function playEnding(petId: string, ending: 'adopted' | 'expired'): Promise<void> {
  if (env.live) throw new Problem('This is only available on the test site.');
  await withFund(async (tx) => {
    const [pet] = await tx`select 1 from waivnest.pets p where p.id = ${petId} and p.sample and p.status = 'listed'
      and (exists (select 1 from waivnest.covers c where c.pet_id = p.id and c.status = 'open') or exists (select 1 from waivnest.promises r where r.pet_id = p.id and r.status = 'open'))`;
    if (!pet) throw new Problem('This pet has no open cover or promise right now.');
    if (ending === 'expired') {
      await tx`update waivnest.promises set expires_at = now() where pet_id = ${petId} and status = 'open'`;
      await tx`update waivnest.covers set expires_at = now() where pet_id = ${petId} and status = 'open'`;
      await syncFund(tx);
      return;
    }
    const [a] = await tx<{ id: string }[]>`
      insert into waivnest.applications (token, pet_id, name, contact, home, status, adopter_confirmed_at)
      values (${token()}, ${petId}, 'Test adopter', 'none', 'house', 'chosen', now()) returning id`;
    await tx`update waivnest.pets set status = 'chosen' where id = ${petId}`;
    await confirm(tx, a!.id, 'rescuer');
  });
}

/** After a new model is installed, every pet that is still waiting gets a fresh estimate. */
async function rescore(tx: Tx): Promise<void> {
  const pets = await tx<(Omit<PetFacts, 'storyLength'> & { id: string; story: string })[]>`
    select id, species, age_months as "ageMonths", sex, size, coat, mixed, health, vaccinated, dewormed, sterilised, fee_sen as "feeSen", photo_count as "photoCount", story
    from waivnest.pets where model_version <> ${model.version} and status in ('listed', 'chosen')`;
  for (const { id, story, ...rest } of pets) {
    const pet = { ...rest, storyLength: story.length };
    const o = outlook(pet);
    await tx`update waivnest.pets set p30 = ${o.home30}, p30_covered = ${coveredChance(pet)}, p100 = ${o.wait100}, model_version = ${model.version} where id = ${id}`;
  }
  await tx`insert into waivnest.settings (key, value) values ('model', ${model.version}) on conflict (key) do update set value = excluded.value`;
}

/** Daily upkeep: covers, waiting test payouts, sample pets, and deleting personal details no longer needed. */
export async function upkeep(): Promise<void> {
  await withFund(async (tx) => {
    await rescore(tx);
    if (!env.live) {
      await tx`update waivnest.pets set status = 'listed', adopted_at = null
        where sample and status = 'adopted' and adopted_at < now() - make_interval(mins => ${RULES.testRelistMinutes})`;
      const ended = await tx<{ code: string; amount_sen: number }[]>`
        update waivnest.covers c set status = 'expired', closed_at = now() from waivnest.pets p
        where p.id = c.pet_id and p.sample and p.status = 'listed' and c.status = 'open' and c.opened_at < now() - make_interval(hours => ${RULES.testCoverHours}) returning p.code, c.amount_sen`;
      for (const e of ended) await write(tx, { kind: 'cover_expired', amount: e.amount_sen, pet: e.code, live: false });
      const waiting = await tx<{ id: string }[]>`select id from waivnest.payouts where status = 'due' order by due_at limit 50`;
      for (const w of waiting) await settle(tx, w.id, 'TEST');
    }
    await syncFund(tx);
    await tx`update waivnest.applications set status = 'declined' where status = 'new' and created_at < now() - interval '180 days'`;
    await tx`update waivnest.applications set name = 'Removed', contact = 'Removed', message = ''
      where status in ('adopted', 'declined', 'withdrawn') and not held and created_at < now() - interval '90 days' and contact <> 'Removed'`;
    // A scrambled contact is kept for a year, only to notice the same person adopting again and again.
    await tx`update waivnest.applications set adopter_from = '{}', rescuer_from = '' where created_at < now() - interval '90 days' and not held and (adopter_from <> '{}' or rescuer_from <> '')`;
    await tx`update waivnest.applications set contact_key = '' where contact_key <> '' and created_at < now() - interval '1 year'`;
    await tx`delete from waivnest.mail_links where expires_at < now()`;
    await tx`delete from waivnest.mails where tries >= 5 or created_at < now() - interval '3 days'`;
    await tx`delete from waivnest.photos f where created_at < now() - interval '1 day' and not exists (select 1 from waivnest.pets p where f.id = any(p.photo_ids))`;
    await tx`update waivnest.promises set donor_name = 'Removed', contact = 'Removed', receipt = '', earlier_receipts = '{}' where coalesce(closed_at, due_at, created_at) < now() - interval '90 days' and status in ('ended', 'kept', 'missed') and contact <> 'Removed'`;
    await tx`update waivnest.gifts set status = 'failed' where status = 'pending' and created_at < now() - interval '2 days'`;
    await tx`delete from waivnest.sessions where expires_at < now()`;
    await tx`delete from waivnest.rate_limits where slot < ${Math.floor(Date.now() / 1000) - 172_800}`;
    await tx`delete from waivnest.messages where handled and created_at < now() - interval '90 days'`;
  });
}

/** Keeps the fund current even if the daily job is late. Cheap when nothing is due. */
export async function freshen(): Promise<void> {
  const rows = await db()<{ key: string; value: string }[]>`select key, value from waivnest.settings where key in ('synced_at', 'model')`;
  const now = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const [over] = env.live ? [] : await db()`
    select 1 from waivnest.pets p left join waivnest.covers c on c.pet_id = p.id and c.status = 'open'
    where p.sample and ((p.status = 'adopted' and p.adopted_at < now() - make_interval(mins => ${RULES.testRelistMinutes}))
      or (p.status = 'listed' and (c.opened_at < now() - make_interval(hours => ${RULES.testCoverHours})
        or exists (select 1 from waivnest.promises r where r.pet_id = p.id and r.status = 'open' and r.created_at < now() - make_interval(hours => ${RULES.testCoverHours}))))) limit 1`;
  if (over || now.model !== model.version || !(Date.now() - Date.parse(now.synced_at ?? '') < 3_600_000)) await upkeep();
}
