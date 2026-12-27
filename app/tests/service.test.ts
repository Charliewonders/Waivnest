import { createHash } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/lib/db';
import { FIRST_HASH, lineText, type LedgerLine } from '@/lib/ledger';
import { listPets, petBySlug } from '@/lib/pets';
import * as s from '@/lib/service';

const sql = db();
let rescuer = '', other = '';

async function addPet(over: Record<string, unknown> = {}): Promise<string> {
  const code = Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random() * 23)]).join('');
  const [p] = await sql<{ id: string }[]>`insert into waivnest.pets ${sql({ code, slug: code.toLowerCase(), owner_id: rescuer, name: 'Kopi', species: 'dog', age_months: 48, sex: 'male', size: 'medium', coat: 'short', health: 'healthy', fee_sen: 28000, p30: 0.4, p30_covered: Math.max(0.4, Number(over.p30 ?? 0)), p100: 0.4, model_version: 'x', review: 'approved', sample: true, ...over })} returning id`;
  return p!.id;
}
const gift = async (amountSen: number, petId: string | null = null) => {
  const g = await s.createGift({ amountSen, petId, donorName: '', utm: {} });
  await s.receiveGift(g.id, { amountSen, currency: 'myr' });
  return g;
};
const adopt = async (petId: string, owner = rescuer) => {
  const link = await s.apply({ petId, name: 'An adopter', contact: '0123456', home: 'house', message: '' });
  const [a] = await sql<{ id: string }[]>`select id from waivnest.applications where token = ${link}`;
  await s.chooseHome(owner, a!.id);
  await s.confirmAsAdopter(link);
  return s.confirmAsRescuer(owner, a!.id);
};
const ledger = async () => (await sql`select * from waivnest.ledger order by seq`).map((r) => ({ ...r, seq: Number(r.seq), balance_sen: Number(r.balance_sen), at: r.at.toISOString() }) as LedgerLine);
const open = () => sql`select * from waivnest.covers where status = 'open'`;

beforeEach(async () => {
  await sql.unsafe(`set search_path to waivnest; alter table ledger disable trigger all;
    truncate mails, mail_links, identity_checks, promises, gift_uses, payouts, covers, applications, gifts, ledger, sessions, webhook_events, settings, pets, photos, users, rate_limits cascade; alter table ledger enable trigger all; reset search_path`);
  const rows = await sql<{ id: string }[]>`insert into waivnest.users (email, name, password_hash, recovery_hash) values ('a@example.com', 'Rescuer A', 'x', 'x'), ('b@example.com', 'Rescuer B', 'x', 'x') returning id`;
  rescuer = rows[0]!.id; other = rows[1]!.id;
});
afterAll(() => sql.end());

/** Three things that must hold after anything at all happens. */
async function sound() {
  const lines = await ledger();
  let prev = FIRST_HASH, sum = 0;
  for (const l of lines) {
    expect(l.prev_hash).toBe(prev);
    expect(l.hash).toBe(createHash('sha256').update(lineText(l)).digest('hex'));
    sum += l.kind === 'gift' ? l.amount_sen : ['refund', 'payout'].includes(l.kind) ? -l.amount_sen : 0;
    expect(l.balance_sen).toBe(sum);
    prev = l.hash;
  }
  const [free] = await sql`select coalesce(sum(amount_sen - used_sen - refunded_sen), 0)::int as n from waivnest.gifts where status = 'received'`;
  expect(free!.n).toBe(sum);
  const [gap] = await sql`select count(*)::int as n from waivnest.payouts o where o.status = 'paid' and o.amount_sen <> (select sum(amount_sen) from waivnest.gift_uses u where u.payout_id = o.id)`;
  expect(gap!.n).toBe(0);
}

