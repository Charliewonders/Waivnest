import { createHash, randomBytes } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/lib/db';
import { BEACON, genuine, pick, roundAt, timeOf } from '@/lib/draw';
import { listPets, needsDonor, petBySlug } from '@/lib/pets';
import * as p from '@/lib/promises';
import { RULES } from '@/lib/rules';
import * as s from '@/lib/service';
import * as t from '@/lib/trial';
import { pairsFor, smallestGap, sumUp, verdict } from '@/lib/trial-sum';

const sql = db();
let rescuer = '', other = '', desk = '';
const PAGE = { url: 'https://shelter.example.org/donate', name: 'Shelter A' };

/** Stands in for the public random numbers. `next` is what it answers, `null` means it is down. */
let answer: (round: number) => unknown;
const beacon = (round: number) => { const signature = randomBytes(48); return { round, signature: signature.toString('hex'), randomness: createHash('sha256').update(signature).digest('hex') }; };

async function addPet(over: Record<string, unknown> = {}): Promise<string> {
  const code = p.letters(6);
  const [row] = await sql<{ id: string }[]>`insert into waivnest.pets ${sql({ code, slug: code.toLowerCase(), owner_id: rescuer, name: code, species: 'cat', age_months: 48, sex: 'male', size: 'medium', coat: 'short', health: 'healthy', fee_sen: 20000, p30: 0.4, p30_covered: 0.5, p100: 0.4, model_version: 'x', review: 'approved', ...over })} returning id`;
  return row!.id;
}
const row = async (link: string) => (await sql<{ id: string; status: string; amount_sen: number; pet_id: string }[]>`select * from waivnest.promises where token = ${link}`)[0]!;
const ask = (pair: string, contact = '+60123456789') => p.makePairPromise({ pair, name: 'A Donor', contact });
const confirm = async (link: string) => p.answerCheck((await sql<{ check_token: string }[]>`select check_token from waivnest.promises where token = ${link}`)[0]!.check_token);
const kinds = async () => (await sql<{ kind: string }[]>`select kind from waivnest.ledger order by seq`).map((l) => l.kind);
/** The draw's time has come. The trigger protects the round and time, so the test steps around it. */
const numberIsOut = async (rest = false) => { await sql.unsafe(`alter table waivnest.trial_pairs disable trigger trial_fixed; update waivnest.trial_pairs set draw_at = now() where status = 'sealed'; alter table waivnest.trial_pairs enable trigger trial_fixed`); await t.runDraws(rest); };
const daysPass = async (days: number) => { await sql.unsafe(`alter table waivnest.trial_pairs disable trigger trial_fixed; update waivnest.trial_pairs set drawn_at = drawn_at - interval '${days} days', closes_at = closes_at - interval '${days} days', final_at = final_at - interval '${days} days'; update waivnest.pets set adopted_at = adopted_at - interval '${days} days'; alter table waivnest.trial_pairs enable trigger trial_fixed`); };
const enter = async (one: Record<string, unknown> = {}, two: Record<string, unknown> = {}) => { const a = await addPet(one), b = await addPet(two), code = await t.enterTrial(rescuer, a, b); return { a, b, code }; };
const drawn = async (one = {}, two = {}) => {
  const e = await enter(one, two), link = await ask(e.code);
  await confirm(link); await numberIsOut();
  const pair = (await t.pairByCode(e.code))!, picked = pair.picked === 1 ? pair.first_pet : pair.second_pet;
  return { ...e, link, pair, picked, rest: picked === e.a ? e.b : e.a };
};
/** A person at the desk looks at every adoption in the trial. */
const looked = async (petId: string, real = true) => { const [a] = await sql<{ id: string }[]>`select id from waivnest.applications where pet_id = ${petId} and held`; await s.judge(a!.id, real, desk); };
const adopt = async (petId: string) => {
  const link = await s.apply({ petId, name: 'An adopter', contact: '0123456', home: 'house', message: '', from: 'home-a' });
  const [a] = await sql<{ id: string }[]>`select id from waivnest.applications where token = ${link}`;
  await s.chooseHome(rescuer, a!.id); await s.confirmAsAdopter(link, 'home-a'); await s.confirmAsRescuer(rescuer, a!.id, 'shelter-b');
};

