import 'server-only';
import { DAY } from './dates';
import { roundAt, timeOf, BEACON } from './draw';
import { db, withFund, type Tx } from './db';
import { env } from './env';
import { write } from './ledger';
import { queueMail, tell } from './mail';
import { rm } from './money';
import { Problem } from './problem';
import { RULES } from './rules';
import { token } from './tokens';

/**
 * Fees paid without the fund. A donor promises one pet's fee, pays nothing until the pet has gone
 * home, and then pays the rescuer on the rescuer's own payment page. Waivnest never holds this
 * money: it keeps the promise, tells each side what is next, and writes down what the rescuer says.
 */
type Sql = Tx | ReturnType<typeof db>;

/** Is this rescuer paid directly? Expects the rescuer as `u`. */
export const DIRECT = (sql: Sql) => sql`(u.pay_checked_at is not null and u.pay_url <> '')`;

/** Still running. A rescuer can have only a few of these at a time. A missed one does not count, or donors who never pay could lock an honest rescuer out. */
const RUNNING = ['draw', 'open', 'home', 'due', 'sent', 'asked'];
export interface OpenPromise { id: string; code: string; amount_sen: number; pet: string; sample: boolean }

/**
 * Is this pet kept out of ordinary covers and promises by the trial? Yes while its pair waits for a
 * donor or the draw, and for 30 days when the other pet was picked. Expects the pet as `p`.
 */
export const HELD_BACK = (sql: Sql) => sql`exists (select 1 from waivnest.trial_pairs t where p.id in (t.first_pet, t.second_pet)
  and (t.status in ('open', 'sealed') or (t.status = 'drawn' and t.closes_at > now() and p.id <> case when t.picked = 1 then t.first_pet else t.second_pet end)))`;

const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const letters = (n: number): string => Array.from(crypto.getRandomValues(new Uint32Array(n)), (v) => alphabet[v % alphabet.length]).join('');

/** The part of the fee a donor promises. The limit is the same as the fund's. */
export const promised = (feeSen: number): number => Math.min(feeSen, RULES.maxCoverSen);

/** Why this rescuer cannot take another promise now, or null. Example pets have no limit. */
async function full(tx: Tx, petId: string): Promise<string | null> {
  const [r] = await tx<{ n: number; stuck: boolean }[]>`select count(*)::int as n, coalesce(bool_or(r.status = 'asked'), false) as stuck from waivnest.promises r join waivnest.pets p on p.id = r.pet_id
    where p.owner_id = (select owner_id from waivnest.pets where id = ${petId}) and r.status in ${tx(RUNNING)} and not p.sample`;
  if (r!.stuck) return 'We are looking into a payment to this rescuer, so new promises are paused. Choose another pet for now.';
  if (r!.n >= RULES.maxOpenPerRescuer) return 'This rescuer already has as many promises as one rescuer can have at a time. Choose another pet, or come back when one is settled.';
  return null;
}

/** Counts only promises the donor has answered for, so nobody can use up somebody else's by typing their number. */
async function tooMany(tx: Tx, contact: string): Promise<string | null> {
  const [mine] = await tx<{ n: number }[]>`select count(*)::int as n from waivnest.promises r join waivnest.pets p on p.id = r.pet_id where r.contact = ${contact} and r.status in ('draw', 'open', 'home', 'due', 'asked', 'missed') and not p.sample`;
  return mine!.n >= RULES.maxOpenPromises ? `You have ${mine!.n} promises waiting. Keep one of them before you make another.` : null;
}

/**
 * Records a promise. For a real pet it counts for nothing until the donor has answered a message
 * sent to the contact they gave, so a joke neither holds a pet nor reaches the ledger. Nobody is
 * refused because of unanswered promises. One visitor, or one contact, can have only one per pet.
 */
