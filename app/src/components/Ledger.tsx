import Link from 'next/link';
import { dayTime } from '@/lib/dates';
import type { LedgerKind } from '@/lib/ledger';
import { env } from '@/lib/env';
import { rm } from '@/lib/money';
import type { NamedLine } from '@/lib/stats';

const WORDS: Record<LedgerKind, (pet: string, sum: string, ref: string) => string> = {
  gift: (p) => (p ? `Gift, ${p} first` : 'Gift'),
  refund: () => 'Gift returned',
  cover_opened: (p) => `Cover opened for ${p}`,
  cover_extended: (p) => `Cover for ${p} extended, a home is chosen`,
  cover_expired: (p) => `Cover for ${p} ended, not adopted yet`,
  adopted: (p) => `${p} was adopted`,
  payout: (p) => `Adoption fee paid for ${p}`,
  promise_made: (p, sum) => `${sum} promised to ${p}’s rescuer`,
  promise_ended: (p) => `Promise for ${p} ended, nothing to pay`,
  promise_kept: (p, sum) => `${sum} paid straight to ${p}’s rescuer`,
  promise_missed: (p) => `Promise for ${p} not paid in time`,
  payout_cancelled: (p) => `Payout for ${p} cancelled, the pet came back`,
  trial_joined: (p, _, ref) => `${p} joined the trial, pair ${ref}`,
  trial_left: (_, __, ref) => `Pair ${ref} left the trial before its draw`,
  trial_sealed: (_, __, ref) => `Draw set for pair ${ref}`,
  trial_drawn: (p, _, ref) => `The draw picked ${p}, pair ${ref}`,
  trial_said: (p, _, ref) => `${p} ${ref.endsWith('home') ? 'found a home without Waivnest' : ref.endsWith('gone') ? 'is no longer available' : 'was still waiting'}, says its rescuer`,
  trial_done: (_, __, ref) => `Trial result, pair ${ref}`,
};
const IN = new Set<LedgerKind>(['gift']);
const OUT = new Set<LedgerKind>(['refund', 'payout']);

export function LedgerTable({ lines }: { lines: NamedLine[] }) {
  return (
    <table className="ledger-table">
      <thead><tr><th scope="col">What happened</th><th scope="col" className="opt">When</th><th scope="col" className="num">In or out</th><th scope="col" className="num opt">Fund holds</th></tr></thead>
      <tbody>
        {lines.map((l) => {
          const words = WORDS[l.kind](l.name ?? l.pet, rm(l.amount_sen), l.ref) + (l.live && !env.live && l.kind.startsWith('promise_') ? ', real money' : '');
          return (
            <tr key={l.seq} className={l.slug ? 'opens' : undefined}>
              <td>{l.slug ? <Link href={`/pets/${l.slug}`}>{words}</Link> : words}<span className="sr">, line {l.seq}</span></td>
              <td className="opt muted">{dayTime(l.at)}</td>
              <td className="num">{IN.has(l.kind) ? `+${rm(l.amount_sen)}` : OUT.has(l.kind) ? `-${rm(l.amount_sen)}` : <span className="muted" style={{ fontWeight: 400 }}>none</span>}</td>
              <td className="num opt">{rm(l.balance_sen)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