beforeEach(async () => {
  answer = beacon;
  vi.stubGlobal('fetch', vi.fn(async (url: string) => { const a = answer(Number(String(url).split('/').pop())); return a ? Response.json(a) : new Response('', { status: 425 }); }));
  await sql.unsafe(`set search_path to waivnest; alter table ledger disable trigger all;
    truncate mails, mail_links, identity_checks, promises, trial_pairs, gift_uses, payouts, covers, applications, gifts, ledger, sessions, webhook_events, settings, pets, photos, users, rate_limits cascade; alter table ledger enable trigger all; reset search_path`);
  const rows = await sql<{ id: string }[]>`insert into waivnest.users (email, name, password_hash, recovery_hash) values ('a@example.com', 'Rescuer A', 'x', 'x'), ('b@example.com', 'Rescuer B', 'x', 'x'), ('desk@example.com', 'Desk', 'x', 'x') returning id`;
  rescuer = rows[0]!.id; other = rows[1]!.id; desk = rows[2]!.id;
  await p.savePayPage(rescuer, PAGE);
  await s.approvePayPage(rescuer, PAGE, { by: desk, proof: 'registry', lookedAt: 'Register entry', reached: 'Phone in the register' });
});
afterAll(() => sql.end());

describe('the public random number', () => {
  // Round 1000 as drand published it.
  const real = { round: 1000, randomness: 'fe290beca10872ef2fb164d2aa4442de4566183ec51c56ff3cd603d930e54fdd', signature: 'b44679b9a59af2ec876b1a6b1ad52ea9b1615fc3982b19576350f93447cb1125e342b73a8dd2bacbe47e4b6b63ed5e39' };
  it('accepts a number drand really published, and nothing that was changed', async () => {
    expect(await genuine(real, 1000)).toBe(true);
    expect(await genuine(real, 1001)).toBe(false);
    expect(await genuine({ ...real, randomness: real.randomness.replace('f', 'e') }, 1000)).toBe(false);
    expect(await genuine({ ...real, signature: 'x' }, 1000)).toBe(false);
  });
  it('knows when each number comes out', () => {
    expect(timeOf(1)).toBe(BEACON.start * 1000);
    expect(roundAt(timeOf(1000))).toBe(1000);
    expect(roundAt(timeOf(1000) - 1)).toBe(999);
  });
  it('gives the same answer every time and picks both pets about equally often', async () => {
    expect(await pick(real.randomness, 'TR-ABCDEF')).toBe(await pick(real.randomness, 'TR-ABCDEF'));
    let first = 0;
    for (let i = 0; i < 2000; i++) if (await pick(real.randomness, `TR-${i}`) === 1) first++;
    expect(first).toBeGreaterThan(900); expect(first).toBeLessThan(1100);
  });
});

describe('entering a pair', () => {
  it('offers only real, similar pets of a checked rescuer, and each pet once', async () => {
    const a = await addPet(), b = await addPet({ p30: 0.42 }), far = await addPet({ p30: 0.7, p30_covered: 0.8, p100: 0.8 }), dog = await addPet({ species: 'dog' }), free = await addPet({ fee_sen: 0 }), example = await addPet({ sample: true }), waiting = await addPet({ review: 'waiting' });
    const found = await t.matches(rescuer);
    expect(found).toHaveLength(1);
    expect(found[0]!.map((x) => x.id).sort()).toEqual([a, b].sort());
    for (const bad of [far, dog, free, example, waiting, a]) await expect(t.enterTrial(rescuer, a, bad)).rejects.toThrow(s.Problem);
    await expect(t.enterTrial(other, a, b)).rejects.toThrow(s.Problem);
    await sql`update waivnest.users set pay_checked_at = null where id = ${rescuer}`;
    await expect(t.enterTrial(rescuer, a, b)).rejects.toThrow(s.Problem);
  });
  it('keeps both pets out of ordinary promises, covers and donor lists until the draw', async () => {
    const { a, b } = await enter();
    for (const id of [a, b]) await expect(p.makePromise({ petId: id, name: 'Another donor', contact: '+60120000000' })).rejects.toThrow(s.Problem);
    const slug = (await sql<{ slug: string }[]>`select slug from waivnest.pets where id = ${a}`)[0]!.slug;
    expect(needsDonor((await petBySlug(slug))!)).toBe(false);
    expect(await listPets({ cover: 'needed' })).toHaveLength(0);
  });
  it('stops a promise that was asked for before the pet joined from counting', async () => {
    const a = await addPet(), b = await addPet(), link = await p.makePromise({ petId: a, name: 'Another donor', contact: '+60120000000' });
    await expect(t.enterTrial(rescuer, a, b)).rejects.toThrow(s.Problem);
    await p.takeBack(link);
    await t.enterTrial(rescuer, a, b);
    await expect(confirm(link)).rejects.toThrow();
  });
  it('can leave before the draw is fixed and enter again, and ends when a pet is no longer free', async () => {
    const { a, b, code } = await enter(), pair = (await t.pairByCode(code))!, link = await ask(code);
    await expect(t.leaveTrial(other, pair.id)).rejects.toThrow(s.Problem);
    await t.leaveTrial(rescuer, pair.id);
    expect((await row(link)).status).toBe('ended');
    const again = await t.enterTrial(rescuer, a, b);
    await sql`update waivnest.pets set status = 'withdrawn' where id = ${b}`;
    await s.upkeep();
    expect((await t.pairByCode(again))!.status).toBe('left');
    expect((await t.trialState()).waiting).toHaveLength(0);
  });
});