export const makePromise = (input: { petId: string; name: string; contact: string; from?: string }): Promise<string> =>
  withFund(async (tx) => {
    const [pet] = await tx<{ name: string; fee_sen: number; sample: boolean; taken: boolean; owner_id: string; rescuer: string }[]>`
      select p.name, p.fee_sen, p.sample, p.owner_id, u.name as rescuer, exists (select 1 from waivnest.promises r where r.pet_id = p.id and r.status = 'open') as taken
      from waivnest.pets p join waivnest.users u on u.id = p.owner_id
      where p.id = ${input.petId} and p.status in ('listed', 'chosen') and p.review = 'approved' and p.fee_sen > 0 and ${DIRECT(tx)} and not ${HELD_BACK(tx)} and (${!env.live} or not p.sample) for update of p`;
    if (!pet) throw new Problem('This pet does not need a promise any more. Reload the page to see the latest.');
    if (pet.taken) throw new Problem(`Somebody has already promised ${pet.name}’s fee.`);
    if (!pet.sample) {
      const no = (await tooMany(tx, input.contact)) ?? (await full(tx, input.petId));
      if (no) throw new Problem(no);
      await dropNew(tx, tx`p.id = ${input.petId} and (r.contact = ${input.contact} or (r.from_key <> '' and r.from_key = ${input.from ?? ''}))`);
    }
    const check = token(), sum = promised(pet.fee_sen);
    const [row] = await tx<{ id: string; token: string }[]>`
      insert into waivnest.promises (token, code, check_token, pet_id, amount_sen, donor_name, contact, from_key, status, expires_at)
      values (${token()}, ${`WN-${letters(6)}`}, ${check}, ${input.petId}, ${sum}, ${input.name}, ${input.contact}, ${input.from ?? ''}, 'new', ${new Date(Date.now() + RULES.answerDays * DAY)}) returning id, token`;
    if (pet.sample) await start(tx, row!.id);
    else {
      await tell(tx, { user: pet.owner_id }, `${input.name} wants to promise ${pet.name}'s fee`, [`${input.name} wants to pay you ${rm(sum)} when ${pet.name} goes home.`, `The promise starts once they answer. Send them the message on your page within ${RULES.answerDays} days: ${env.siteUrl}/desk/${input.petId}`]);
      await queueMail(tx, input.contact, `Confirm your promise for ${pet.name}`, [`Somebody gave this email to promise ${rm(sum)} for ${pet.name}, cared for by ${pet.rescuer}.`, `If it was you, open this link and confirm: ${env.siteUrl}/promise/confirm/${check}`, 'There is nothing to pay now. If it was not you, delete this email and nothing happens.'], 'asked');
    }
    return row!.token;
  });

/**
 * One promised fee for two pets of the trial. The donor does not choose: after they have answered the
 * message, a public random number picks the pet. Until then the promise is noted under the first pet.
 */
export const makePairPromise = (input: { pair: string; name: string; contact: string; from?: string }): Promise<string> =>
  withFund(async (tx) => {
    const [t] = await tx<{ id: string; first_pet: string; first: string; second: string; sum: number; owner_id: string; rescuer: string }[]>`
      select t.id, t.first_pet, a.name as first, b.name as second, greatest(a.fee_sen, b.fee_sen) as sum, t.owner_id, u.name as rescuer
      from waivnest.trial_pairs t join waivnest.pets a on a.id = t.first_pet join waivnest.pets b on b.id = t.second_pet join waivnest.users u on u.id = t.owner_id
      where t.code = ${input.pair} and t.status = 'open' and a.status = 'listed' and b.status = 'listed' and a.review = 'approved' and b.review = 'approved' and ${DIRECT(tx)} for update of t`;
    if (!t) throw new Problem('This pair does not need a promise any more. Reload the page to see the latest.');
    const no = (await tooMany(tx, input.contact)) ?? (await full(tx, t.first_pet));
    if (no) throw new Problem(no);
    await dropNew(tx, tx`r.pair_id = ${t.id} and (r.contact = ${input.contact} or (r.from_key <> '' and r.from_key = ${input.from ?? ''}))`);
    const check = token(), sum = promised(t.sum), names = `${t.first} or ${t.second}`;
    const [row] = await tx<{ token: string }[]>`
      insert into waivnest.promises (token, code, check_token, pet_id, pair_id, amount_sen, donor_name, contact, from_key, status, expires_at)
      values (${token()}, ${`WN-${letters(6)}`}, ${check}, ${t.first_pet}, ${t.id}, ${sum}, ${input.name}, ${input.contact}, ${input.from ?? ''}, 'new', ${new Date(Date.now() + RULES.answerDays * DAY)}) returning token`;
    await tell(tx, { user: t.owner_id }, `${input.name} wants to promise a fee for ${names}`, [`${input.name} wants to pay the fee of ${names}. A draw picks which one.`, `It starts once they answer. Send them the message on your page within ${RULES.answerDays} days: ${env.siteUrl}/desk/${t.first_pet}`]);
    await queueMail(tx, input.contact, `Confirm your promise for ${names}`, [`Somebody gave this email to promise up to ${rm(sum)} for ${names}, cared for by ${t.rescuer}. A draw picks which pet gets it.`, `If it was you, open this link and confirm: ${env.siteUrl}/promise/confirm/${check}`, 'There is nothing to pay now. If it was not you, delete this email and nothing happens.'], 'asked');
    return row!.token;
  });

