import { describe, expect, it } from 'vitest';
import { applyForm, check, checkField, giftForm, petForm } from '@/lib/checks';
import { canPromise, cashNeeded, chooseCovers, reach, type Candidate } from '@/lib/fund';
import { coveredChance, improvements, outlook, outlookFromRow, run, type PetFacts } from '@/lib/model';
import { boxed, parseRinggit, rm } from '@/lib/money';
import { RULES } from '@/lib/rules';
import { hashSecret, recoveryCode, saltOf, same } from '@/lib/tokens';
import { trouble } from '@/lib/trouble';
import parity from './parity.json';

const pet: PetFacts = { species: 'dog', ageMonths: 48, sex: 'male', size: 'medium', coat: 'short', mixed: true, health: 'healthy', vaccinated: true, dewormed: true, sterilised: true, feeSen: 28000, photoCount: 2, storyLength: 100 };

describe('the model gives the same answers as the notebook', () => {
  it('for 60 random pets', () => {
    parity.rows.forEach((row, i) => {
      const o = outlookFromRow(row);
      expect(o.home30).toBeCloseTo(parity.home30[i]!, 4);
      expect(o.wait100).toBeCloseTo(Math.min(parity.wait100[i]!, 1 - parity.home30[i]!), 4);
    });
  });
  it('for the kind of model that was not chosen, so a retrained file of either kind works', () => {
    for (const { model, answers } of Object.values(parity.spare)) parity.rows.forEach((row, i) => expect(run(model as never, row)).toBeCloseTo(answers[i]!, 4));
  });
  it('for the cash needed by 25 random funds', () => {
    for (const f of parity.funds) {
      expect(cashNeeded(f.amounts.map((a, i) => ({ amountSen: a * 100, chance: f.chances[i]! })))).toBe(f.needed * 100);
    }
  });
});

describe('estimates', () => {
  it('never fall when photos are added or the fee drops', () => {
    for (let n = 0; n < 10; n++) expect(outlook({ ...pet, photoCount: n + 1 }).home30).toBeGreaterThanOrEqual(outlook({ ...pet, photoCount: n }).home30 - 1e-9);
    for (const f of [50, 150, 280, 500]) expect(outlook({ ...pet, feeSen: 0 }).home30).toBeGreaterThanOrEqual(outlook({ ...pet, feeSen: f * 100 }).home30 - 1e-9);
  });
  it('only suggest changes that apply and help', () => {
    const now = outlook(pet).home30;
    for (const c of improvements(pet)) expect(c.home30).toBeGreaterThan(now);
    expect(improvements({ ...pet, photoCount: 9 }).some((c) => c.text.includes('photos'))).toBe(false);
  });
});

describe('the fund', () => {
  const one = { amountSen: 28000, chance: 0.3 };
  it('needs nothing for no covers and the full fee for one', () => {
    expect(cashNeeded([])).toBe(0);
    expect(cashNeeded([one])).toBe(28000);
  });
  it('is the exact answer: matches a full count of every outcome', () => {
    const covers = [{ amountSen: 10000, chance: 0.2 }, { amountSen: 20000, chance: 0.5 }, { amountSen: 30000, chance: 0.1 }, { amountSen: 5000, chance: 0.7 }];
    const totals: [number, number][] = [];
    for (let mask = 0; mask < 16; mask++) for (const [share, lift] of [[1 - RULES.busyShare, RULES.stress], [RULES.busyShare, RULES.stress * RULES.busyLift]] as const) {
      let p: number = share, sum = 0;
      covers.forEach((c, i) => { const q = Math.min(1, c.chance * lift); if (mask & (1 << i)) { p *= q; sum += c.amountSen; } else p *= 1 - q; });
      totals.push([sum, p]);
    }
    totals.sort((a, b) => a[0] - b[0]);
    let seen = 0;
    const want = totals.find(([, p]) => (seen += p) >= 0.99)![0];
    expect(cashNeeded(covers)).toBe(want);
  });
  it('never promises past its limits', () => {
    expect(canPromise(28000, [one], false)).toBe(true);
    expect(canPromise(27999, [one], false)).toBe(false);
    expect(canPromise(27999, [one], true)).toBe(false);
    for (const cash of [50_000, 200_000, 1_000_000]) {
      const r = reach(cash, 28000, 0.05);
      expect(r.promisedSen).toBeLessThanOrEqual(cash * RULES.maxStretch);
      expect(r.neededSen).toBeLessThanOrEqual(cash);
    }
  });
  it('puts named pets first, then the longest expected wait, and shares between rescuers', () => {
    const c = (id: string, rescuerId: string, waitRisk: number, namedAt: number | null = null): Candidate => ({ id, rescuerId, waitRisk, namedAt, namedSen: 0, amountSen: 10000, chance: 0.4 });
    const list = [c('a', 'r1', 0.9), c('b', 'r1', 0.8), c('d', 'r1', 0.7), c('e', 'r1', 0.6), c('f', 'r2', 0.1), c('g', 'r2', 0.05, 5)];
    expect(chooseCovers(1_000_000, [], list, false).map((x) => x.id)).toEqual(['g', 'a', 'b', 'd', 'f']);
    expect(chooseCovers(10_000, [], list, false).map((x) => x.id)).toEqual(['g']);
  });
});