describe('the draw', () => {
  it('writes down which number decides before it exists, then lets that number pick', async () => {
    const { code } = await enter({ fee_sen: 20000 }, { fee_sen: 90000 }), link = await ask(code);
    expect(await row(link)).toMatchObject({ status: 'new', amount_sen: RULES.maxCoverSen });
    await confirm(link);
    const sealed = (await t.pairByCode(code))!;
    expect(sealed.status).toBe('sealed');
    expect(sealed.draw_at!.getTime()).toBe(timeOf(sealed.round!));
    expect(sealed.draw_at!.getTime() - Date.now()).toBeGreaterThan((RULES.drawWait - 1) * 1000);
    expect((await row(link)).status).toBe('draw');
    await t.runDraws(false);
    expect((await t.pairByCode(code))!.status).toBe('sealed');
    await numberIsOut();
    const pair = (await t.pairByCode(code))!;
    expect(pair).toMatchObject({ status: 'drawn', round: sealed.round, picked: await pick(pair.randomness!, code) });
    const promise = await row(link);
    expect(promise).toMatchObject({ status: 'open', pet_id: pair.picked === 1 ? pair.first_pet : pair.second_pet, amount_sen: Math.min(RULES.maxCoverSen, pair.picked === 1 ? pair.first_fee : pair.second_fee) });
    expect(await kinds()).toEqual(['trial_joined', 'trial_sealed', 'trial_drawn', 'promise_made']);
  });
  it('waits while the number cannot be reached, and refuses one that is not genuine', async () => {
    const { code } = await enter(), link = await ask(code);
    await confirm(link);
    answer = () => null; await numberIsOut();
    expect((await t.pairByCode(code))!.status).toBe('sealed');
    answer = (r) => ({ ...beacon(r), randomness: '0'.repeat(64) }); await numberIsOut();
    expect((await t.pairByCode(code))!.status).toBe('sealed');
    answer = (r) => beacon(r + 1); await numberIsOut();
    expect((await t.pairByCode(code))!.status).toBe('sealed');
    answer = beacon; await numberIsOut();
    expect((await t.pairByCode(code))!.status).toBe('drawn');
  });
  it('draws once when many visits come at the same time', async () => {
    const { code } = await enter(); await confirm(await ask(code));
    await sql.unsafe(`alter table waivnest.trial_pairs disable trigger trial_fixed; update waivnest.trial_pairs set draw_at = now(); alter table waivnest.trial_pairs enable trigger trial_fixed`);
    await Promise.all(Array.from({ length: 6 }, () => t.runDraws(false)));
    expect((await kinds()).filter((k) => k === 'trial_drawn')).toHaveLength(1);
  });
  it('takes one donor for a pair: the second one to answer owes nothing', async () => {
    const { code } = await enter(), one = await ask(code), two = await ask(code, '+60129999999');
    await confirm(one);
    await expect(confirm(two)).rejects.toThrow(s.Problem);
    expect((await row(two)).status).toBe('ended');
    await expect(ask(code, '+60128888888')).rejects.toThrow(s.Problem);
  });
  it('cannot be undone, changed or removed, by a rescuer or in the database', async () => {
    const { code, pair, a } = await drawn();
    await expect(t.leaveTrial(rescuer, pair.id)).rejects.toThrow(s.Problem);
    await expect(sql`update waivnest.trial_pairs set picked = ${pair.picked === 1 ? 2 : 1} where code = ${code}`).rejects.toThrow(/cannot be changed/);
    await expect(sql`update waivnest.trial_pairs set round = round + 1 where code = ${code}`).rejects.toThrow(/cannot be changed/);
    await expect(sql`update waivnest.trial_pairs set second_pet = ${await addPet()} where code = ${code}`).rejects.toThrow(/cannot be changed/);
    await expect(sql`delete from waivnest.trial_pairs`).rejects.toThrow(/cannot be changed/);
    await expect(t.enterTrial(rescuer, a, await addPet())).rejects.toThrow(s.Problem);
  });
  it('is quick when no address answers, and then rests before it asks again', async () => {
    const pairs = [await enter(), await enter(), await enter()];
    for (const [i, e] of pairs.entries()) await confirm(await ask(e.code, `+6012345678${i}`));
    vi.stubGlobal('fetch', vi.fn((_: string, o: RequestInit) => new Promise((_ok, no) => o.signal!.addEventListener('abort', () => no(new Error('too slow'))))));
    await sql.unsafe(`alter table waivnest.trial_pairs disable trigger trial_fixed; update waivnest.trial_pairs set draw_at = now() - interval '1 minute'; alter table waivnest.trial_pairs enable trigger trial_fixed`);
    const from = Date.now(); await t.runDraws(false);
    expect(Date.now() - from).toBeLessThan(3500);
    const asked = vi.mocked(fetch).mock.calls.length; await t.runDraws();
    expect(vi.mocked(fetch).mock.calls.length).toBe(asked);
  });
  it('owes nothing when the payment page is taken down before the number is out, and still counts the pair', async () => {
    const { code } = await enter(), link = await ask(code);
    await confirm(link); await s.turnDownPayPage(rescuer);
    expect((await row(link)).status).toBe('ended');
    await numberIsOut();
    expect((await t.pairByCode(code))!.status).toBe('drawn');
  });
  it('does not let a home be chosen while the number is on its way', async () => {
    const { a, code } = await enter(), link = await s.apply({ petId: a, name: 'An adopter', contact: '0123456', home: 'house', message: '' });
    const [r] = await sql<{ id: string }[]>`select id from waivnest.applications where token = ${link}`;
    await confirm(await ask(code));
    await expect(s.chooseHome(rescuer, r!.id)).rejects.toThrow(/draw/);
    await numberIsOut(); await s.chooseHome(rescuer, r!.id);
  });
});

