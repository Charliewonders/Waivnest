import { readdirSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:net';
import type { AddressInfo } from 'node:net';
import { join as path } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

/** One test or more for every point that used to stand under "What is left" on the security page. */
const jar = new Map<string, string>();
let address = ''; // the visitor's, as Vercel would write it
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined), set: (k: string, v: string) => jar.set(k, v), delete: ({ name }: { name: string }) => jar.delete(name) }),
  headers: async () => new Headers(address ? { 'x-vercel-forwarded-for': address } : {}),
}));
/** What a page starts after it has answered. */
const later: Promise<unknown>[] = [];
vi.mock('next/server', () => ({ after: (work: () => Promise<unknown>) => { later.push(work()); } }));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/navigation', () => ({ redirect: (to: string) => { throw new Error(`redirect ${to}`); } }));

const { db } = await import('@/lib/db');
const { env } = await import('@/lib/env');
const { addressFrom } = await import('@/lib/limits');
const { mayAsk, queueMail, sendMail } = await import('@/lib/mail');
const auth = await import('@/lib/auth');
const p = await import('@/lib/promises');
const s = await import('@/lib/service');
const act = await import('@/app/actions');
const photo = await import('@/app/photo/[id]/route');

const sql = db();
const PAGE = { url: 'https://shelter.example.org/donate', name: 'Shelter A' };
const DAY = 86_400_000;
let rescuer = '', desk = '';
const proof = () => ({ by: desk, proof: 'registry', lookedAt: 'Register of Societies entry', reached: 'Phone number in the register' });

const addPet = async (over: Record<string, unknown> = {}): Promise<string> => {
  const code = p.letters(6);
  const [r] = await sql<{ id: string }[]>`insert into waivnest.pets ${sql({ code, slug: code.toLowerCase(), owner_id: rescuer, name: 'Teh', species: 'cat', age_months: 48, sex: 'male', size: 'medium', coat: 'short', health: 'healthy', fee_sen: 30000, p30: 0.4, p30_covered: 0.5, p100: 0.4, model_version: 'x', review: 'approved', ...over })} returning id`;
  return r!.id;
};
const row = async (link: string) => (await sql`select * from waivnest.promises where token = ${link}`)[0]!;
const kinds = async () => (await sql`select kind from waivnest.ledger order by seq`).map((l) => l.kind as string);
const ask = (petId: string, contact = '+60123456789') => p.makePromise({ petId, name: 'A Donor', contact });
const promise = async (petId: string, contact?: string) => { const link = await ask(petId, contact); await p.answerCheck((await row(link)).check_token); return link; };
const adopt = async (petId: string, contact = '+60198765432', adopterAt = 'home', rescuerAt = 'shelter') => {
  const link = await s.apply({ petId, name: 'An adopter', contact, home: 'house', message: '', from: adopterAt });
  const [a] = await sql<{ id: string }[]>`select id from waivnest.applications where token = ${link}`;
  await s.chooseHome(rescuer, a!.id);
  await s.confirmAsAdopter(link, adopterAt);
  await s.confirmAsRescuer(rescuer, a!.id, rescuerAt);
  return { link, id: a!.id };
};
const held = async (id: string) => (await sql<{ held: boolean; warnings: string[] }[]>`select held, warnings from waivnest.applications where id = ${id}`)[0]!;
const waitOver = async () => { await sql`update waivnest.promises set pay_from = now() where status = 'home'`; await s.upkeep(); };
/** Gets the "first adoption" check out of the way, the way the desk would. */
const known = async () => { const pet = await addPet(); await promise(pet, 'first@example.com'); const a = await adopt(pet, 'firsthome@example.com', 'a', 'b'); await s.judge(a.id, true, desk); };

/** A mailbox that only listens. It speaks just enough SMTP for one message at a time. */
let box: Server;
const inbox: string[] = [];
beforeAll(async () => {
  box = createServer((c) => {
    let data = false, text = '';
    c.write('220 box\r\n');
    c.on('data', (d) => {
      for (const l of d.toString().split('\r\n')) {
        if (data) { if (l === '.') { inbox.push(text.replace(/=\r?\n/g, '').replace(/=3D/g, '=')); data = false; text = ''; c.write('250 ok\r\n'); } else text += `${l}\n`; continue; }
        if (/^EHLO/.test(l)) c.write('250-box\r\n250 AUTH PLAIN\r\n');
        else if (/^AUTH/.test(l)) c.write('235 ok\r\n');
        else if (/^DATA/.test(l)) { data = true; c.write('354 go\r\n'); }
        else if (/^QUIT/.test(l)) c.end('221 bye\r\n');
        else if (l) c.write('250 ok\r\n');
      }
    });
    c.on('error', () => {});
  });
  await new Promise<void>((ok) => box.listen(0, '127.0.0.1', ok));
});
const mail = (on: boolean) => { env.mailUser = on ? 'waivnest@example.com' : ''; env.mailPassword = on ? 'local-only' : ''; env.mailFrom = 'waivnest@example.com'; env.mailHost = '127.0.0.1'; env.mailPort = (box.address() as AddressInfo).port; };
const linkIn = (text: string, kind: string) => text.match(new RegExp(`/${kind}/([\\w-]+)`))![1]!;