describe('money given for one pet', () => {
  const pets: Candidate[] = [
    { id: 'miso', rescuerId: 'r1', waitRisk: 0.6, namedAt: 1, namedSen: 8000, amountSen: 18000, chance: 0.2 },
    { id: 'cheap', rescuerId: 'r2', waitRisk: 0.1, namedAt: null, namedSen: 0, amountSen: 4000, chance: 0.2 },
  ];
  const ids = (cash: number) => chooseCovers(cash - 8000, [], pets, true).map((c) => c.id);
  it('is never used to cover a cheaper pet while the chosen one waits', () => {
    expect(ids(8000)).toEqual([]);
    expect(ids(11999)).toEqual([]);
    expect(ids(12000)).toEqual(['cheap']);
    expect(ids(18000)).toEqual(['miso']);
    expect(ids(22000)).toEqual(['miso', 'cheap']);
  });
  it('always covers a pet whose fee is given in full, even when the shared money is overstretched', () => {
    const full = [{ ...pets[0]!, namedSen: 18000 }, pets[1]!];
    const busy = Array.from({ length: 3 }, () => ({ amountSen: 35000, chance: 0.9, rescuerId: 'r1' }));
    expect(chooseCovers(0, busy, full, true).map((c) => c.id)).toEqual(['miso']);
    expect(chooseCovers(-5000, busy, full, false).map((c) => c.id)).toEqual(['miso']);
  });
});

describe('what the site says about a fee', () => {
  it('never lists a covered fee as a way to a better chance', () => {
    for (const feeSen of [5000, 28000, 60000]) expect(improvements({ ...pet, feeSen, photoCount: 1, storyLength: 10, dewormed: false, vaccinated: false }).map((c) => c.text).join(' ')).not.toMatch(/fee|cover/i);
  });
  it('keeps to the money held when it is real, unless the holder says otherwise', async () => {
    const { vi } = await import('vitest');
    const allowed = async (key: string, on: string) => {
      vi.resetModules(); vi.stubEnv('STRIPE_SECRET_KEY', key); vi.stubEnv('FUND_STRETCH', on);
      const { stretchAllowed } = await import('@/lib/env'); vi.unstubAllEnvs(); return stretchAllowed;
    };
    expect(await allowed('', '')).toBe(true);
    expect(await allowed('sk_live_x', '')).toBe(false);
    expect(await allowed('sk_live_x', 'on')).toBe(true);
  });
});

describe('the fund plans for the fee being covered', () => {
  it('uses a chance that is never below the listed one', () => {
    for (const feeSen of [0, 5000, 18000, 35000, 60000]) for (const ageMonths of [2, 30, 120]) {
      const p = { ...pet, feeSen, ageMonths };
      expect(coveredChance(p)).toBeGreaterThanOrEqual(outlook(p).home30);
    }
    expect(coveredChance({ ...pet, feeSen: 35000 })).toBeCloseTo(outlook({ ...pet, feeSen: 0 }).home30, 6);
  });
});

