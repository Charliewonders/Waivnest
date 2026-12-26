import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { payPageForm, promiseForm } from '@/lib/checks';
import { db } from '@/lib/db';
import { listPets, needsDonor, petBySlug } from '@/lib/pets';
import * as p from '@/lib/promises';
import * as s from '@/lib/service';

const sql = db();
let rescuer = '', other = '';
const PAGE = 'https://shelter.example.org/donate';

async function addPet(over: Record<string, unknown> = {}): Promise<string> {
  const code = p.letters(6);
  const [row] = await sql<{ id: string }[]>`insert into waivnest.pets ${sql({ code, slug: code.toLowerCase(), owner_id: rescuer, name: 'Teh', species: 'cat', age_months: 48, sex: 'male', size: 'medium', coat: 'short', health: 'healthy', fee_sen: 45000, p30: 0.4, p30_covered: 0.5, p100: 0.4, model_version: 'x', review: 'approved', ...over })} returning id`;
  return row!.id;
}
const promise = (petId: string, contact = '+60123456789') => p.makePromise({ petId, name: 'A Donor', contact });
const row = async (link: string) => (await sql<{ id: string; status: string; amount_sen: number; due_at: Date | null; expires_at: Date }[]>`select * from waivnest.promises where token = ${link}`)[0]!;
const kinds = async () => (await sql<{ kind: string; live: boolean; balance_sen: string }[]>`select kind, live, balance_sen from waivnest.ledger order by seq`);
const adopt = async (petId: string) => {
  const link = await s.apply({ petId, name: 'An adopter', contact: '0123456', home: 'house', message: '' });
  const [a] = await sql<{ id: string }[]>`select id from waivnest.applications where token = ${link}`;
  await s.chooseHome(rescuer, a!.id);
  await s.confirmAsAdopter(link);
  await s.confirmAsRescuer(rescuer, a!.id);
};

beforeEach(async () => {
  await sql.unsafe(`set search_path to waivnest; alter table ledger disable trigger all;
    truncate promises, gift_uses, payouts, covers, applications, gifts, ledger, sessions, webhook_events, settings, pets, photos, users, rate_limits cascade; alter table ledger enable trigger all; reset search_path`);
  const rows = await sql<{ id: string }[]>`insert into waivnest.users (email, name, password_hash, recovery_hash) values ('a@example.com', 'Rescuer A', 'x', 'x'), ('b@example.com', 'Rescuer B', 'x', 'x') returning id`;
  rescuer = rows[0]!.id; other = rows[1]!.id;
  await p.savePayPage(rescuer, { url: PAGE, name: 'Shelter A' });
  await s.approvePayPage(rescuer);
});
afterAll(() => sql.end());

describe('a promise, from start to finish', () => {
  it('asks for nothing until the pet is home, then counts as paid only when the rescuer says so', async () => {
    const pet = await addPet(), link = await promise(pet);
    expect(await row(link)).toMatchObject({ status: 'open', amount_sen: 45000, due_at: null });
    await expect(p.saidPaid(link)).rejects.toThrow(s.Problem);
    await adopt(pet);
    expect((await row(link)).status).toBe('due');
    await p.saidPaid(link);
    expect((await row(link)).status).toBe('sent');
    expect((await p.directState()).homes).toBe(0);
    await p.answerPromise(rescuer, (await row(link)).id, 'received');
    expect(await p.directState()).toMatchObject({ homes: 1, sen: 45000, missed: 0 });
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
    await adopt(pet);
    await sql`update waivnest.promises set due_at = now()`;
    await s.upkeep();
    expect((await row(link)).status).toBe('missed');
    expect((await p.directState()).missed).toBe(1);
    await p.answerPromise(rescuer, (await row(link)).id, 'received');
    expect(await p.directState()).toMatchObject({ homes: 1, missed: 0 });
  });
  it('goes back to the donor when the money did not arrive', async () => {
    const pet = await addPet(), link = await promise(pet);
    await adopt(pet); await p.saidPaid(link);
    await p.answerPromise(rescuer, (await row(link)).id, 'not-received');
    expect((await row(link)).status).toBe('due');
  });
  it('owes nothing when the pet comes back before the fee is paid', async () => {
    const pet = await addPet(), link = await promise(pet);
    await adopt(pet);
    await p.answerPromise(rescuer, (await row(link)).id, 'returned');
    expect((await row(link)).status).toBe('ended');
    expect((await sql`select status from waivnest.pets where id = ${pet}`)[0]!.status).toBe('listed');
  });
});

describe('promises cannot be bent', () => {
  it('takes one promise for one pet, even when many arrive at once', async () => {
    const pet = await addPet();
    const all = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => promise(pet, `+6012345670${i}`)));
    expect(all.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });
  it('stops one person from holding many pets', async () => {
    for (let i = 0; i < 3; i++) await promise(await addPet());
    await expect(promise(await addPet())).rejects.toThrow(/3 promises/);
  });
  it('shows no payment page, and takes no promise, until a person has checked it', async () => {
    const pet = await addPet();
    await p.savePayPage(rescuer, { url: 'https://evil.example.org/', name: 'Shelter A' });
    await expect(promise(pet)).rejects.toThrow(s.Problem);
    await p.savePayPage(rescuer, { url: 'https://evil.example.org/', name: 'Shelter A' });
    await s.approvePayPage(rescuer);
    await p.savePayPage(rescuer, { url: 'https://evil.example.org/', name: 'Shelter A' });
    await expect(promise(pet)).resolves.toBeTruthy(); // saving the same page again changes nothing
  });
  it('lets only the pet’s own rescuer answer', async () => {
    const pet = await addPet(), link = await promise(pet);
    await adopt(pet);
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
    for (const bad of ['012 345 6789', 'sam', '+60', 'javascript:alert(1)@']) expect(contact(bad).success).toBe(false);
    const page = (url: string) => payPageForm.safeParse({ name: 'Shelter A', url }).success;
    expect(page(PAGE)).toBe(true);
    for (const bad of ['http://shelter.org', 'javascript:alert(1)', 'https://a@shelter.org', 'https://127.0.0.1/', 'https://localhost/', 'shelter.org']) expect(page(bad)).toBe(false);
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
    await p.savePayPage(other, { url: PAGE, name: 'B' }); await s.approvePayPage(other);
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
    await p.saidPaid(link);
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