beforeEach(async () => {
  await sql.unsafe(`set search_path to waivnest; alter table ledger disable trigger all;
    truncate mails, mail_links, identity_checks, promises, gift_uses, payouts, covers, applications, gifts, ledger, sessions, webhook_events, settings, pets, photos, users, rate_limits cascade; alter table ledger enable trigger all; reset search_path`);
  const rows = await sql<{ id: string }[]>`insert into waivnest.users (email, name, role, password_hash, recovery_hash) values ('shelter@example.com', 'Shelter A', 'rescuer', '!', '!'), ('desk@example.com', 'Desk', 'admin', '!', '!') returning id`;
  rescuer = rows[0]!.id; desk = rows[1]!.id;
  await p.savePayPage(rescuer, PAGE);
  await s.approvePayPage(rescuer, PAGE, proof());
  jar.clear(); inbox.length = 0; later.length = 0; mail(false); address = ''; env.onVercel = false;
});
afterAll(async () => { await sql.end(); box.close(); });

describe('1. email', () => {
  it('lets a rescuer who lost the password and the recovery code back in with one link', async () => {
    mail(true);
    await auth.join({ name: 'Mei', email: 'mei@example.com', area: 'Ipoh', password: 'first password' });
    await auth.askForLink('mei@example.com');
    await sendMail();
    const link = linkIn(inbox.find((m) => m.includes('Set a new'))!, 'recover');
    expect(await auth.linkWorks(link, 'password')).toBe(true);
    expect(await auth.linkWorks(link, 'email')).toBe(false);
    expect(await auth.recoverByLink(link, 'second password')).toMatch(/^\w{4}-/);
    await expect(auth.recoverByLink(link, 'third password')).rejects.toThrow(/used or is too old/);
    await expect(auth.signIn('mei@example.com', 'first password')).rejects.toThrow(s.Problem);
    await auth.signIn('mei@example.com', 'second password');
  });
  it('sends nothing to an address without an account, and no link works after its hour', async () => {
    mail(true);
    await auth.askForLink('nobody@example.com');
    expect(await sql`select 1 from waivnest.mails`).toHaveLength(0);
    await auth.join({ name: 'Mei', email: 'mei@example.com', area: '', password: 'first password' });
    await auth.askForLink('mei@example.com');
    await sql`update waivnest.mail_links set expires_at = now()`;
    await sendMail();
    await expect(auth.recoverByLink(linkIn(inbox.find((m) => m.includes('Set a new'))!, 'recover'), 'second password')).rejects.toThrow(s.Problem);
  });
  it('writes to a rescuer about a new request, but only at an address that was confirmed', async () => {
    mail(true);
    const pet = await addPet(), request = { petId: pet, name: 'Sam', contact: 'sam@example.com', home: 'house', message: 'Bring the big box' };
    await s.apply(request);
    expect(await sql`select 1 from waivnest.mails`).toHaveLength(0);
    await sql`update waivnest.users set email_checked_at = now() where id = ${rescuer}`;
    await s.apply(request); await sendMail();
    expect(inbox).toHaveLength(1);
    expect(inbox[0]).toContain('To: shelter@example.com');
    expect(inbox[0]).toContain(`/desk/${pet}`);
    expect(inbox[0]).not.toContain('sam@example.com'); // contacts stay on the site
    expect(await sql`select 1 from waivnest.mails`).toHaveLength(0);
  });
  it('stops at ten a day to one person, and does nothing at all while no mailbox is set up', async () => {
    mail(true);
    for (let i = 0; i < 12; i++) await queueMail(sql, 'one@example.com', `No ${i}`, ['x']);
    await sendMail();
    expect(inbox).toHaveLength(10);
    mail(false);
    await queueMail(sql, 'one@example.com', 'Off', ['x']);
    expect(await sql`select 1 from waivnest.mails`).toHaveLength(0);
  });
  it('sends each email once and keeps the site answering, with many senders at the same time', async () => {
    mail(true);
    for (let i = 0; i < 30; i++) await queueMail(sql, `person${i}@example.com`, `Many ${i}`, ['x']);
    await Promise.all(Array.from({ length: 12 }, () => sendMail()));
    expect(new Set(inbox.map((m) => m.match(/^To: (.+)$/m)![1])).size).toBe(30);
    expect(inbox).toHaveLength(30);
  }, 15_000);
  it('waits before it tries an email again, and stops after five tries', async () => {
    mail(true);
    await queueMail(sql, 'one@example.com', 'Later', ['x']);
    await sql`update waivnest.mails set tries = 4, try_after = now() + interval '1 hour'`;
    await sendMail(); expect(inbox).toHaveLength(0); // not yet
    await sql`update waivnest.mails set tries = 5, try_after = now()`; await sendMail(); expect(inbox).toHaveLength(0); // enough
    await sql`update waivnest.mails set tries = 4`; await sendMail(); expect(inbox).toHaveLength(1);
  });
  it('cannot be made to write extra headers', async () => {
    mail(true);
    await queueMail(sql, 'one@example.com', 'Hello\r\nBcc: many@example.com', ['x']); await sendMail();
    expect(inbox[0]).not.toMatch(/^Bcc:/m);
  });
});