describe('a gift, from start to finish', () => {
  it('covers the chosen pet, pays the rescuer when both confirm, and shows on the receipt', async () => {
    const pet = await addPet();
    const g = await gift(28000, pet);
    expect(await open()).toHaveLength(1);
    expect(await adopt(pet)).toBe(true);
    const [row] = await sql`select used_sen from waivnest.gifts where id = ${g.id}`;
    expect(row!.used_sen).toBe(28000);
    expect((await ledger()).map((l) => l.kind)).toEqual(['gift', 'cover_opened', 'adopted', 'payout']);
    await sound();
  });
  it('is never spent when nobody adopts, and moves to the next pet', async () => {
    const pet = await addPet(), next = await addPet({ p100: 0.1 });
    await gift(28000, pet);
    await sql`update waivnest.covers set expires_at = now() - interval '1 second'`;
    await s.upkeep();
    const covers = await open();
    expect(covers.map((c) => c.pet_id)).toEqual([next]);
    expect((await ledger()).at(-1)!.balance_sen).toBe(28000);
    await sound();
  });
  it('gives a chosen home 14 more days, once', async () => {
    const pet = await addPet();
    await gift(28000, pet);
    const link = await s.apply({ petId: pet, name: 'An adopter', contact: '0123456', home: 'house', message: '' });
    const [a] = await sql<{ id: string }[]>`select id from waivnest.applications where token = ${link}`;
    await s.chooseHome(rescuer, a!.id);
    await sql`update waivnest.covers set expires_at = now()`; await s.upkeep();
    expect(await open()).toHaveLength(1);
    await sql`update waivnest.covers set expires_at = now()`; await s.upkeep();
    expect(await open()).toHaveLength(0);
    await sound();
  });
  it('covers at most RM 350 of a larger fee', async () => {
    const pet = await addPet({ fee_sen: 45000 });
    await gift(45000, pet);
    expect((await open())[0]!.amount_sen).toBe(35000);
  });
  it('waits until there is enough for the whole fee', async () => {
    const pet = await addPet();
    await gift(15000, pet); expect(await open()).toHaveLength(0);
    await gift(13000); expect(await open()).toHaveLength(1);
    await sound();
  });
});

describe('money given for one pet by name', () => {
  it('waits for that pet, is never spent on a cheaper one, and moves on after 30 days', async () => {
    const miso = await addPet({ fee_sen: 18000 });
    const cheap = await addPet({ fee_sen: 4000, owner_id: other });
    await gift(2000, miso); await gift(4000, miso);
    expect(await open()).toHaveLength(0);
    await gift(4000);
    expect((await open()).map((c) => c.pet_id)).toEqual([cheap]);
    await gift(12000, miso);
    expect((await open()).map((c) => c.pet_id).sort()).toEqual([miso, cheap].sort());
    await sound();
  });
  it('gives a fully paid pet its cover, even after adoptions have used up the shared money', async () => {
    const pets = [];
    for (let i = 0; i < 9; i++) pets.push(await addPet({ fee_sen: 28000, p30: 0.1, p30_covered: 0.1, owner_id: i % 2 ? rescuer : other }));
    await gift(60000);
    const covered = (await open()).map((c) => c.pet_id as string);
    expect(covered.length * 28000).toBeGreaterThan(60000);
    for (const id of covered.slice(0, 2)) await adopt(id, (await sql`select owner_id from waivnest.pets where id = ${id}`)[0]!.owner_id);
    const free = pets.find((p) => !covered.includes(p))!;
    await gift(28000, free);
    expect((await open()).map((c) => c.pet_id)).toContain(free);
    await sound();
  });
  it('is kept while the listing is being checked again after an edit', async () => {
    const tofu = await addPet({ fee_sen: 20000 });
    await gift(5000, tofu);
    await sql`update waivnest.pets set review = 'waiting' where id = ${tofu}`;
    const cheap = await addPet({ fee_sen: 15000, owner_id: other });
    await gift(10000);
    expect(await open()).toHaveLength(0);
    await gift(15000, tofu);
    expect((await open()).map((c) => c.pet_id)).toEqual([tofu]);
    await gift(5000);
    expect((await open()).map((c) => c.pet_id)).toContain(cheap);
    await sound();
  });
  it('is released when the rest of the fee never comes', async () => {
    const miso = await addPet({ fee_sen: 18000 });
    const g = await gift(5000, miso);
    const cheap = await addPet({ fee_sen: 4000, owner_id: other });
    await s.upkeep(); expect(await open()).toHaveLength(0);
    await sql`update waivnest.gifts set received_at = now() - interval '31 days' where id = ${g.id}`;
    await s.upkeep(); expect((await open()).map((c) => c.pet_id)).toEqual([cheap]);
    await adopt(cheap, other);
    expect((await sql`select used_sen from waivnest.gifts where id = ${g.id}`)[0]!.used_sen).toBe(4000);
    await sound();
  });
  it('cannot be reached by a new listing that nobody has checked', async () => {
    await addPet({ fee_sen: 2000, review: 'waiting', owner_id: other });
    await gift(10000);
    expect(await open()).toHaveLength(0);
  });
});

