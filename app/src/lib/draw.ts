/**
 * The draw of the public trial. The number comes from drand, a free public service in which
 * independent organisations make one new random number together every three seconds. Nobody can know
 * a number before its time or change it afterwards. The pair, and which number will decide, are
 * written in the ledger first. This file runs on the server and in the visitor's browser alike.
 */
export const BEACON = {
  /** drand's "quicknet". These three values are published by drand and never change. */
  chain: '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971',
  start: 1_692_803_367,
  every: 3,
} as const;

export interface Beacon { round: number; randomness: string; signature: string }

/** The newest number that is out at this moment. */
export const roundAt = (ms: number): number => Math.floor((ms / 1000 - BEACON.start) / BEACON.every) + 1;
/** The moment a number comes out. */
export const timeOf = (round: number): number => (BEACON.start + (round - 1) * BEACON.every) * 1000;
export const beaconUrl = (round: number, host = 'https://api.drand.sh'): string => `${host}/${BEACON.chain}/public/${round}`;

async function sha256(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
}
const toHex = (bytes: Uint8Array): string => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (hex: string): Uint8Array<ArrayBuffer> => Uint8Array.from(hex.match(/../g) ?? [], (h) => parseInt(h, 16));

/** drand's number is the fingerprint of its signature, so the two have to match. */
export async function genuine(b: Beacon, round: number): Promise<boolean> {
  return b.round === round && /^[0-9a-f]{64}$/.test(b.randomness) && /^[0-9a-f]{96}$/.test(b.signature) && toHex(await sha256(fromHex(b.signature))) === b.randomness;
}

/** Which pet gets the promised fee: 1 for the first, 2 for the second. An even first byte picks the first. */
export async function pick(randomness: string, code: string): Promise<1 | 2> {
  const hash = await sha256(new TextEncoder().encode(`${randomness}:${code}`));
  return hash[0]! % 2 === 0 ? 1 : 2;
}