describe('1b. a stranger who types your email', () => {
  const as = (who: string) => { env.onVercel = true; address = who; };
  const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
  const askForReset = async (email = 'mei@example.com') => { const r = await act.emailLink({}, form({ email })); await Promise.all(later.splice(0)); return r; };
  const resets = () => inbox.filter((m) => m.includes('Set a new'));
  const mei = async () => { mail(true); await auth.join({ name: 'Mei', email: 'mei@example.com', area: 'Ipoh', password: 'first password' }); await sendMail(); jar.clear(); inbox.length = 0; };
  const minutesPass = (n: number) => sql`update waivnest.mail_links set expires_at = expires_at - make_interval(mins => ${n})`;

  it('cannot use up the asks for a new password: the owner is still answered and gets a working link', async () => {
    await mei(); as('6.6.6.6');
    for (let i = 0; i < 8; i++) { await askForReset(); await minutesPass(6); }
    expect((await askForReset()).problem).toMatch(/Too many tries/);
    as('7.7.7.7');
    for (let i = 0; i < 8; i++) { await askForReset(); await minutesPass(6); }
    const before = resets().length;
    as('9.9.9.9');
    expect((await askForReset()).problem).toBeUndefined();
    expect(resets()).toHaveLength(before + 1);
    await auth.recoverByLink(linkIn(resets().at(-1)!, 'recover'), 'second password');
  });
  it('cannot fill the mailbox: a link from the last few minutes is not sent twice, and it works for the owner', async () => {
    await mei(); as('6.6.6.6'); await askForReset(); as('9.9.9.9'); await askForReset(); await askForReset();
    expect(resets()).toHaveLength(1);
    await auth.recoverByLink(linkIn(resets()[0]!, 'recover'), 'second password');
    await askForReset(); // the link was used, so a new one is sent at once
    expect(resets()).toHaveLength(2);
  });
  it('cannot stop a password link, a confirmation or a promise link by filling the day with other emails', async () => {
    await mei();
    for (let i = 0; i < 15; i++) await queueMail(sql, 'mei@example.com', `Noise ${i}`, ['x']);
    await sendMail(); inbox.length = 0;
    await askForReset();
    const [user] = await sql<{ id: string }[]>`select id from waivnest.users where email = 'mei@example.com'`;
    await auth.sendConfirmation({ id: user!.id, name: 'Mei', email: 'mei@example.com' } as Parameters<typeof auth.sendConfirmation>[0]);
    await ask(await addPet(), 'mei@example.com'); await sendMail();
    expect(inbox.map((m) => m.match(/^Subject: (.+)$/m)![1])).toEqual(['Set a new Waivnest password', 'Confirm your email for Waivnest', 'Confirm your promise for Teh']);
  });
  it('is stopped after six asks a day for one email and twenty in all, and nobody else is', async () => {
    as('6.6.6.6');
    for (let i = 0; i < 6; i++) await mayAsk('mei@example.com');
    await expect(mayAsk('mei@example.com')).rejects.toThrow(/Too many tries\. Wait \d+ (hours?|minutes?)/);
    for (let i = 0; i < 13; i++) await mayAsk(`other${i}@example.com`);
    await expect(mayAsk('last@example.com')).rejects.toThrow(/Too many tries/);
    as('9.9.9.9'); await mayAsk('mei@example.com');
    expect((await sql`select key from waivnest.rate_limits where key like '%mei%' or key like '%9.9.9.9%'`)).toHaveLength(0); // neither is written down
  });
  it('cannot use up the day for everybody: links for a new password have their own share, and the rest waits for tomorrow', async () => {
    await mei();
    const slot = Math.floor(Date.now() / 1000 / 86_400) * 86_400;
    for (const kind of ['news', 'asked']) await sql`insert into waivnest.rate_limits (key, slot, hits) values (${`mail:${kind}`}, ${slot}, 150) on conflict (key, slot) do update set hits = 150`;
    await queueMail(sql, 'one@example.com', 'News', ['x']); await queueMail(sql, 'one@example.com', 'Asked', ['x'], 'asked');
    await askForReset();
    expect(inbox).toHaveLength(1); expect(resets()).toHaveLength(1);
    const waiting = await sql<{ tries: number; hours: number }[]>`select tries, extract(epoch from try_after - now()) / 3600 as hours from waivnest.mails`;
    expect(waiting).toHaveLength(2);
    for (const w of waiting) { expect(w.tries).toBe(0); expect(Number(w.hours)).toBeGreaterThan(0); expect(Number(w.hours)).toBeLessThanOrEqual(24); }
    await sql`delete from waivnest.rate_limits`; await sql`update waivnest.mails set try_after = now()`; await sendMail();
    expect(inbox).toHaveLength(3);
  });
  it('gets the same answer whether or not the email has an account', async () => {
    await mei(); as('6.6.6.6');
    expect(await askForReset()).toEqual(await askForReset('nobody@example.com'));
  });
});

