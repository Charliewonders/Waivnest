import 'server-only';
import { DAY } from './dates';
import { db, withFund, type Tx } from './db';
import { env } from './env';
import { write } from './ledger';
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

export interface OpenPromise { id: string; code: string; amount_sen: number; pet: string; sample: boolean }

const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const letters = (n: number): string => Array.from(crypto.getRandomValues(new Uint32Array(n)), (v) => alphabet[v % alphabet.length]).join('');

export const makePromise = (input: { petId: string; name: string; contact: string }): Promise<string> =>
  withFund(async (tx) => {
    const [pet] = await tx<{ code: string; name: string; fee_sen: number; sample: boolean; taken: boolean }[]>`
      select p.code, p.name, p.fee_sen, p.sample, exists (select 1 from waivnest.promises r where r.pet_id = p.id and r.status = 'open') as taken
      from waivnest.pets p join waivnest.users u on u.id = p.owner_id
      where p.id = ${input.petId} and p.status in ('listed', 'chosen') and p.review = 'approved' and p.fee_sen > 0 and ${DIRECT(tx)} and (${!env.live} or not p.sample) for update of p`;
    if (!pet) throw new Problem('This pet does not need a promise any more. Reload the page to see the latest.');
    if (pet.taken) throw new Problem(`Somebody has already promised ${pet.name}’s fee.`);
    const [mine] = await tx<{ n: number }[]>`select count(*)::int as n from waivnest.promises r join waivnest.pets p on p.id = r.pet_id where r.contact = ${input.contact} and r.status in ('open', 'due', 'missed') and not p.sample`;
    if (!pet.sample && mine!.n >= RULES.maxOpenPromises) throw new Problem(`You have ${mine!.n} promises waiting. Keep one of them before you make another.`);
    const [theirs] = await tx<{ n: number }[]>`select count(*)::int as n from waivnest.promises r join waivnest.pets p on p.id = r.pet_id
      where p.owner_id = (select owner_id from waivnest.pets where id = ${input.petId}) and r.status in ('open', 'due', 'sent', 'missed') and not p.sample`;
    if (!pet.sample && theirs!.n >= RULES.maxOpenPerRescuer) throw new Problem('This rescuer already has as many promises as one rescuer can have at a time. Choose another pet, or come back when one is settled.');
    const code = `WN-${letters(6)}`;
    const [row] = await tx<{ token: string }[]>`
      insert into waivnest.promises (token, code, pet_id, amount_sen, donor_name, contact, expires_at)
      values (${token()}, ${code}, ${input.petId}, ${pet.fee_sen}, ${input.name}, ${input.contact}, ${new Date(Date.now() + RULES.coverDays * DAY)}) returning token`;
    await write(tx, { kind: 'promise_made', amount: pet.fee_sen, pet: pet.code, ref: code, live: !pet.sample });
    return row!.token;
  });

export async function endPromise(tx: Tx, p: OpenPromise): Promise<void> {
  await tx`update waivnest.promises set status = 'ended', closed_at = now() where id = ${p.id}`;
  await write(tx, { kind: 'promise_ended', amount: p.amount_sen, pet: p.pet, ref: p.code, live: !p.sample });
}

/** The pet has gone home, so the fee is now owed to the rescuer. */
export const promiseDue = (tx: Tx, petId: string) => tx<{ amount_sen: number; sample: boolean }[]>`
  update waivnest.promises r set status = 'due', due_at = ${new Date(Date.now() + RULES.promiseDueDays * DAY)} from waivnest.pets p
  where p.id = r.pet_id and r.pet_id = ${petId} and r.status = 'open' returning r.amount_sen, p.sample`;

/**
 * Ends promises that ran out, gives a chosen home a little longer, and marks fees that were not paid in time.
 * The clock stops while a payment page is being checked again, because the donor cannot pay then.
 */
export async function tidyPromises(tx: Tx): Promise<void> {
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
  for (const p of late) await write(tx, { kind: 'promise_missed', amount: p.amount_sen, pet: p.pet, ref: p.code, live: !p.sample });
}

async function kept(tx: Tx, p: OpenPromise): Promise<void> {
  await tx`update waivnest.promises set status = 'kept', closed_at = now() where id = ${p.id}`;
  await write(tx, { kind: 'promise_kept', amount: p.amount_sen, pet: p.pet, ref: p.code, live: !p.sample });
}

export const takeBack = (link: string): Promise<void> =>
  withFund(async (tx) => {
    const [p] = await tx<OpenPromise[]>`select r.id, r.code, r.amount_sen, p.code as pet, p.sample from waivnest.promises r join waivnest.pets p on p.id = r.pet_id where r.token = ${link} and r.status = 'open' for update of r`;
    if (!p) throw new Problem('This promise can no longer be taken back. Reload the page to see the latest.');
    await endPromise(tx, p);
  });

/** The donor says the money is on its way. Only the rescuer can say that it arrived. */
export const saidPaid = (link: string): Promise<void> =>
  withFund(async (tx) => {
    const [p] = await tx<OpenPromise[]>`
      update waivnest.promises r set status = 'sent', closed_at = null from waivnest.pets p
      where p.id = r.pet_id and r.token = ${link} and r.status in ('due', 'missed') returning r.id, r.code, r.amount_sen, p.code as pet, p.sample`;
    if (!p) throw new Problem('This page is out of date. Reload it to see the latest.');
    if (p.sample) await kept(tx, p); // nobody is behind an example rescuer, so the answer comes at once
  });

export type Answer = 'received' | 'not-received' | 'decline' | 'returned';

/** What the rescuer can say about a promise for their own pet. */
export const answerPromise = (ownerId: string, id: string, answer: Answer): Promise<string> =>
  withFund(async (tx) => {
    const [p] = await tx<(OpenPromise & { status: string; pet_id: string })[]>`
      select r.id, r.code, r.amount_sen, r.status, r.pet_id, p.code as pet, p.sample from waivnest.promises r join waivnest.pets p on p.id = r.pet_id
      where r.id = ${id} and p.owner_id = ${ownerId} for update of r, p`;
    const can: Record<Answer, string[]> = { received: ['due', 'sent', 'missed'], 'not-received': ['sent'], decline: ['open'], returned: ['due', 'missed'] };
    if (!p || !can[answer].includes(p.status)) throw new Problem('This promise has already changed. Reload the page to see the latest.');
    if (answer === 'received') { await kept(tx, p); return 'The fee is marked as received.'; }
    if (answer === 'decline') { await endPromise(tx, p); return 'The promise is closed. Another donor can promise the fee.'; }
    if (answer === 'not-received') {
      await tx`update waivnest.promises set status = 'due', due_at = ${new Date(Date.now() + RULES.promiseDueDays * DAY)} where id = ${p.id}`;
      return 'The donor’s page now says that the money has not arrived.';
    }
    await endPromise(tx, p);
    await tx`update waivnest.pets set status = 'listed', adopted_at = null where id = ${p.pet_id} and status = 'adopted'`;
    await tx`update waivnest.applications set status = 'declined' where pet_id = ${p.pet_id} and status = 'adopted'`;
    return 'The pet is back on the list, and the donor owes nothing.';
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
