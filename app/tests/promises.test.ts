import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { payPageForm, promiseForm } from '@/lib/checks';
import { db } from '@/lib/db';
import { listPets, needsDonor, petBySlug } from '@/lib/pets';
import * as p from '@/lib/promises';
import * as s from '@/lib/service';

const sql = db();
let rescuer = '', other = '', desk = '';
const PAGE = 'https://shelter.example.org/donate';

async function addPet(over: Record<string, unknown> = {}): Promise<string> {
  const code = p.letters(6);
  const [row] = await sql<{ id: string }[]>`insert into waivnest.pets ${sql({ code, slug: code.toLowerCase(), owner_id: rescuer, name: 'Teh', species: 'cat', age_months: 48, sex: 'male', size: 'medium', coat: 'short', health: 'healthy', fee_sen: 45000, p30: 0.4, p30_covered: 0.5, p100: 0.4, model_version: 'x', review: 'approved', ...over })} returning id`;
  return row!.id;
}
const PROOF = { by: '', proof: 'registry', lookedAt: 'Register of Societies entry', reached: 'Phone number in the register' };
const ask = (petId: string, contact = '+60123456789') => p.makePromise({ petId, name: 'A Donor', contact });
const answer = async (link: string) => p.answerCheck((await sql<{ check_token: string }[]>`select check_token from waivnest.promises where token = ${link}`)[0]!.check_token);
const promise = async (petId: string, contact?: string) => { const link = await ask(petId, contact); if ((await row(link)).status === 'new') await answer(link); return link; };
const approvePage = (user: string, seen: { url: string; name: string }) => s.approvePayPage(user, seen, { ...PROOF, by: desk });
/** The wait is over and the desk has nothing left to check. */
const settled = async () => { await sql`update waivnest.promises set pay_from = now() where status = 'home'`; await sql`update waivnest.applications set held = false, looked_by = ${desk} where held`; await s.upkeep(); };
const row = async (link: string) => (await sql<{ id: string; status: string; amount_sen: number; due_at: Date | null; pay_from: Date | null; expires_at: Date; receipt: string }[]>`select * from waivnest.promises where token = ${link}`)[0]!;
const kinds = async () => (await sql<{ kind: string; live: boolean; balance_sen: string }[]>`select kind, live, balance_sen from waivnest.ledger order by seq`);
const adopt = async (petId: string, contact = '0123456') => {
  const link = await s.apply({ petId, name: 'An adopter', contact, home: 'house', message: '', from: 'home-a' });
  const [a] = await sql<{ id: string }[]>`select id from waivnest.applications where token = ${link}`;
  await s.chooseHome(rescuer, a!.id);
  await s.confirmAsAdopter(link, 'home-a');
  await s.confirmAsRescuer(rescuer, a!.id, 'shelter-b');
  return { link, id: a!.id };
};

beforeEach(async () => {
  await sql.unsafe(`set search_path to waivnest; alter table ledger disable trigger all;
    truncate mails, mail_links, identity_checks, promises, gift_uses, payouts, covers, applications, gifts, ledger, sessions, webhook_events, settings, pets, photos, users, rate_limits cascade; alter table ledger enable trigger all; reset search_path`);
  const rows = await sql<{ id: string }[]>`insert into waivnest.users (email, name, password_hash, recovery_hash) values ('a@example.com', 'Rescuer A', 'x', 'x'), ('b@example.com', 'Rescuer B', 'x', 'x'), ('desk@example.com', 'Desk', 'x', 'x') returning id`;
  rescuer = rows[0]!.id; other = rows[1]!.id; desk = rows[2]!.id;
  await p.savePayPage(rescuer, { url: PAGE, name: 'Shelter A' });
  await approvePage(rescuer, { url: PAGE, name: 'Shelter A' });
});
afterAll(() => sql.end());