describe('1c. pet photos', () => {
  const get = (id: string, search = '') => photo.GET(new Request(`https://waivnest.example/photo/${id}${search}`), { params: Promise.resolve({ id }) });
  const picture = async () => {
    const sharp = (await import('sharp')).default;
    const bytes = await sharp({ create: { width: 400, height: 400, channels: 3, background: '#a06040' } }).webp().toBuffer();
    const [f] = await sql<{ id: string }[]>`insert into waivnest.photos (owner_id, bytes, width, height) values (${rescuer}, ${bytes}, 400, 400) returning id`;
    await addPet({ photo_ids: [f!.id] });
    return f!.id;
  };
  it('load, large and small, and may be kept by the content network', async () => {
    const id = await picture(); env.onVercel = true; address = '9.9.9.9';
    for (const search of ['', '?small']) {
      const r = await get(id, search);
      expect(r.status).toBe(200); expect(r.headers.get('content-type')).toBe('image/webp');
      expect(r.headers.get('cache-control')).toBe('public, max-age=86400, s-maxage=600');
    }
    expect((await (await get(id, '?small')).arrayBuffer()).byteLength).toBeLessThan((await (await get(id)).arrayBuffer()).byteLength);
  });
  it('stop for one visitor who asks for too many, for a minute, and for nobody else', async () => {
    const id = await picture(); env.onVercel = true; address = '6.6.6.6';
    for (let i = 0; i < 6; i++) expect((await Promise.all(Array.from({ length: 50 }, () => get(id)))).every((r) => r.status === 200)).toBe(true); // 150 pets in a minute, each photo and its small copy
    const over = await get(id);
    expect(over.status).toBe(429); expect(over.headers.get('retry-after')).toBe('60');
    expect(over.headers.get('cache-control')).toBe('no-store'); // or the network would show it to others
    address = '9.9.9.9'; expect((await get(id)).status).toBe(200);
    address = '6.6.6.6'; await sql`update waivnest.rate_limits set slot = slot - 60`; expect((await get(id)).status).toBe(200);
  });
  it('cannot be asked for again and again under made-up addresses, and those cost no database work', async () => {
    const id = await picture(); env.onVercel = true; address = '6.6.6.6';
    for (const search of ['?small&x=1', '?x=1', '?small=1', '?SMALL']) expect((await get(id, search)).status).toBe(404);
    expect((await get('not-a-photo')).status).toBe(404);
    expect(await sql`select 1 from waivnest.rate_limits`).toHaveLength(0);
    expect((await get('11111111-1111-4111-8111-111111111111')).status).toBe(404);
  });
});

