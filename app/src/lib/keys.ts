import 'server-only';
import { getVercelOidcToken } from '@vercel/oidc';
import { env } from './env';

interface Keys { password: string; secret: string }
let keys: Promise<Keys> | undefined;

async function fetchKeys(): Promise<Keys> {
  const token = await getVercelOidcToken();
  const answer = await fetch(env.keysUrl, { headers: { authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!answer.ok) throw new Error(`The key service answered ${answer.status}`);
  return (await answer.json()) as Keys;
}

/**
 * On the hosted site no password is stored with the website. Vercel signs a short-lived
 * token that says which project is running, and the database's key service trades it for
 * the password. The answer stays in memory only. See app/db/functions/keys.ts.
 */
export function hostedKeys(): Promise<Keys> {
  keys ??= fetchKeys().catch((e) => { keys = undefined; throw e; });
  return keys;
}

export async function appSecret(): Promise<string> {
  return env.keysUrl ? (await hostedKeys()).secret : env.secret;
}