describe('a promise, from start to finish', () => {
  it('asks for nothing until the pet is home, then counts as paid only when the rescuer says so', async () => {
    const pet = await addPet(), link = await promise(pet);
    expect(await row(link)).toMatchObject({ status: 'open', amount_sen: 35000, due_at: null });
    await expect(p.saidPaid(link, 'BANK-1234')).rejects.toThrow(s.Problem);
    await adopt(pet);
    expect((await row(link)).status).toBe('home');
    await settled();
    expect((await row(link)).status).toBe('due');
    await p.saidPaid(link, 'BANK-1234');
    expect((await row(link)).status).toBe('sent');
    expect((await p.directState()).homes).toBe(0);
    await p.answerPromise(rescuer, (await row(link)).id, 'received');
    expect(await p.directState()).toMatchObject({ homes: 1, sen: 35000, missed: 0 });
    const lines = await kinds();
    expect(lines.map((l) => l.kind)).toEqual(['promise_made', 'adopted', 'promise_kept']);
    expect(lines.every((l) => l.live && Number(l.balance_sen) === 0)).toBe(true);
  });
  it('ends with nothing owed when nobody adopts, and gives a chosen home 14 more days once', async () => {
    const pet = await addPet(), link = await promise(pet), chosen = await addPet(), kept = await promise(chosen);
    const request = await s.apply({ petId: chosen, name: 'An adopter', contact: '0123456', home: 'house', message: '' });
    const [a] = await sql<{ id: string }[]>`select id from waivnest.applications where token = ${request}`;
    await s.chooseHome(rescuer, a!.id);
    await sql`update waivnest.promises set expires_at = now()`;
    await s.upkeep();
    expect((await row(link)).status).toBe('ended');
    expect((await row(kept)).status).toBe('open');
    await sql`update waivnest.promises set expires_at = now() where token = ${kept}`;
    await s.upkeep();
    expect((await row(kept)).status).toBe('ended');
  });
  it('says so in public when a fee is not paid in time, and still takes it later', async () => {
    const pet = await addPet(), link = await promise(pet);
    await adopt(pet); await settled();
    await sql`update waivnest.promises set due_at = now()`;
    await s.upkeep();
    expect((await row(link)).status).toBe('missed');
    expect((await p.directState()).missed).toBe(1);
    await p.answerPromise(rescuer, (await row(link)).id, 'received');
    expect(await p.directState()).toMatchObject({ homes: 1, missed: 0 });
  });
  it('goes back to the donor when the money did not arrive', async () => {
    const pet = await addPet(), link = await promise(pet);
    await adopt(pet); await settled(); await p.saidPaid(link, 'BANK-1234');
    await p.answerPromise(rescuer, (await row(link)).id, 'not-received');
    expect((await row(link)).status).toBe('due');
  });
  it('owes nothing when the pet comes back before the fee is paid', async () => {
    const pet = await addPet(), link = await promise(pet);
    await adopt(pet);
    await s.cameBack(rescuer, pet);
    expect((await row(link)).status).toBe('ended');
    expect((await sql`select status from waivnest.pets where id = ${pet}`)[0]!.status).toBe('listed');
  });
});