describe('2. false adoptions', () => {
  it('holds the first paid adoption until the desk has looked, however long the wait', async () => {
    const pet = await addPet(), link = await promise(pet), a = await adopt(pet);
    expect(await held(a.id)).toEqual({ held: true, warnings: ['First paid adoption from this rescuer'] });
    await waitOver();
    expect((await row(link)).status).toBe('home');
    await s.judge(a.id, true, desk); await waitOver();
    expect((await row(link)).status).toBe('due');
  });
  it('lets an ordinary second adoption through and stops the ones with a warning sign', async () => {
    await known();
    const run = async (contact: string, a = 'home', r = 'shelter', donor?: string) => { const pet = await addPet(); await promise(pet, donor ?? `${p.letters(5).toLowerCase()}@example.com`); return held((await adopt(pet, contact, a, r)).id); };
    expect((await run('+60 11-1111 1111')).held).toBe(false);
    await sql`update waivnest.promises set status = 'kept' where status = 'home'`;
    expect((await run('011 1111 1111')).warnings).toEqual(['The same person has adopted from this rescuer before']);
    expect((await run('Shelter@Example.com')).warnings).toEqual(['The adopter gave the rescuer’s own contact']);
    expect((await run('friend@example.com', 'home', 'shelter', 'friend@example.com')).warnings).toEqual(['The adopter and the donor gave the same contact']);
    await sql`update waivnest.promises set status = 'kept' where status = 'home'`;
    expect((await run('other@example.com', 'same', 'same')).warnings).toEqual(['The adopter and the rescuer used the same internet address']);
  });
  it('undoes an adoption the desk finds false: nobody pays and the listing is hidden', async () => {
    const pet = await addPet(), link = await promise(pet), a = await adopt(pet);
    await s.judge(a.id, false, desk);
    expect((await row(link)).status).toBe('ended');
    expect((await sql`select status, review from waivnest.pets where id = ${pet}`)[0]).toEqual({ status: 'listed', review: 'waiting' });
    await expect(s.judge(a.id, true, desk)).rejects.toThrow(/already been decided/);
  });
  it('stops the money when the adopter says the pet is not there', async () => {
    const pet = await addPet(), link = await promise(pet), a = await adopt(pet);
    await s.notWithMe(a.link);
    expect((await row(link)).status).toBe('ended');
    await expect(s.notWithMe(a.link)).rejects.toThrow(s.Problem);
  });
  it('lets the adopter speak up for as long as the money has not moved, even after the wait', async () => {
    const pet = await addPet(), link = await promise(pet), a = await adopt(pet);
    await sql`update waivnest.pets set adopted_at = now() - interval '20 days' where id = ${pet}`; await waitOver();
    await s.notWithMe(a.link);
    expect((await row(link)).status).toBe('ended');
  });
  it('approves no payment page without a written check, and keeps every check', async () => {
    const [c] = await sql`select user_id, checked_by, proof, looked_at from waivnest.identity_checks`;
    expect(c).toMatchObject({ user_id: rescuer, checked_by: desk, proof: 'registry' });
    await expect(sql`insert into waivnest.identity_checks (user_id, proof, looked_at, reached) values (${rescuer}, 'none', 'xxx', 'xxx')`).rejects.toThrow();
  });
  it('pays nobody real money from the fund before the rescuer is checked, the wait is over and the adoption is cleared', async () => {
    env.live = true;
    try {
      await s.turnDownPayPage(rescuer); // back to the fund, and unknown again
      const pet = await addPet();
      await expect(s.createGift({ amountSen: 30000, petId: pet, donorName: '', utm: {} })).rejects.toThrow(s.Problem);
      await s.checkIdentity(rescuer, proof());
      const g = await s.createGift({ amountSen: 30000, petId: pet, donorName: '', utm: {} });
      await s.receiveGift(g.id, { amountSen: 30000, currency: 'myr' });
      const a = await adopt(pet);
      const [out] = await sql<{ id: string }[]>`select id from waivnest.payouts`;
      await expect(s.recordPayout(out!.id, 'BANK-1')).rejects.toThrow(/holding period/);
      await sql`update waivnest.payouts set due_at = now()`;
      await expect(s.recordPayout(out!.id, 'BANK-1')).rejects.toThrow(/whether this adoption is real/);
      await s.judge(a.id, true, desk);
      await sql`update waivnest.users set identity_at = null where id = ${rescuer}`;
      await expect(s.recordPayout(out!.id, 'BANK-1')).rejects.toThrow(/who this rescuer is/);
      await s.checkIdentity(rescuer, proof());
      await s.recordPayout(out!.id, 'BANK-1');
      expect((await kinds()).at(-1)).toBe('payout');
      await expect(s.cameBack(rescuer, pet)).rejects.toThrow(/already been paid/);
    } finally { env.live = false; }
  });
});