describe('payments cannot be bent', () => {
  it('counts a repeated payment message once', async () => {
    const g = await s.createGift({ amountSen: 5000, petId: null, donorName: '', utm: {} });
    const results = await Promise.all(Array.from({ length: 8 }, () => s.receiveGift(g.id, { amountSen: 5000, currency: 'myr' })));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await ledger()).toHaveLength(1);
  });
  it('refuses the wrong amount or currency', async () => {
    const g = await s.createGift({ amountSen: 5000, petId: null, donorName: '', utm: {} });
    await expect(s.receiveGift(g.id, { amountSen: 500, currency: 'myr' })).rejects.toThrow();
    await expect(s.receiveGift(g.id, { amountSen: 5000, currency: 'idr' })).rejects.toThrow();
    expect(await ledger()).toHaveLength(0);
  });
  it('returns only money that has not paid a fee', async () => {
    const pet = await addPet({ fee_sen: 10000 });
    const g = await gift(25000, pet);
    await adopt(pet);
    await s.refundGift(g.id, 5000); await s.refundGift(g.id, 5000); await s.refundGift(g.id, 15000); await s.refundGift(g.id, 15000);
    const lines = await ledger();
    expect(lines.filter((l) => l.kind === 'refund').map((l) => l.amount_sen)).toEqual([5000, 10000]);
    expect(lines.at(-1)!.balance_sen).toBe(0);
    await sound();
  });
  it('ends the cover when a listing is turned down, and no adoption can be paid from it', async () => {
    const pet = await addPet();
    await gift(28000, pet);
    const link = await s.apply({ petId: pet, name: 'An adopter', contact: '0123456', home: 'flat', message: '' });
    const [a] = await sql<{ id: string }[]>`select id from waivnest.applications where token = ${link}`;
    await s.chooseHome(rescuer, a!.id);
    await s.turnDown(pet);
    expect(await open()).toHaveLength(0);
    await expect(s.confirmAsAdopter(link)).rejects.toThrow(s.Problem);
    await expect(s.apply({ petId: pet, name: 'Another', contact: '0123456', home: 'flat', message: '' })).rejects.toThrow(s.Problem);
    const next = await addPet({ owner_id: other });
    await s.approve(next);
    expect((await open()).map((c) => c.pet_id)).toEqual([next]);
    await sound();
  });
  it('stays correct when many things happen at once', async () => {
    const pets = await Promise.all(Array.from({ length: 9 }, (_, i) => addPet({ owner_id: i % 2 ? rescuer : other, p30: 0.2 + i * 0.05, fee_sen: 10000 + i * 2500 })));
    await Promise.all([...pets.slice(0, 6).map((p) => gift(20000, p)), ...Array.from({ length: 10 }, () => gift(7000))]);
    const covered = (await open()).map((c) => c.pet_id as string);
    await Promise.all(covered.slice(0, 4).map(async (p) => { const [x] = await sql`select owner_id from waivnest.pets where id = ${p}`; return adopt(p, x!.owner_id); }));
    await sound();
    const per = await sql`select p.owner_id, count(*)::int as n from waivnest.covers c join waivnest.pets p on p.id = c.pet_id where c.status = 'open' group by 1`;
    for (const r of per) expect(r.n).toBeLessThanOrEqual(3);
  });
});