describe('the 30 days and the result', () => {
  it('keeps new promises away from the other pet for 30 days, then lets them in', async () => {
    const { rest } = await drawn();
    await expect(p.makePromise({ petId: rest, name: 'Another donor', contact: '+60120000000' })).rejects.toThrow(s.Problem);
    await daysPass(31);
    await p.makePromise({ petId: rest, name: 'Another donor', contact: '+60120000000' });
  });
  it('counts an adoption on the site the same way for both pets', async () => {
    const { picked, rest, code } = await drawn();
    await adopt(rest); await looked(rest);
    await daysPass(45); await s.upkeep();
    const done = (await t.pairByCode(code))!;
    expect(done.status).toBe('done');
    expect(done.picked === 1 ? [done.first_home, done.second_home] : [done.second_home, done.first_home]).toEqual([false, true]);
    expect(await t.trialState()).toMatchObject({ pairs: 1, covered: 0, other: 1, silent: { covered: 1, other: 0 }, word: { covered: 0, other: 0 }, decided: false, known: { pairs: 0 } });
    expect(picked).not.toBe(rest);
    expect((await kinds()).at(-1)).toBe('trial_done');
  });
  it('does not count an adoption after the 30 days, or one where the pet came back', async () => {
    const one = await drawn(), two = await drawn();
    await adopt(two.picked);
    await s.cameBack(rescuer, two.picked);
    await daysPass(31);
    await adopt(one.picked);
    await daysPass(14); await s.upkeep();
    expect(await t.trialState()).toMatchObject({ pairs: 2, covered: 0, other: 0 });
  });
  it('counts a home found without us, ends the promise with nothing to pay, and asks who is still waiting only after the 30 days', async () => {
    const { picked, rest, link, code } = await drawn();
    await expect(t.sayWhere(other, picked, 'home')).rejects.toThrow(s.Problem);
    await expect(t.sayWhere(rescuer, rest, 'waiting')).rejects.toThrow(s.Problem);
    await t.sayWhere(rescuer, picked, 'home');
    expect((await row(link)).status).toBe('ended');
    await daysPass(31); await t.sayWhere(rescuer, rest, 'waiting');
    await daysPass(14); await s.upkeep();
    const d = (await t.pairByCode(code))!;
    expect(d.picked === 1 ? [d.first_home, d.second_home] : [d.second_home, d.first_home]).toEqual([true, false]);
    expect(await t.trialState()).toMatchObject({ covered: 1, other: 0, silent: { covered: 0, other: 0 }, word: { covered: 1, other: 0 }, known: { pairs: 1 } });
  });
  it('checks every adoption, of the picked pet and the other one alike, and waits for the check before it counts', async () => {
    const { picked, rest, code } = await drawn();
    for (const id of [picked, rest]) { await adopt(id); expect((await sql<{ warnings: string[] }[]>`select warnings from waivnest.applications where pet_id = ${id} and held`)[0]!.warnings[0]).toMatch(/in the trial/); }
    await looked(rest);
    await daysPass(45); await s.upkeep();
    expect((await t.pairByCode(code))!.status).toBe('drawn');
    await looked(picked, false); await s.upkeep();
    expect((await t.pairByCode(code))!.status).toBe('done');
    expect(await t.trialState()).toMatchObject({ covered: 0, other: 1 });
  });
  it('takes one answer for each pet, writes it in the ledger and keeps it, also in the database', async () => {
    const { picked, rest, link, code } = await drawn();
    await t.sayWhere(rescuer, picked, 'gone');
    expect((await row(link)).status).toBe('ended');
    expect((await sql<{ status: string }[]>`select status from waivnest.pets where id = ${picked}`)[0]!.status).toBe('withdrawn');
    await expect(t.sayWhere(rescuer, picked, 'home')).rejects.toThrow(/cannot be changed/);
    await expect(sql`update waivnest.trial_pairs set first_said = 'home', second_said = 'home' where code = ${code}`).rejects.toThrow(/cannot be changed/);
    expect((await kinds()).at(-2)).toBe('trial_said');
    await t.sayWhere(rescuer, rest, 'home');
    await daysPass(45); await s.upkeep();
    expect(await t.trialState()).toMatchObject({ covered: 0, other: 1, word: { covered: 0, other: 1 } });
  });
  it('asks once when the 30 days are over and once more before the end', async () => {
    const { code } = await drawn(), asked = async () => (await sql<{ a: boolean; r: boolean }[]>`select asked_at is not null as a, reminded_at is not null as r from waivnest.trial_pairs where code = ${code}`)[0]!;
    await s.upkeep(); expect(await asked()).toEqual({ a: false, r: false });
    await daysPass(31); await s.upkeep(); expect(await asked()).toEqual({ a: true, r: false });
    await daysPass(9); await s.upkeep(); expect(await asked()).toEqual({ a: true, r: true });
  });
  it('keeps counting a pair whose donor changed their mind', async () => {
    const { link, code } = await drawn();
    await p.takeBack(link);
    await daysPass(45); await s.upkeep();
    expect((await t.pairByCode(code))!.status).toBe('done');
    expect((await t.trialState()).pairs).toBe(1);
  });
});