describe('3. direct fees have the fund’s wait and limit', () => {
  it('asks for no money for 14 days, then gives 7 days to pay', async () => {
    await known();
    const pet = await addPet(), link = await promise(pet); await adopt(pet);
    let r = await row(link);
    expect(r.status).toBe('home');
    expect(r.pay_from.getTime() - Date.now()).toBeGreaterThan(13.9 * DAY);
    await expect(p.saidPaid(link, 'BANK-1234')).rejects.toThrow(s.Problem);
    await sql`update waivnest.promises set pay_from = now() + interval '1 minute' where token = ${link}`; await s.upkeep();
    expect((await row(link)).status).toBe('home');
    await waitOver(); r = await row(link);
    expect(r.status).toBe('due');
    expect(r.due_at.getTime() - Date.now()).toBeGreaterThan(6.9 * DAY);
  });
  it('promises RM 350 at most', async () => {
    expect((await row(await ask(await addPet({ fee_sen: 90000 })))).amount_sen).toBe(35000);
    expect((await row(await ask(await addPet({ fee_sen: 12000 })))).amount_sen).toBe(12000);
  });
  it('owes nothing when the pet comes back during the wait', async () => {
    const pet = await addPet(), link = await promise(pet); await adopt(pet);
    await s.cameBack(rescuer, pet);
    expect((await row(link)).status).toBe('ended');
    await expect(s.cameBack(desk, pet)).rejects.toThrow(s.Problem);
  });
});

describe('4. a donor who does not answer', () => {
  it('neither holds a pet nor reaches the public ledger', async () => {
    const pet = await addPet(), joke = await ask(pet, '+60111111111'), real = await ask(pet, 'real@example.com');
    expect(await kinds()).toEqual([]);
    await p.answerCheck((await row(real)).check_token);
    expect([(await row(real)).status, (await row(joke)).status]).toEqual(['open', 'ended']);
    expect(await kinds()).toEqual(['promise_made']);
    await expect(p.answerCheck((await row(joke)).check_token)).rejects.toThrow(/does not need your promise/);
    expect(await p.answerCheck((await row(real)).check_token)).toBe(real); // pressed twice
    expect(await kinds()).toEqual(['promise_made']);
  });
  it('never stops an honest donor, however many jokes came first', async () => {
    const pet = await addPet();
    for (let i = 0; i < 12; i++) await ask(pet, `+6011000000${10 + i}`);
    const honest = await ask(pet, 'honest@example.com');
    await p.answerCheck((await row(honest)).check_token);
    expect((await row(honest)).status).toBe('open');
  });
  it('can have one promise waiting for each pet, so a new one replaces the old', async () => {
    const pet = await addPet(), by = (contact: string, from: string) => p.makePromise({ petId: pet, name: 'Joker', contact, from });
    const a = await by('a@example.com', 'visitor-1'), b = await by('b@example.com', 'visitor-1'), c = await by('b@example.com', 'visitor-2');
    expect([(await row(a)).status, (await row(b)).status, (await row(c)).status]).toEqual(['ended', 'ended', 'new']);
    expect((await row(a)).from_key).toBe('');
  });
  it('cannot use up the promises of somebody whose number they typed', async () => {
    for (let i = 0; i < 4; i++) await ask(await addPet(), 'victim@example.com');
    const mine = await promise(await addPet(), 'victim@example.com');
    expect((await row(mine)).status).toBe('open');
  });
  it('is forgotten after 3 days', async () => {
    const pet = await addPet(), first = await ask(pet, 'a0@example.com');
    await sql`update waivnest.promises set expires_at = now()`;
    await expect(p.answerCheck((await row(first)).check_token)).rejects.toThrow(s.Problem);
    await s.upkeep();
    expect((await row(first)).status).toBe('ended');
    expect(await kinds()).toEqual([]);
  });
  it('does not lock a rescuer out by never paying', async () => {
    for (let i = 0; i < 3; i++) await promise(await addPet(), `gone${i}@example.com`);
    await expect(ask(await addPet(), 'next@example.com')).rejects.toThrow(/as many promises/);
    await sql`update waivnest.promises set status = 'missed', closed_at = now()`;
    await promise(await addPet(), 'next@example.com');
  });
  it('cannot confirm from their own page, because the link is only in the message', () => {
    const page = readFileSync(path(__dirname, '../src/app/promise/[token]/page.tsx'), 'utf8');
    expect(page).not.toContain('check_token');
  });
});