describe('money and forms', () => {
  it('reads and writes ringgit', () => {
    expect(rm(28000)).toBe('RM\u00a0280'); expect(rm(125050)).toBe('RM\u00a01,250.50');
    for (const typed of ['RM 1,250.50', ' rm1250.50', '1250.5 ringgit', 'MYR 1,250.50', '1250,50']) expect(parseRinggit(typed)).toBe(125050);
    expect(parseRinggit('50,00')).toBe(5000); expect(parseRinggit('1,50')).toBe(150); expect(parseRinggit('1,250')).toBe(125000);
    for (const unclear of ['12,3456', '1.250,50', '1,25,000', 'RM', '5 0 x']) expect(parseRinggit(unclear)).toBeNull();
    expect([boxed(5000), boxed(5050)]).toEqual(['50', '50.50']);
    for (const bad of ['', '-5', '1.234', 'abc', '1e5', 'NaN', '9999999']) expect(parseRinggit(bad)).toBeNull();
  });
  const form = (o: Record<string, string>) => { const f = new FormData(); Object.entries(o).forEach(([k, v]) => f.set(k, v)); return f; };
  it('refuses gifts outside the limits', () => {
    for (const amount of ['19.99', '0', '25000.01', '-20']) expect(check(giftForm, form({ amount })).ok).toBe(false);
    expect(check(giftForm, form({ amount: '20', pet: '' })).ok).toBe(true);
  });
  it('checks one field when somebody leaves it, and tidies what they typed', () => {
    expect(checkField('promise', 'contact', '012-345 6789')).toEqual({ clean: '+60 12 345 6789' });
    expect(checkField('join', 'email', 'Sam@Example.com ')).toEqual({ clean: 'sam@example.com' });
    expect(checkField('join', 'email', 'sam@')?.error).toMatch(/email like/);
    expect(checkField('join', 'password', 'long enough')).toEqual({});
    expect(checkField('signIn', 'password', 'anything')).toBeNull(); // never a tick that says a password is right
    expect(checkField('pet', 'fee', 'RM 120,00')).toEqual({ clean: '120' });
    expect(checkField('pet', 'years', '4 years')).toEqual({});
    expect(checkField('pet', 'years', 'abc')?.error).toBeTruthy();
    expect(checkField('pet', 'unknown', 'x')).toBeNull();
  });
  it('strips hidden characters and keeps passwords out of what is sent back', () => {
    const r = check(applyForm, form({ pet: crypto.randomUUID(), name: 'A\u202eB\u0000C', contact: '0123456789', home: 'house' }));
    expect(r.ok && r.value.name).toBe('A B C');
    const bad = check(petForm, form({ name: '', password: 'secret' }));
    expect(bad.ok).toBe(false);
    expect(JSON.stringify(bad)).not.toContain('secret');
  });
});

describe('secrets', () => {
  it('are salted, checked, and never stored as typed', async () => {
    const [a, b] = await Promise.all([hashSecret('correct horse'), hashSecret('correct horse')]);
    expect(a).not.toBe(b); expect(a).not.toContain('correct');
    expect(same(await hashSecret('correct horse', saltOf(a)), a)).toBe(true);
    expect(same(await hashSecret('wrong horse', saltOf(a)), a)).toBe(false);
    expect(saltOf('!')).toBeUndefined();
    expect(same(await hashSecret('!', saltOf('!')), '!')).toBe(false);
  });
  it('recovery codes are long and unlike each other', () => {
    const codes = new Set(Array.from({ length: 200 }, recoveryCode));
    expect(codes.size).toBe(200);
    for (const c of codes) expect(c).toMatch(/^[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){4}$/);
  });
});

describe('an unexpected error says what is known', () => {
  it.each([
    [{ code: 'ECONNREFUSED' }, 'cannot reach its records'], [{ code: 'CONNECT_TIMEOUT' }, 'cannot reach its records'], [{ code: '57P01' }, 'cannot reach its records'],
    [{ type: 'StripeConnectionError', code: 'ECONNRESET' }, 'nothing was charged'], [{ code: '23505' }, 'A fault on our side'], [new Error('x'), 'A fault on our side'], [null, 'A fault on our side'],
  ])('%o', (e, words) => { expect(trouble(e)).toContain(words); expect(trouble(e)).toContain('Press the button again'); });
});