describe('promises cannot be bent', () => {
  it('takes one promise for one pet, even when many arrive at once', async () => {
    const pet = await addPet();
    const all = await Promise.allSettled(Array.from({ length: 5 }, (_, i) => promise(pet, `+6012345670${i}`)));
    expect(all.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });
  it('stops one person from holding many pets', async () => {
    for (let i = 0; i < 3; i++) await promise(await addPet());
    await p.savePayPage(other, { url: PAGE, name: 'B' }); await approvePage(other, { url: PAGE, name: 'B' });
    await expect(promise(await addPet({ owner_id: other }))).rejects.toThrow(/3 promises/);
    await expect(promise(await addPet(), 'someone@example.com')).rejects.toThrow(/This rescuer already/);
  });
  it('shows no payment page, and takes no promise, until a person has checked it', async () => {
    const pet = await addPet();
    await p.savePayPage(rescuer, { url: 'https://evil.example.org/', name: 'Shelter A' });
    await expect(promise(pet)).rejects.toThrow(s.Problem);
    await p.savePayPage(rescuer, { url: 'https://evil.example.org/', name: 'Shelter A' });
    await approvePage(rescuer, { url: 'https://evil.example.org/', name: 'Shelter A' });
    await p.savePayPage(rescuer, { url: 'https://evil.example.org/', name: 'Shelter A' });
    await expect(promise(pet)).resolves.toBeTruthy(); // saving the same page again changes nothing
  });
  it('approves only the exact page that was on the checker’s screen', async () => {
    const seen = { url: 'https://real.example.org/pay', name: 'Shelter B' };
    await p.savePayPage(other, seen);
    await p.savePayPage(other, { ...seen, url: 'https://phish.example.org/pay' });
    await expect(approvePage(other, seen)).rejects.toThrow(/changed or answered/);
  });
  it('stops the clock while a payment page is being checked again', async () => {
    const pet = await addPet(), link = await promise(pet), next = { url: 'https://new.example.org/', name: 'Shelter A' };
    await adopt(pet); await settled();
    await p.savePayPage(rescuer, next);
    await sql`update waivnest.promises set due_at = now() - interval '1 day'`;
    await s.upkeep();
    expect((await row(link)).status).toBe('due');
    await approvePage(rescuer, next);
    expect((await row(link)).due_at!.getTime()).toBeGreaterThan(Date.now() + 6 * 86_400_000);
  });
  it('frees donors who owe a rescuer whose page is taken down', async () => {
    const pet = await addPet(), link = await promise(pet);
    await adopt(pet); await settled();
    await s.turnDownPayPage(rescuer);
    await s.upkeep();
    expect((await row(link)).status).toBe('ended');
    expect((await p.directState()).missed).toBe(0);
  });
  it('lets only the pet’s own rescuer answer', async () => {
    const pet = await addPet(), link = await promise(pet);
    await adopt(pet); await settled();
    await expect(p.answerPromise(other, (await row(link)).id, 'received')).rejects.toThrow(s.Problem);
    await expect(p.answerPromise(rescuer, (await row(link)).id, 'decline')).rejects.toThrow(s.Problem);
  });
  it('ends when the listing or the payment page is turned down', async () => {
    const one = await addPet(), a = await promise(one), two = await addPet(), b = await promise(two);
    await s.turnDown(one);
    expect((await row(a)).status).toBe('ended');
    await s.turnDownPayPage(rescuer);
    expect((await row(b)).status).toBe('ended');
  });
  it('checks contacts and payment addresses', () => {
    const contact = (v: string) => promiseForm.safeParse({ pet: crypto.randomUUID(), name: 'Sam', contact: v });
    expect(contact('+60 12-345 6789').data?.contact).toBe('+60123456789');
    expect(contact('Sam@Example.com').data?.contact).toBe('sam@example.com');
    for (const typed of ['012 345 6789', '012-3456789', '60123456789', '0060 12 345 6789', '+60 (0)12-345 6789', ' (012) 345.6789 ']) expect(contact(typed).data?.contact).toBe('+60123456789');
    expect(contact('+44 7911 123456').data?.contact).toBe('+447911123456');
    for (const bad of ['7911 123456', '03 1234 5678', 'sam', '+60', 'javascript:alert(1)@']) expect(contact(bad).success).toBe(false);
    const page = (url: string) => payPageForm.safeParse({ name: 'Shelter A', url }).success;
    expect(page(PAGE)).toBe(true);
    expect(payPageForm.safeParse({ name: 'Shelter A', url: ' shelter.org/pay ' }).data?.url).toBe('https://shelter.org/pay');
    for (const bad of ['http://shelter.org', 'javascript:alert(1)', 'https://a@shelter.org', 'https://127.0.0.1/', 'https://localhost/', 'https://bit.ly/abc', 'bit.ly/abc', 'localhost']) expect(page(bad)).toBe(false);
  });
});

describe('with real money in the fund', () => {
  it('pays one adoption once, even when the rescuer edits the payment page in between', async () => {
    const { env } = await import('@/lib/env');
    env.live = true;
    try {
      const pet = await addPet({ fee_sen: 30000 }), link = await promise(pet);
      await p.savePayPage(rescuer, { url: 'https://new.example.org/', name: 'Shelter A' });
      await expect(s.createGift({ amountSen: 30000, petId: pet, donorName: '', utm: {} })).rejects.toThrow(s.Problem);
      const g = await s.createGift({ amountSen: 500000, petId: null, donorName: '', utm: {} });
      await s.receiveGift(g.id, { amountSen: 500000, currency: 'myr' });
      await adopt(pet);
      expect((await row(link)).status).toBe('home');
      expect(await sql`select 1 from waivnest.payouts`).toHaveLength(0);
    } finally { env.live = false; }
  });
});

describe('real pets and test money stay apart', () => {
  it('never covers a real, checked listing with test money', async () => {
    const direct = await addPet(), waiting = await addPet({ owner_id: other });
    for (const id of [direct, waiting]) await expect(s.createGift({ amountSen: 5000, petId: id, donorName: '', utm: {} })).rejects.toThrow(s.Problem);
    const g = await s.createGift({ amountSen: 500000, petId: null, donorName: '', utm: {} });
    await s.receiveGift(g.id, { amountSen: 500000, currency: 'myr' });
    expect(await sql`select 1 from waivnest.covers`).toHaveLength(0);
  });
  it('does not list a rescuer’s pet to everyone before the payment page is checked', async () => {
    const pet = await addPet({ owner_id: other, review: 'waiting' });
    await expect(s.approve(pet)).rejects.toThrow(/payment page/);
  });
  it('ends test covers on the day a rescuer starts to be paid directly', async () => {
    const pet = await addPet({ owner_id: other, review: 'waiting', fee_sen: 20000 });
    const g = await s.createGift({ amountSen: 20000, petId: pet, donorName: '', utm: {} });
    await s.receiveGift(g.id, { amountSen: 20000, currency: 'myr' });
    await p.savePayPage(other, { url: PAGE, name: 'B' }); await approvePage(other, { url: PAGE, name: 'B' });
    expect((await sql`select status from waivnest.covers`)[0]!.status).toBe('expired');
  });
  it('shows real pets before examples, and a promised pet needs no donor', async () => {
    await addPet({ name: 'Example', sample: true, owner_id: other, p100: 0.9 });
    const real = await addPet({ name: 'Real' });
    expect((await listPets()).map((x) => [x.name, x.marked])).toEqual([['Real', false], ['Example', true]]);
    await promise(real);
    const [q] = await sql<{ slug: string }[]>`select slug from waivnest.pets where id = ${real}`;
    expect(needsDonor((await petBySlug(q!.slug))!)).toBe(false);
  });
  it('plays an example promise to its end without a person behind it', async () => {
    const pet = await addPet({ sample: true }), link = await promise(pet);
    await s.playEnding(pet, 'adopted');
    await p.saidPaid(link, '');
    expect((await row(link)).status).toBe('kept');
    expect(await p.directState()).toMatchObject({ homes: 0, sen: 0 });
    expect((await kinds()).every((l) => !l.live)).toBe(true);
  });
  it('forgets the donor 90 days after it is settled', async () => {
    const link = await promise(await addPet());
    await p.takeBack(link);
    await sql`update waivnest.promises set closed_at = now() - interval '91 days'`;
    await s.upkeep();
    expect((await sql`select contact, donor_name from waivnest.promises`)[0]).toEqual({ contact: 'Removed', donor_name: 'Removed' });
  });
});
