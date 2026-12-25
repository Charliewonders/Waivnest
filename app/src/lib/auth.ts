import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { db } from './db';
import { env } from './env';
import { Problem } from './service';
import { checkSecret, hashSecret, recoveryCode, sha256, token } from './tokens';

const COOKIE = env.siteUrl.startsWith('https://') ? '__Host-waivnest' : 'waivnest';
const DAYS = 14;

export interface User { id: string; name: string; email: string; area: string; role: 'rescuer' | 'admin' }

export const currentUser = cache(async (): Promise<User | null> => {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return null;
  const [user] = await db()<User[]>`
    select u.id, u.name, u.email, u.area, u.role from waivnest.sessions s join waivnest.users u on u.id = s.user_id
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

/** Creates the account and returns the recovery code, which is shown once and stored only as a hash. */
export async function join(input: { name: string; email: string; area: string; password: string }): Promise<string> {
  const code = recoveryCode();
  const [password, recovery] = await Promise.all([hashSecret(input.password), hashSecret(code)]);
  const [user] = await db()<{ id: string }[]>`
    insert into waivnest.users (name, email, area, password_hash, recovery_hash)
    values (${input.name}, ${input.email}, ${input.area}, ${password}, ${recovery})
    on conflict (email) do nothing returning id`;
  if (!user) throw new Problem('An account with this email already exists. Sign in instead.');
  await startSession(user.id);
  return code;
}

let decoy: Promise<string> | undefined;

export async function signIn(email: string, password: string): Promise<void> {
  const [user] = await db()<{ id: string; password_hash: string }[]>`select id, password_hash from waivnest.users where email = ${email}`;
  // Same work whether or not the account exists, so timing does not reveal who has one.
  const ok = await checkSecret(password, user?.password_hash ?? (await (decoy ??= hashSecret('no such account'))));
  if (!user || !ok) throw new Problem('That email and password do not match.');
  await startSession(user.id);
}

export async function recover(email: string, code: string, password: string): Promise<string> {
  const [user] = await db()<{ id: string; recovery_hash: string }[]>`select id, recovery_hash from waivnest.users where email = ${email}`;
  const ok = await checkSecret(code.trim().toUpperCase(), user?.recovery_hash ?? (await (decoy ??= hashSecret('no such account'))));
  if (!user || !ok) throw new Problem('That email and recovery code do not match.');
  const next = recoveryCode();
  const [passwordHash, recovery] = await Promise.all([hashSecret(password), hashSecret(next)]);
  await db().begin(async (tx) => {
    await tx`update waivnest.users set password_hash = ${passwordHash}, recovery_hash = ${recovery} where id = ${user.id}`;
    await tx`delete from waivnest.sessions where user_id = ${user.id}`;
  });
  await startSession(user.id);
  return next;
}