/** Writes down which public random number will decide, before anybody can know it. */
async function seal(tx: Tx, promiseId: string, pairId: string): Promise<void> {
  const round = roundAt(Date.now()) + 1 + Math.ceil(RULES.drawWait / BEACON.every);
  const [t] = await tx<{ code: string; pet: string }[]>`update waivnest.trial_pairs t set status = 'sealed', round = ${round}, draw_at = ${new Date(timeOf(round))} from waivnest.pets p where p.id = t.first_pet and t.id = ${pairId} and t.status = 'open' returning t.code, p.code as pet`;
  if (!t) throw new Problem('This pair does not need your promise any more. You owe nothing.');
  await tx`update waivnest.promises set status = 'draw', from_key = '' where id = ${promiseId}`;
  await dropNew(tx, tx`r.pair_id = ${pairId}`);
  await write(tx, { kind: 'trial_sealed', pet: t.pet, ref: `${t.code} number ${round}`, live: true });
}

/** From here on the promise counts: the pet is held for this donor and the ledger shows it. */
async function start(tx: Tx, id: string): Promise<void> {
  const [p] = await tx<(OpenPromise & { pet_id: string })[]>`
    update waivnest.promises r set status = 'open', from_key = '', expires_at = ${new Date(Date.now() + RULES.coverDays * DAY)} from waivnest.pets p
    where p.id = r.pet_id and r.id = ${id} and r.status = 'new' returning r.id, r.code, r.amount_sen, r.pet_id, p.code as pet, p.sample`;
  if (!p) throw new Problem('This promise can no longer be confirmed.');
  await dropNew(tx, tx`p.id = ${p.pet_id}`);
  await write(tx, { kind: 'promise_made', amount: p.amount_sen, pet: p.pet, ref: p.code, live: !p.sample });
}

/** The donor opened the link that was sent to their own phone or mailbox. Returns their private page. */
export const answerCheck = (check: string): Promise<string> =>
  withFund(async (tx) => {
    const [r] = await tx<{ id: string; token: string; status: string; pet_id: string; pair_id: string | null; contact: string; free: boolean; name: string }[]>`
      select r.id, r.token, r.status, r.pet_id, r.pair_id, r.contact, p.name, p.status in ('listed', 'chosen') and p.review = 'approved' and ${DIRECT(tx)} and r.expires_at > now()
        and not exists (select 1 from waivnest.promises o where o.pet_id = p.id and o.status = 'open')
        and (case when r.pair_id is null then not ${HELD_BACK(tx)} else exists (select 1 from waivnest.trial_pairs t join waivnest.pets b on b.id = t.second_pet where t.id = r.pair_id and t.status = 'open' and p.status = 'listed' and b.status = 'listed' and b.review = 'approved') end) as free
      from waivnest.promises r join waivnest.pets p on p.id = r.pet_id join waivnest.users u on u.id = p.owner_id where r.check_token = ${check} for update of r, p`;
    if (!r) throw new Problem('This link is not valid.');
    if (r.status !== 'new' && r.status !== 'ended') return r.token; // pressed twice
    if (r.status === 'ended' || !r.free) throw new Problem(`${r.pair_id ? 'This pair' : r.name} does not need your promise any more. You owe nothing.`);
    const no = (await tooMany(tx, r.contact)) ?? (await full(tx, r.pet_id));
    if (no) throw new Problem(no);
    if (r.pair_id) await seal(tx, r.id, r.pair_id);
    else await start(tx, r.id);
    return r.token;
  });

/** Promises nobody has answered for. They were never in the ledger, so they leave no line there. */
export const dropNew = (tx: Tx, where: ReturnType<Tx>) => tx`
  update waivnest.promises r set status = 'ended', from_key = '', closed_at = now() from waivnest.pets p where p.id = r.pet_id and r.status = 'new' and ${where}`;