describe('people can only do what is theirs to do', () => {
  it('one side alone cannot complete an adoption', async () => {
    const pet = await addPet(); await gift(28000, pet);
    const link = await s.apply({ petId: pet, name: 'An adopter', contact: '0123456', home: 'house', message: '' });
    const [a] = await sql<{ id: string }[]>`select id from waivnest.applications where token = ${link}`;
    await expect(s.confirmAsAdopter(link)).rejects.toThrow(s.Problem);
    await expect(s.chooseHome(other, a!.id)).rejects.toThrow(s.Problem);
    await s.chooseHome(rescuer, a!.id);
    await expect(s.confirmAsRescuer(other, a!.id)).rejects.toThrow(s.Problem);
    await expect(s.releaseHome(other, a!.id)).rejects.toThrow(s.Problem);
    expect(await s.confirmAsRescuer(rescuer, a!.id)).toBe(false);
    expect(await sql`select 1 from waivnest.payouts`).toHaveLength(0);
    expect(await s.confirmAsAdopter(link)).toBe(true);
    await expect(s.confirmAsAdopter(link)).rejects.toThrow(s.Problem);
    expect(await sql`select 1 from waivnest.payouts`).toHaveLength(1);
  });
  it('the ledger cannot be edited, even with full database access', async () => {
    await gift(5000);
    await expect(sql`update waivnest.ledger set amount_sen = 1`).rejects.toThrow(/cannot be changed/);
    await expect(sql`delete from waivnest.ledger`).rejects.toThrow(/cannot be changed/);
    await expect(sql`truncate waivnest.ledger`).rejects.toThrow(/cannot be changed/);
  });
  it('test endings work only on example pets', async () => {
    const pet = await addPet({ sample: false, review: 'waiting' }); await gift(28000, pet);
    await expect(s.playEnding(pet, 'adopted')).rejects.toThrow(s.Problem);
  });
  it('a rejected listing gets no cover and no requests', async () => {
    const pet = await addPet({ review: 'rejected' });
    await gift(50000);
    expect(await open()).toHaveLength(0);
    await expect(s.apply({ petId: pet, name: 'An adopter', contact: '0123456', home: 'house', message: '' })).rejects.toThrow(s.Problem);
    await expect(s.createGift({ amountSen: 5000, petId: pet, donorName: '', utm: {} })).rejects.toThrow(s.Problem);
  });
  it('test and real gifts cannot share a database', async () => {
    await sql`insert into waivnest.settings values ('mode', 'live')`;
    await expect(gift(5000)).rejects.toThrow(s.Problem);
  });
});

describe('estimates', () => {
  it('replaces placeholder or old estimates before anyone sees them', async () => {
    const id = await addPet({ p30: 0.5, p100: 0.25, model_version: 'none' });
    await s.freshen();
    const [p] = await sql<{ model_version: string; p30: number }[]>`select model_version, p30 from waivnest.pets where id = ${id}`;
    expect(p!.model_version).not.toBe('none');
    expect(p!.p30).not.toBe(0.5);
  });
});

describe('the test site', () => {
  it('puts example pets back for the next visitor and leaves real listings alone', async () => {
    const example = await addPet({ sample: true }), left = await addPet({ sample: true, owner_id: other }), listed = await addPet({ sample: false, review: 'waiting' });
    for (const id of [example, left, listed]) await gift(28000, id);
    await s.playEnding(example, 'adopted');
    await sql`update waivnest.pets set adopted_at = now() - interval '11 minutes' where id = ${example}`;
    await sql`update waivnest.covers set opened_at = now() - interval '3 hours' where status = 'open'`;
    await s.freshen();
    expect((await sql`select status from waivnest.pets where id = ${example}`)[0]!.status).toBe('listed');
    expect((await sql`select status from waivnest.covers where pet_id = ${left} order by opened_at`)[0]!.status).toBe('expired');
    expect((await open()).map((c) => c.pet_id)).toContain(listed);
    await sound();
  });
});

describe('finding pets', () => {
  it('lists all, matches every word, and treats wildcards as plain text', async () => {
    await addPet({ name: 'Miso', area: 'Ipoh', story: 'Likes slow walks.' });
    await addPet({ name: 'Raja', species: 'cat', area: 'Ipoh' });
    await addPet({ name: 'Hidden', review: 'waiting' });
    const names = async (f = {}) => (await listPets(f)).map((p) => p.name).sort();
    expect(await names()).toEqual(['Miso', 'Raja']);
    expect(await names({ q: 'cats' })).toEqual(['Raja']);
    expect(await names({ q: 'dog ipoh walks' })).toEqual(['Miso']);
    expect(await names({ q: '%' })).toEqual([]);
    expect(await names({ species: 'dog', cover: 'needed', sort: 'fee' })).toEqual(['Miso']);
  });
  it('hides a listing that was turned down', async () => {
    const id = await addPet();
    const [p] = await sql<{ slug: string }[]>`select slug from waivnest.pets where id = ${id}`;
    expect(await petBySlug(p!.slug)).not.toBeNull();
    await s.turnDown(id);
    expect(await petBySlug(p!.slug)).toBeNull();
  });
});
