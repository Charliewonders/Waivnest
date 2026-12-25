import Link from 'next/link';
import { dayTime } from '@/lib/dates';
import type { LedgerKind } from '@/lib/ledger';
import { rm } from '@/lib/money';
import type { NamedLine } from '@/lib/stats';

const WORDS: Record<LedgerKind, (pet: string) => string> = {
  gift: (p) => (p ? `Gift, ${p} first` : 'Gift'),
  refund: () => 'Gift returned',
  cover_opened: (p) => `Cover opened for ${p}`,
  cover_extended: (p) => `Cover for ${p} extended, a home is chosen`,
  cover_expired: (p) => `Cover for ${p} ended, not adopted yet`,
  adopted: (p) => `${p} was adopted`,
  payout: (p) => `Adoption fee paid for ${p}`,
  payout_cancelled: (p) => `Payout for ${p} cancelled, the pet came back`,
};
const IN = new Set<LedgerKind>(['gift']);
const OUT = new Set<LedgerKind>(['refund', 'payout']);

export function LedgerTable({ lines }: { lines: NamedLine[] }) {
  return (
    <table className="ledger-table">
      <thead><tr><th scope="col">What happened</th><th scope="col" className="opt">When</th><th scope="col" className="num">In or out</th><th scope="col" className="num opt">Fund holds</th></tr></thead>
      <tbody>
        {lines.map((l) => {
          const words = WORDS[l.kind](l.name ?? l.pet);
          return (
            <tr key={l.seq}>
              <td>{l.slug ? <Link href={`/pets/${l.slug}`}>{words}</Link> : words}<span className="sr">, line {l.seq}</span></td>
              <td className="opt muted">{dayTime(l.at)}</td>
              <td className="num">{IN.has(l.kind) ? `+ ${rm(l.amount_sen)}` : OUT.has(l.kind) ? `- ${rm(l.amount_sen)}` : <span className="muted" style={{ fontWeight: 400 }}>none</span>}</td>
              <td className="num opt">{rm(l.balance_sen)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