export async function endPromise(tx: Tx, p: OpenPromise): Promise<void> {
  await tx`update waivnest.promises set status = 'ended', closed_at = now() where id = ${p.id}`;
  await write(tx, { kind: 'promise_ended', amount: p.amount_sen, pet: p.pet, ref: p.code, live: !p.sample });
}

/**
 * The pet has gone home. For a real pet the donor waits as long as the fund would, in case the pet
 * comes back or the adoption turns out to be false. An example pet's fee is owed at once.
 */
export const promiseHome = (tx: Tx, petId: string) => tx<{ amount_sen: number; sample: boolean }[]>`
  update waivnest.promises r set status = case when p.sample then 'due' else 'home' end,
    pay_from = case when p.sample then now() else ${new Date(Date.now() + RULES.payoutHoldDays * DAY)} end,
    due_at = case when p.sample then ${new Date(Date.now() + RULES.promiseDueDays * DAY)}::timestamptz end from waivnest.pets p
  where p.id = r.pet_id and r.pet_id = ${petId} and r.status = 'open' returning r.amount_sen, p.sample`;

/**
 * Ends promises that ran out, gives a chosen home a little longer, and marks fees that were not paid in time.
 * The clock stops while a payment page is being checked again, because the donor cannot pay then.
 */
export async function tidyPromises(tx: Tx): Promise<void> {
  await dropNew(tx, tx`(r.expires_at <= now() or p.status not in ('listed', 'chosen') or p.review <> 'approved')`);
  const over = await tx<(OpenPromise & { chosen: boolean; extended: boolean })[]>`
    select r.id, r.code, r.amount_sen, r.extended, p.code as pet, p.sample, p.status = 'chosen' as chosen from waivnest.promises r join waivnest.pets p on p.id = r.pet_id
    where r.status = 'open' and (r.expires_at <= now() or (p.sample and p.status = 'listed' and r.created_at < now() - make_interval(hours => ${RULES.testCoverHours})))`;
  for (const p of over) {
    if (p.chosen && !p.extended) await tx`update waivnest.promises set extended = true, expires_at = ${new Date(Date.now() + RULES.extensionDays * DAY)} where id = ${p.id}`;
    else await endPromise(tx, p);
  }
  const late = await tx<OpenPromise[]>`
    update waivnest.promises r set status = 'missed', closed_at = now() from waivnest.pets p join waivnest.users u on u.id = p.owner_id
    where p.id = r.pet_id and r.status = 'due' and r.due_at <= now() and ${DIRECT(tx)} returning r.id, r.code, r.amount_sen, p.code as pet, p.sample`;
  const ready = await tx<{ token: string; contact: string; donor_name: string; amount_sen: number; pet: string; rescuer: string }[]>`
    update waivnest.promises r set status = 'due', due_at = ${new Date(Date.now() + RULES.promiseDueDays * DAY)} from waivnest.pets p join waivnest.users u on u.id = p.owner_id
    where p.id = r.pet_id and r.status = 'home' and r.pay_from <= now() and ${DIRECT(tx)}
      and not exists (select 1 from waivnest.applications a where a.pet_id = p.id and a.status = 'adopted' and a.held)
    returning r.token, r.contact, r.donor_name, r.amount_sen, p.name as pet, u.name as rescuer`;
  for (const p of ready) await queueMail(tx, p.contact, `${p.pet} is home. Your promise is due`, [`Hello ${p.donor_name}, ${p.pet} went home ${RULES.payoutHoldDays} days ago and is still there.`, `Please pay ${p.rescuer} the ${rm(p.amount_sen)} you promised within ${RULES.promiseDueDays} days. Pay only from your private page: ${env.siteUrl}/promise/${p.token}`]);
  // A rescuer who does not answer about the money cannot keep the donor waiting.
  const silent = await tx`update waivnest.promises set status = 'asked' where status = 'sent' and sent_at <= ${new Date(Date.now() - RULES.moneyDays * DAY)} returning id`;
  if (silent.length) await tell(tx, 'desk', 'A payment needs your decision', [`A rescuer has not said whether a payment arrived. Look at it here: ${env.siteUrl}/admin`]);
  for (const p of late) await write(tx, { kind: 'promise_missed', amount: p.amount_sen, pet: p.pet, ref: p.code, live: !p.sample });
}

