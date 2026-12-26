import 'server-only';
import { headers } from 'next/headers';
import { db } from './db';
import { appSecret } from './keys';
import { Problem } from './problem';
import { keyed } from './tokens';

/** The visitor's address is stored only as a keyed hash. */
export async function visitor(): Promise<string> {
  const h = await headers();
  const ip = h.get('x-vercel-forwarded-for') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  return keyed(ip, await appSecret()).slice(0, 24);
}

/** Counts one use and stops when there have been too many in the window. */
export async function limit(action: string, max: number, seconds: number, who?: string): Promise<void> {
  const key = `${action}:${who ?? (await visitor())}`;
  const slot = Math.floor(Date.now() / 1000 / seconds) * seconds;
  const [row] = await db()<{ hits: number }[]>`
    insert into waivnest.rate_limits (key, slot) values (${key}, ${slot})
    on conflict (key, slot) do update set hits = waivnest.rate_limits.hits + 1 returning hits`;
  if (row!.hits > max) {
    const wait = Math.ceil((slot + seconds - Date.now() / 1000) / 60);
    throw new Problem(`Too many tries. Wait ${wait} ${wait === 1 ? 'minute' : 'minutes'}, then try again.`);
  }
}
