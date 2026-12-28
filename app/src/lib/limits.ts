import 'server-only';
import { headers } from 'next/headers';
import { db } from './db';
import { env } from './env';
import { appSecret } from './keys';
import { Problem } from './problem';
import { keyed } from './tokens';

/**
 * The visitor's address, taken only from a header that the visitor cannot write.
 * Vercel sets its own. On another host, TRUSTED_PROXIES says how many of your own
 * proxies stand in front, and the address is read that many places from the right:
 * everything further left was sent by the visitor. Without it, all visitors share one limit.
 */
export function addressFrom(h: Pick<Headers, 'get'>, host: { onVercel: boolean; proxies: number } = env): string {
  if (host.onVercel) return h.get('x-vercel-forwarded-for')?.trim() || 'unknown';
  if (!host.proxies) return 'unknown';
  const hops = (h.get('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return hops.at(-host.proxies) ?? 'unknown';
}

/** Stored only as a keyed hash. */
export async function visitor(): Promise<string> {
  return keyed(addressFrom(await headers()), await appSecret()).slice(0, 24);
}

/** The same, for comparing two sides of an adoption. Empty when the address is not known. */
export async function visitorOrNone(): Promise<string> {
  return addressFrom(await headers()) === 'unknown' ? '' : visitor();
}

/** Counts one use and stops when there have been too many in the window. */
export async function limit(action: string, max: number, seconds: number, who?: string): Promise<void> {
  const key = `${action}:${who ?? (await visitor())}`;
  const slot = Math.floor(Date.now() / 1000 / seconds) * seconds;
  const [row] = await db()<{ hits: number }[]>`
    insert into waivnest.rate_limits (key, slot) values (${key}, ${slot})
    on conflict (key, slot) do update set hits = waivnest.rate_limits.hits + 1 returning hits`;
  if (row!.hits > max) {
    const minutes = Math.ceil((slot + seconds - Date.now() / 1000) / 60), long = minutes > 90;
    const wait = long ? Math.ceil(minutes / 60) : minutes, unit = long ? 'hour' : 'minute';
    throw new Problem(`Too many tries. Wait ${wait} ${unit}${wait === 1 ? '' : 's'}, then try again.`);
  }
}

/** The same count, for things nobody is waiting for an answer on. */
export const within = (action: string, max: number, seconds: number, who: string): Promise<boolean> =>
  limit(action, max, seconds, who).then(() => true, (e) => { if (e instanceof Problem) return false; throw e; });