async function kept(tx: Tx, p: OpenPromise): Promise<void> {
  await tx`update waivnest.promises set status = 'kept', closed_at = now() where id = ${p.id}`;
  await write(tx, { kind: 'promise_kept', amount: p.amount_sen, pet: p.pet, ref: p.code, live: !p.sample });
}

export const takeBack = (link: string): Promise<void> =>
  withFund(async (tx) => {
    if ((await dropNew(tx, tx`r.token = ${link}`)).count) return;
    const [p] = await tx<OpenPromise[]>`select r.id, r.code, r.amount_sen, p.code as pet, p.sample from waivnest.promises r join waivnest.pets p on p.id = r.pet_id where r.token = ${link} and r.status = 'open' for update of r`;
    if (!p) throw new Problem('This promise can no longer be taken back. Reload the page to see the latest.');
    await endPromise(tx, p);
  });

/** The donor says the money is on its way, with the number on their receipt. Only the rescuer, or a person at the desk, can say that it arrived. */
export const saidPaid = (link: string, receipt: string): Promise<void> =>
  withFund(async (tx) => {
    const [p] = await tx<(OpenPromise & { owner_id: string; pet_id: string; name: string })[]>`
      select r.id, r.code, r.amount_sen, p.code as pet, p.sample, p.owner_id, p.id as pet_id, p.name from waivnest.promises r join waivnest.pets p on p.id = r.pet_id
      where r.token = ${link} and r.status in ('due', 'missed') for update of r`;
    if (!p) throw new Problem('This page is out of date. Reload it to see the latest.');
    if (p.sample) { await kept(tx, p); return; } // nobody is behind an example rescuer, so the answer comes at once
    if (!/^[\w ./:#-]{4,60}$/.test(receipt)) throw new Problem('Enter the number on your receipt, 4 to 60 characters. It is how we can check if the rescuer does not find the money.');
    await tx`update waivnest.promises set status = 'sent', closed_at = null, sent_at = now(), earlier_receipts = case when receipt in ('', ${receipt}) then earlier_receipts else array_append(earlier_receipts, receipt) end, receipt = ${receipt}, denied_at = null, decided = '' where id = ${p.id}`;
    await tell(tx, { user: p.owner_id }, `${rm(p.amount_sen)} for ${p.name} is on its way`, [`The donor says it is paid, with the reference ${p.code} and the receipt number ${receipt}.`, `Look for it in your account and answer within ${RULES.moneyDays} days: ${env.siteUrl}/desk/${p.pet_id}`]);
  });

/** The rescuer says nothing arrived and the donor says they paid. A person at the fund desk decides. */
export const askToLook = (link: string): Promise<void> =>
  withFund(async (tx) => {
    const [p] = await tx`update waivnest.promises set status = 'asked' where token = ${link} and status in ('due', 'missed') and denied_at is not null and receipt <> '' and decided = '' returning id`;
    if (!p) throw new Problem('This page is out of date. Reload it to see the latest.');
    await tell(tx, 'desk', 'A payment needs your decision', [`A donor and a rescuer disagree about a payment. Look at it here: ${env.siteUrl}/admin`]);
  });

/** The desk has compared the donor's receipt with the rescuer's account. A rescuer who was wrong twice loses the payment page. */
export const decide = (id: string, answer: 'paid' | 'unpaid'): Promise<{ owner: string; wrong: number }> =>
  withFund(async (tx) => {
    const [p] = await tx<(OpenPromise & { owner_id: string; contact: string; token: string; name: string })[]>`
      select r.id, r.code, r.amount_sen, r.contact, r.token, p.code as pet, p.sample, p.owner_id, p.name from waivnest.promises r join waivnest.pets p on p.id = r.pet_id where r.id = ${id} and r.status = 'asked' for update of r`;
    if (!p) throw new Problem('This has already been decided. Reload the page.');
    await tx`update waivnest.promises set decided = ${answer} where id = ${id}`;
    if (answer === 'paid') await kept(tx, p);
    else await tx`update waivnest.promises set status = 'due', due_at = ${new Date(Date.now() + RULES.promiseDueDays * DAY)} where id = ${id}`;
    await queueMail(tx, p.contact, `We looked into your payment for ${p.name}`, [answer === 'paid' ? 'Your payment arrived, and your promise is kept. Thank you.' : `The rescuer’s account does not show the ${rm(p.amount_sen)}. Ask your bank where it went. Your page has the details: ${env.siteUrl}/promise/${p.token}`]);
    return { owner: p.owner_id, wrong: await wrongs(tx, p.owner_id) };
  });

/** How often this rescuer said that money had not arrived when it had. */
export async function wrongs(sql: Sql, ownerId: string): Promise<number> {
  const [w] = await sql<{ n: number }[]>`select count(*)::int as n from waivnest.promises r join waivnest.pets p on p.id = r.pet_id where p.owner_id = ${ownerId} and r.decided = 'paid'`;
  return w!.n;
}

export type Answer = 'received' | 'not-received' | 'decline';

/** What the rescuer can say about a promise for their own pet. */
export const answerPromise = (ownerId: string, id: string, answer: Answer): Promise<string> =>
  withFund(async (tx) => {
    const [p] = await tx<(OpenPromise & { status: string; denied_at: Date | null; contact: string; token: string; name: string })[]>`
      select r.id, r.code, r.amount_sen, r.status, r.denied_at, r.contact, r.token, p.name, p.code as pet, p.sample from waivnest.promises r join waivnest.pets p on p.id = r.pet_id
      where r.id = ${id} and p.owner_id = ${ownerId} for update of r, p`;
    const can: Record<Answer, string[]> = { received: ['due', 'sent', 'asked', 'missed'], 'not-received': ['sent'], decline: ['new', 'open'] };
    if (!p || !can[answer].includes(p.status)) throw new Problem('This promise has already changed. Reload the page to see the latest.');
    // Giving in only after the desk was asked still counts as having been wrong.
    if (answer === 'received' && p.status === 'asked' && p.denied_at) await tx`update waivnest.promises set decided = 'paid' where id = ${p.id}`;
    if (answer === 'received') { await kept(tx, p); return 'The fee is marked as received.'; }
    if (p.status === 'new') { await dropNew(tx, tx`r.id = ${p.id}`); return 'The request is closed.'; }
    if (answer === 'decline') { await endPromise(tx, p); return 'The promise is closed. Another donor can promise the fee.'; }
    await tx`update waivnest.promises set status = 'due', denied_at = now(), due_at = ${new Date(Date.now() + RULES.promiseDueDays * DAY)} where id = ${p.id}`;
    await queueMail(tx, p.contact, `Your payment for ${p.name} has not arrived`, [`The rescuer has not found the ${rm(p.amount_sen)} in their account.`, `Check with your bank. If it was paid, ask us to look into it on your page: ${env.siteUrl}/promise/${p.token}`]);
    return 'The donor’s page now says that the money has not arrived.';
  });

/** A new or changed payment page is hidden until a person has checked it. */
export async function savePayPage(userId: string, page: { url: string; name: string }): Promise<void> {
  await db()`update waivnest.users set pay_url = ${page.url}, pay_name = ${page.name}, pay_checked_at = null where id = ${userId} and (pay_url, pay_name) is distinct from (${page.url}, ${page.name})`;
}

export interface DirectState { homes: number; sen: number; missed: number }
/** Real fees paid straight to rescuers. Example pets are left out. */
export async function directState(): Promise<DirectState & { open: boolean }> {
  const [r] = await db()<{ homes: number; sen: string; missed: number; open: boolean }[]>`
    select count(*) filter (where r.status = 'kept')::int as homes, coalesce(sum(r.amount_sen) filter (where r.status = 'kept'), 0) as sen, count(*) filter (where r.status = 'missed')::int as missed,
      exists (select 1 from waivnest.pets p where not p.sample and p.review = 'approved' and p.status in ('listed', 'chosen', 'adopted')) as open
    from waivnest.promises r join waivnest.pets p on p.id = r.pet_id where not p.sample`;
  return { homes: r!.homes, sen: Number(r!.sen), missed: r!.missed, open: r!.open };
}

/** Opens WhatsApp or an email with the words filled in. The person still presses send. */
export function messageLink(contact: string, subject: string, text: string): string | null {
  if (contact.includes('@')) return `mailto:${encodeURIComponent(contact).replace('%40', '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
  const digits = contact.replace(/\D/g, '');
  return digits.length >= 8 ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : null;
}
