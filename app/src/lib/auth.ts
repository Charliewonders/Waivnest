import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { db, type Tx } from './db';
import { env } from './env';
import { Problem } from './problem';
import { mailOn, queueMail } from './mail';
import { hashSecret, recoveryCode, recoveryForms, same, saltOf, sha256, token } from './tokens';

const COOKIE = env.siteUrl.startsWith('https://') ? '__Host-waivnest' : 'waivnest';
const DAYS = 14;

export interface User { id: string; name: string; email: string; area: string; role: 'rescuer' | 'admin'; email_checked_at: Date | null }

export const currentUser = cache(async (): Promise<User | null> => {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return null;
  const [user] = await db()<User[]>`
    select u.id, u.name, u.email, u.area, u.role, u.email_checked_at from waivnest.sessions s join waivnest.users u on u.id = s.user_id
    where s.token_hash = ${sha256(value)} and s.expires_at > now()`;
  return user ?? null;
});

export async function requireUser(): Promise<User> {
  return (await currentUser()) ?? redirect('/sign-in');
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (user.role !== 'admin') redirect('/desk');
  return user;
}

async function startSession(userId: string): Promise<void> {
  const value = token(32);
  await db()`insert into waivnest.sessions (token_hash, user_id, expires_at) values (${sha256(value)}, ${userId}, now() + make_interval(days => ${DAYS}))`;
  (await cookies()).set(COOKIE, value, { httpOnly: true, secure: COOKIE.startsWith('__Host'), sameSite: 'lax', path: '/', maxAge: DAYS * 86_400 });
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  const value = jar.get(COOKIE)?.value;
  if (value) await db()`delete from waivnest.sessions where token_hash = ${sha256(value)}`;
  jar.delete({ name: COOKIE, path: '/', secure: COOKIE.startsWith('__Host') });
}

/**
 * Several accounts may give the same email. That way nothing on the site, not even the time an
 * answer takes, tells a stranger whether an email is in use. Accounts with the same email share
 * their salts, so one comparison covers all of them, and the password says which one is meant.
 */
interface Known { id: string; password_hash: string; recovery_hash: string }
const accounts = (sql: Tx | ReturnType<typeof db>, email: string) => sql<Known[]>`
  select id, password_hash, recovery_hash from waivnest.users where email = ${email} order by email_checked_at nulls last, created_at, id`;

async function find(sql: Tx | ReturnType<typeof db>, email: string, secret: string, kind: 'password_hash' | 'recovery_hash') {
  const known = await accounts(sql, email);
  const hash = await hashSecret(secret, known.map((k) => saltOf(k[kind])).find(Boolean));
  return { hash, user: known.find((k) => same(k[kind], hash)) };
}

const LINK_HOURS = { email: 72, password: 1 } as const;
async function mailLink(sql: Tx, userId: string, kind: keyof typeof LINK_HOURS): Promise<string> {
  const value = token(32);
  await sql`insert into waivnest.mail_links (token_hash, user_id, kind, expires_at) values (${sha256(value)}, ${userId}, ${kind}, now() + make_interval(hours => ${LINK_HOURS[kind]}))`;
  return `${env.siteUrl}/${kind === 'email' ? 'confirm-email' : 'recover'}/${value}`;
}

async function askToConfirm(tx: Tx, user: { id: string; email: string; name: string }): Promise<void> {
  if (!mailOn()) return;
  const [other] = await tx`select 1 from waivnest.users where email = ${user.email} and id <> ${user.id}`;
  await queueMail(tx, user.email, 'Confirm your email for Waivnest', [
    `Somebody made a Waivnest account named "${user.name}" with this email.`,
    `If it was you, open this link to confirm. We then write to you when there is news about your pets: ${await mailLink(tx, user.id, 'email')}`,
    ...(other ? [`There is an earlier account with this email. To open that one, sign in with its password, or set a new one: ${env.siteUrl}/recover`] : []),
    'If it was not you, delete this email. Nobody can use your address here without that link.',
  ], 'asked');
}

export const sendConfirmation = (user: User): Promise<void> => db().begin((tx) => askToConfirm(tx, user)) as Promise<void>;