describe('5. "the money never arrived"', () => {
  const paid = async () => { await known(); const pet = await addPet(), link = await promise(pet); await adopt(pet, `${p.letters(6)}@example.com`); await waitOver(); await p.saidPaid(link, 'FPX-20271227-88'); return { pet, link, id: (await row(link)).id as string }; };
  it('needs a receipt number from the donor', async () => {
    const { link } = await paid();
    expect(await row(link)).toMatchObject({ status: 'sent', receipt: 'FPX-20271227-88' });
    await sql`update waivnest.promises set status = 'due'`;
    for (const bad of ['', 'abc', '<script>', 'x'.repeat(61)]) await expect(p.saidPaid(link, bad)).rejects.toThrow(/receipt/);
  });
  it('goes to the desk when the donor disagrees, and pauses new promises to that rescuer', async () => {
    const { link, id } = await paid(), waiting = await ask(await addPet(), 'next@example.com');
    await expect(p.askToLook(link)).rejects.toThrow(s.Problem);
    await p.answerPromise(rescuer, id, 'not-received'); await p.askToLook(link);
    expect((await row(link)).status).toBe('asked');
    await expect(ask(await addPet(), 'more@example.com')).rejects.toThrow(/looking into a payment/);
    await expect(p.answerCheck((await row(waiting)).check_token)).rejects.toThrow(/looking into a payment/);
    expect(await s.decidePayment(id, 'paid')).toMatch(/marked as paid/);
    expect((await row(link)).status).toBe('kept');
    await p.answerCheck((await row(waiting)).check_token);
  });
  it('goes to the desk by itself when the rescuer stays silent for 7 days', async () => {
    const { link } = await paid();
    await sql`update waivnest.promises set sent_at = now() - interval '6 days' where token = ${link}`; await s.upkeep();
    expect((await row(link)).status).toBe('sent');
    await sql`update waivnest.promises set sent_at = now() - interval '7 days' where token = ${link}`; await s.upkeep();
    expect((await row(link)).status).toBe('asked');
  });
  it('takes the payment page from a rescuer who is wrong twice', async () => {
    const { link, id } = await paid();
    await p.answerPromise(rescuer, id, 'not-received'); await p.askToLook(link); await s.decidePayment(id, 'paid');
    const pet = await addPet(), next = await promise(pet, 'n@example.com'); await adopt(pet, 'm@example.com'); await waitOver(); await p.saidPaid(next, 'FPX-2');
    const second = (await row(next)).id as string;
    await p.answerPromise(rescuer, second, 'not-received'); await p.askToLook(next);
    expect(await s.decidePayment(second, 'paid')).toMatch(/wrong 2 times/);
    expect((await sql`select pay_url, identity_at from waivnest.users where id = ${rescuer}`)[0]).toEqual({ pay_url: '', identity_at: null });
  });
  it('counts a rescuer as wrong when they give in only after the desk was asked', async () => {
    const { link, id } = await paid();
    const lie = async (l: string, i: string) => { await p.answerPromise(rescuer, i, 'not-received'); await p.askToLook(l); return s.rescuerAnswers(rescuer, i, 'received'); };
    expect(await lie(link, id)).toBe('The fee is marked as received.');
    const pet = await addPet(), next = await promise(pet, 'n@example.com'); await adopt(pet, 'm@example.com'); await waitOver(); await p.saidPaid(next, 'FPX-2');
    expect(await lie(next, (await row(next)).id)).toMatch(/2 times/);
    expect((await sql`select pay_url from waivnest.users where id = ${rescuer}`)[0]!.pay_url).toBe('');
  });
  it('keeps every receipt number when a donor pays again', async () => {
    const { link, id } = await paid();
    await p.answerPromise(rescuer, id, 'not-received'); await p.saidPaid(link, 'SECOND-2');
    expect(await row(link)).toMatchObject({ receipt: 'SECOND-2', earlier_receipts: ['FPX-20271227-88'] });
  });
  it('asks the donor again when the desk finds no payment, and only once', async () => {
    const { link, id } = await paid();
    await p.answerPromise(rescuer, id, 'not-received'); await p.askToLook(link);
    await s.decidePayment(id, 'unpaid');
    expect((await row(link)).status).toBe('due');
    await expect(p.askToLook(link)).rejects.toThrow(s.Problem);
    await expect(s.decidePayment(id, 'paid')).rejects.toThrow(/already been decided/);
    await p.saidPaid(link, 'FPX-second-try'); await p.answerPromise(rescuer, id, 'not-received'); await p.askToLook(link); // a new payment can be looked into again
    expect((await row(link)).status).toBe('asked');
  });
});

