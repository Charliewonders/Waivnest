import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

export const token = (bytes = 24): string => randomBytes(bytes).toString('base64url');
export const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');
export const keyed = (text: string, secret: string): string => createHmac('sha256', secret).update(text).digest('hex');

/** Four groups of five letters and digits with no look-alikes, for account recovery. */
export function recoveryCode(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const out: string[] = [];
  while (out.length < 20) {
    for (const b of randomBytes(32)) if (b < 248 && out.length < 20) out.push(alphabet[b % 31]!);
  }
  return [0, 5, 10, 15].map((i) => out.slice(i, i + 5).join('')).join('-');
}

const COST = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const derive = (text: string, salt: Buffer): Promise<Buffer> =>
  new Promise((ok, no) => scrypt(text.normalize('NFKC'), salt, 32, COST, (e, k) => (e ? no(e) : ok(k))));

export async function hashSecret(text: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('base64')}.${(await derive(text, salt)).toString('base64')}`;
}

export async function checkSecret(text: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split('.');
  if (!salt || !key) return false;
  const want = Buffer.from(key, 'base64');
  const got = await derive(text, Buffer.from(salt, 'base64'));
  return want.length === got.length && timingSafeEqual(want, got);
}