/** Creates the account and returns the recovery code, which is shown once and stored only as a hash. An email and password that already belong together sign in instead. */
export async function join(input: { name: string; email: string; area: string; password: string }): Promise<string | null> {
  const code = recoveryCode();
  const made = await db().begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtextextended(${input.email}, 0))`; // two at once must not choose two salts
    const [password, recovery] = [await find(tx, input.email, input.password, 'password_hash'), await find(tx, input.email, code, 'recovery_hash')];
    if (password.user) return { id: password.user.id, fresh: false };
    const [user] = await tx<{ id: string }[]>`
      insert into waivnest.users (name, email, area, password_hash, recovery_hash)
      values (${input.name}, ${input.email}, ${input.area}, ${password.hash}, ${recovery.hash}) returning id`;
    await askToConfirm(tx, { id: user!.id, email: input.email, name: input.name });
    return { id: user!.id, fresh: true };
  });
  await startSession(made.id);
  return made.fresh ? code : null;
}

export async function signIn(email: string, password: string): Promise<void> {
  const { user } = await find(db(), email, password, 'password_hash');
  if (!user) throw new Problem('That email and password do not match.');
  await startSession(user.id);
}

/** Sets a new password and recovery code, and signs every other device out. */
async function renew(tx: Tx, userId: string, email: string, password: string): Promise<string> {
  const next = recoveryCode();
  const [first, second] = [await find(tx, email, password, 'password_hash'), await find(tx, email, next, 'recovery_hash')];
  await tx`update waivnest.users set password_hash = ${first.hash}, recovery_hash = ${second.hash} where id = ${userId}`;
  await tx`delete from waivnest.sessions where user_id = ${userId}`;
  await tx`delete from waivnest.mail_links where user_id = ${userId} and kind = 'password'`;
  return next;
}

export async function recover(email: string, code: string, password: string): Promise<string> {
  // Both forms are always tried, so the time taken says nothing about the account.
  const tries = await Promise.all(recoveryForms(code).map((c) => find(db(), email, c, 'recovery_hash')));
  const user = tries.find((t) => t.user)?.user;
  if (!user) throw new Problem('That email and recovery code do not match.');
  const next = await db().begin((tx) => renew(tx, user.id, email, password));
  await startSession(user.id);
  return next;
}

const AGAIN_AFTER = 5; // minutes
/**
 * Queues an email with a link for each account under this address. The answer on the page is the same either way.
 * No count is kept against the address. If a link went out in the last few minutes, whoever asked for it,
 * it is in the owner's mailbox and still works, so a second email would only fill that mailbox.
 */
export async function askForLink(email: string): Promise<void> {
  await db().begin(async (tx) => {
    const known = await tx<{ id: string; name: string }[]>`select id, name from waivnest.users where email = ${email} order by email_checked_at nulls last, created_at limit 5`;
    const [fresh] = await tx<{ n: number }[]>`select count(distinct user_id)::int as n from waivnest.mail_links
      where user_id = any(${known.map((k) => k.id)}::uuid[]) and kind = 'password' and expires_at > now() + make_interval(mins => ${LINK_HOURS.password * 60 - AGAIN_AFTER})`;
    if (fresh!.n === known.length) return; // also when there is no account
    const lines = [];
    for (const k of known) lines.push(`${k.name}: ${await mailLink(tx, k.id, 'password')}`);
    await queueMail(tx, email, 'Set a new Waivnest password', [
      `Open this link within ${LINK_HOURS.password} hour to choose a new password.${known.length > 1 ? ' You have more than one account, so pick the one you want.' : ''}`, ...lines,
      'If you did not ask for this, delete this email. Your password stays the same.'], 'password');
  });
}

const linked = async (sql: Tx | ReturnType<typeof db>, value: string, kind: keyof typeof LINK_HOURS) => (await sql<{ id: string; email: string; name: string }[]>`
  select u.id, u.email, u.name from waivnest.mail_links l join waivnest.users u on u.id = l.user_id
  where l.token_hash = ${sha256(value)} and l.kind = ${kind} and l.expires_at > now()`)[0];

export const linkWorks = async (value: string, kind: keyof typeof LINK_HOURS): Promise<boolean> => !!(await linked(db(), value, kind));

/** Whoever opens a link from the mailbox owns the address. One account per address can be the confirmed one. */
const owns = (tx: Tx, user: { id: string; email: string }) => tx`
  update waivnest.users set email_checked_at = coalesce(email_checked_at, now()) where id = ${user.id}
    and not exists (select 1 from waivnest.users o where o.email = ${user.email} and o.id <> ${user.id} and o.email_checked_at is not null) returning id`;

const EXPIRED = 'This link has been used or is too old. Ask for a new one.';
export const confirmEmail = (value: string): Promise<void> => db().begin(async (tx) => {
  const user = await linked(tx, value, 'email');
  if (!user) throw new Problem(EXPIRED);
  await tx`select pg_advisory_xact_lock(hashtextextended(${user.email}, 0))`;
  if (!(await owns(tx, user)).length) throw new Problem('Your earlier account already uses this email, so news goes to that one.');
  await tx`delete from waivnest.mail_links where user_id = ${user.id} and kind = 'email'`;
}) as Promise<void>;

export async function recoverByLink(value: string, password: string): Promise<string> {
  const { id, code } = await db().begin(async (tx) => {
    const user = await linked(tx, value, 'password');
    if (!user) throw new Problem(EXPIRED);
    await tx`select pg_advisory_xact_lock(hashtextextended(${user.email}, 0))`;
    await owns(tx, user);
    return { id: user.id, code: await renew(tx, user.id, user.email, password) };
  });
  await startSession(id);
  return code;
}