describe('6. the sign-up form', () => {
  const join = (password: string) => auth.join({ name: 'Mei', email: 'mei@example.com', area: '', password });
  it('answers the same whether or not the email has an account', async () => {
    expect(await join('first password')).toMatch(/^\w{4}-/);
    jar.clear();
    expect(await join('another password')).toMatch(/^\w{4}-/);
    expect(await sql`select 1 from waivnest.users where email = 'mei@example.com'`).toHaveLength(2);
  });
  it('does the same amount of work both times, so a stopwatch learns nothing', async () => {
    const time = async (email: string) => { const t = performance.now(); await auth.join({ name: 'Mei', email, area: '', password: crypto.randomUUID() }); return performance.now() - t; };
    await time('warm@example.com');
    const mid = async (email: (i: number) => string) => { const all = []; for (let i = 0; i < 7; i++) all.push(await time(email(i))); return all.sort((a, b) => a - b)[3]!; };
    const taken = await mid(() => 'warm@example.com'), free = await mid((i) => `free${i}@example.com`);
    expect(Math.max(taken, free) / Math.min(taken, free)).toBeLessThan(1.5);
  });
  it('keeps two accounts with one email apart: each password and code opens its own', async () => {
    const first = (await join('first password'))!, second = (await join('another password'))!;
    const who = async () => (await auth.currentUser())?.id;
    await auth.signIn('mei@example.com', 'first password'); const a = [...jar.values()][0];
    await auth.signIn('mei@example.com', 'another password'); const b = [...jar.values()][0];
    expect(a).not.toBe(b); expect(await who()).toBeTruthy();
    const owner = async (session: string | undefined) => (await sql`select user_id from waivnest.sessions where token_hash = ${(await import('@/lib/tokens')).sha256(session!)}`)[0]?.user_id;
    expect(await owner(a)).not.toBe(await owner(b));
    await auth.recover('mei@example.com', first, 'third password');
    await auth.signIn('mei@example.com', 'another password');
    await expect(auth.signIn('mei@example.com', 'first password')).rejects.toThrow(s.Problem);
    await auth.recover('mei@example.com', ` ${second.replaceAll('-', ' ').toLowerCase()} `, 'fourth password');
  });
  it('still takes a recovery code from before the groups became four long', async () => {
    await join('first password');
    const { hashSecret } = await import('@/lib/tokens');
    await sql`update waivnest.users set recovery_hash = ${await hashSecret('ABCDE-FGHJK-MNPQR-STUVW')} where email = 'mei@example.com'`;
    await auth.recover('mei@example.com', 'abcde fghjk mnpqr stuvw', 'second password');
    await auth.signIn('mei@example.com', 'second password');
  });
  it('signs in instead of making a third account when both email and password are known', async () => {
    await join('first password');
    expect(await join('first password')).toBeNull();
    expect(await sql`select 1 from waivnest.users where email = 'mei@example.com'`).toHaveLength(1);
  });
  it('lets one account per email be the confirmed one', async () => {
    mail(true);
    await join('first password'); await join('another password'); await sendMail();
    const links = inbox.map((m) => linkIn(m, 'confirm-email'));
    await auth.confirmEmail(links[0]!);
    await expect(auth.confirmEmail(links[1]!)).rejects.toThrow(/earlier account/);
    await expect(auth.confirmEmail(links[0]!)).rejects.toThrow(/used or is too old/);
  });
});

describe('7. visitor limits', () => {
  const from = (h: Record<string, string>, onVercel: boolean, proxies = 0) => addressFrom(new Headers(h), { onVercel, proxies });
  it('believe only Vercel’s own header on Vercel', () => {
    expect(from({ 'x-vercel-forwarded-for': '9.9.9.9', 'x-forwarded-for': '1.1.1.1' }, true)).toBe('9.9.9.9');
    expect(from({ 'x-forwarded-for': '1.1.1.1', 'x-real-ip': '1.1.1.1' }, true)).toBe('unknown');
  });
  it('ignore what a visitor writes on any other host', () => {
    expect(from({ 'x-forwarded-for': '1.1.1.1', 'x-vercel-forwarded-for': '2.2.2.2' }, false)).toBe('unknown');
    expect(from({ 'x-forwarded-for': 'forged, 1.1.1.1, 8.8.8.8' }, false, 1)).toBe('8.8.8.8');
    expect(from({ 'x-forwarded-for': 'forged, 8.8.8.8, 10.0.0.1' }, false, 2)).toBe('8.8.8.8');
    expect(from({ 'x-forwarded-for': '8.8.8.8' }, false, 2)).toBe('unknown');
  });
});

describe('links to other websites', () => {
  it('all go through the one component that opens a new tab', () => {
    const files = readdirSync(path(__dirname, '../src'), { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f));
    for (const f of files) {
      const text = readFileSync(path(__dirname, '../src', f), 'utf8');
      if (f.endsWith('Out.tsx')) { expect(text).toContain('target="_blank" rel="noopener noreferrer nofollow"'); continue; }
      expect(text, f).not.toMatch(/<a\b[^>]*href=("https?:|\{(?![`"']?[/#]))/);
      expect(text, f).not.toMatch(/<Link\b[^>]*href="https?:/);
      expect(text, f).not.toMatch(/window\.open|location\.(href|assign|replace)/);
      expect(text, f).not.toMatch(/redirect\((['"`]https?:|[^)]*url)/i);
    }
  });
});