describe('the answer', () => {
  const make = (both: number, covered: number, other: number, none: number) => [
    ...Array.from({ length: both }, () => ({ covered: true, other: true })), ...Array.from({ length: covered }, () => ({ covered: true, other: false })),
    ...Array.from({ length: other }, () => ({ covered: false, other: true })), ...Array.from({ length: none }, () => ({ covered: false, other: false }))];
  it('is read only when all 200 pairs have finished', () => {
    expect(verdict(sumUp([]))).toMatch(/^Too early/);
    expect(verdict(sumUp(make(0, 199, 0, 0)))).toMatch(/^Too early/);
  });
  it('matches the textbook sum for matched pairs', () => {
    const s200 = sumUp(make(40, 60, 30, 70));
    expect(s200).toMatchObject({ pairs: 200, covered: 100, other: 70, gap: 0.15, decided: true });
    const spread = 1.96 * Math.sqrt((90 / 200 - 0.15 ** 2) / 199);
    expect(s200.low).toBeCloseTo(0.15 - spread, 10); expect(s200.high).toBeCloseTo(0.15 + spread, 10);
    expect(verdict(s200)).toMatch(/more often/);
    expect(verdict(sumUp(make(40, 30, 60, 70)))).toMatch(/less often/);
    expect(verdict(sumUp(make(40, 40, 38, 82)))).toMatch(/did not show/);
  });
  it('states honestly what 200 pairs can show', () => { expect(Math.round(smallestGap(200) * 100)).toBe(14); expect(pairsFor(0.14)).toBe(200); expect(pairsFor(0.058)).toBeGreaterThan(1100); });
});
