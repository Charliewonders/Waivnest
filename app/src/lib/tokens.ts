import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

export const token = (bytes = 24): string => randomBytes(bytes).toString('base64url');
export const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');
export const keyed = (text: string, secret: string): string => createHmac('sha256', secret).update(text).digest('hex');

/** Five groups of four letters and digits with no look-alikes, for account recovery. */
export function recoveryCode(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const out: string[] = [];
  while (out.length < 20) {
    for (const b of randomBytes(32)) if (b < 248 && out.length < 20) out.push(alphabet[b % 31]!);
  }
  return inGroups(out.join(''), 4);
}

const inGroups = (text: string, size: number): string => text.match(new RegExp(`.{1,${size}}`, 'g'))!.join('-');
/** The forms a typed code can be stored in, however it was typed. Codes made before 27 Dec 2026 have groups of five. */
export function recoveryForms(typed: string): string[] {
  const plain = typed.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return plain ? [inGroups(plain, 4), inGroups(plain, 5)] : [''];
}

const COST = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const derive = (text: string, salt: Buffer): Promise<Buffer> =>
  new Promise((ok, no) => scrypt(text.normalize('NFKC'), salt, 32, COST, (e, k) => (e ? no(e) : ok(k))));

export async function hashSecret(text: string, salt: Buffer = randomBytes(16)): Promise<string> {
  return `${salt.toString('base64')}.${(await derive(text, salt)).toString('base64')}`;
}

export const saltOf = (stored: string | undefined): Buffer | undefined => {
  const [salt, key] = (stored ?? '').split('.');
  return salt && key ? Buffer.from(salt, 'base64') : undefined;
};

/** Compares two stored forms made with the same salt. */
export const same = (a: string, b: string): boolean => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
