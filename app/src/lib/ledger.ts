import { createHash } from 'node:crypto';
import type { Tx } from './db';

export type LedgerKind = 'gift' | 'refund' | 'cover_opened' | 'cover_extended' | 'cover_expired' | 'adopted' | 'payout' | 'payout_cancelled'
  | 'promise_made' | 'promise_ended' | 'promise_kept' | 'promise_missed'
  | 'trial_joined' | 'trial_left' | 'trial_sealed' | 'trial_drawn' | 'trial_said' | 'trial_done';

export interface LedgerLine {
  seq: number;
  at: string;
  kind: LedgerKind;
  amount_sen: number;
  balance_sen: number;
  pet: string;
  ref: string;
  live: boolean;
  prev_hash: string;
  hash: string;
}

export const FIRST_HASH = '0'.repeat(64);

/** The exact text that is hashed. The checker on the ledger page builds the same string in the browser. */
export function lineText(l: Omit<LedgerLine, 'hash'>): string {
  return [l.prev_hash, l.seq, l.at, l.kind, l.amount_sen, l.balance_sen, l.pet, l.ref, l.live ? 'live' : 'test'].join('|');
}

/** Adds one line. Only ever called inside withFund, so lines cannot interleave. */
export async function write(tx: Tx, e: { kind: LedgerKind; amount?: number; change?: number; pet?: string; ref?: string; live: boolean }): Promise<void> {
  const [last] = await tx<{ seq: string; hash: string; balance_sen: string }[]>`
    select seq, hash, balance_sen from waivnest.ledger order by seq desc limit 1`;
  const line = {
    seq: Number(last?.seq ?? 0) + 1,
    at: new Date().toISOString(),
    kind: e.kind,
    amount_sen: e.amount ?? 0,
    balance_sen: Number(last?.balance_sen ?? 0) + (e.change ?? 0),
    pet: (e.pet ?? '').replaceAll('|', ' '),
    ref: (e.ref ?? '').replaceAll('|', ' '),
    live: e.live,
    prev_hash: last?.hash ?? FIRST_HASH,
  };
  const hash = createHash('sha256').update(lineText(line)).digest('hex');
  await tx`insert into waivnest.ledger ${tx({ ...line, hash })}`;
}

export async function balance(tx: Tx): Promise<number> {
  const [last] = await tx<{ balance_sen: string }[]>`select balance_sen from waivnest.ledger order by seq desc limit 1`;
  return Number(last?.balance_sen ?? 0);
}
