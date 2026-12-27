'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

export function PrintButton() {
  return <button type="button" className="button plain compact" onClick={() => print()}><Icon name="ledger" size={20} />Print receipt</button>;
}

/** Goes back to the top when the page has news, because the headline and the next button are there. */
export function TopWhen({ changes }: { changes: string }) {
  const last = useRef(changes);
  useEffect(() => {
    if (last.current === changes) return;
    last.current = changes;
    scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [changes]);
  return null;
}

/** Reloads the page data every few seconds while a bank payment settles, then stops asking. */
export function Refresh() {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (tries >= 40) return;
    const t = setTimeout(() => { router.refresh(); setTries(tries + 1); }, 4000);
    return () => clearTimeout(t);
  }, [tries, router]);
  return tries >= 40 ? <button type="button" className="button" onClick={() => setTries(0)}>Check again</button>
    : <p className="actions" role="status"><span className="spinner" aria-hidden="true" />Checking</p>;
}

/** A long code in groups of four. The gaps are drawn, so copying it gives the code itself. */
export const Groups = ({ text }: { text: string }) => <span className="groups">{text.match(/.{1,4}/g)?.map((g, i) => <span key={i}>{g}</span>)}</span>;

interface Line { seq: number; at: string; kind: string; amount_sen: number; balance_sen: number; pet: string; ref: string; live: boolean; prev_hash: string; hash: string }

/** Recalculates every line in the visitor's own browser. Nothing is taken on trust from our server. */
export function CheckLedger() {
  const [state, setState] = useState<'idle' | 'busy' | { ok: boolean; text: string; last?: string }>('idle');
  const run = async () => {
    setState('busy');
    try {
      const { lines } = (await (await fetch('/api/ledger?format=json', { cache: 'no-store' })).json()) as { lines: Line[] };
      let prev = '0'.repeat(64), sum = 0;
      for (const [i, l] of lines.entries()) {
        const text = [l.prev_hash, l.seq, l.at, l.kind, l.amount_sen, l.balance_sen, l.pet, l.ref, l.live ? 'live' : 'test'].join('|');
        const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');
        sum += l.kind === 'gift' ? l.amount_sen : l.kind === 'refund' || l.kind === 'payout' ? -l.amount_sen : 0;
        if (l.seq !== i + 1 || l.prev_hash !== prev || hash !== l.hash || sum !== l.balance_sen) {
          setState({ ok: false, text: `Line ${l.seq} does not match. The ledger has been changed or is incomplete.` });
          return;
        }
        prev = l.hash;
      }
      setState({ ok: true, text: `All ${lines.length} lines match, and the money adds up.`, last: prev });
    } catch {
      setState({ ok: false, text: 'The check could not run. Reload the page and try again.' });
    }
  };
  return (
    <div className="stack">
      <button type="button" className="button compact" onClick={run} disabled={state === 'busy'}>{state === 'busy' ? <span className="spinner" aria-hidden="true" /> : <Icon name="shield" size={20} />}Check every line</button>
      {typeof state === 'object' && (
        <div role="status">
          <p className={`message${state.ok ? '' : ' bad'}`}><Icon name={state.ok ? 'check' : 'warn'} />{state.text}</p>
          {state.last && <p className="mono muted" style={{ marginTop: 10 }}>Fingerprint of the last line: <Groups text={state.last} /></p>}
        </div>
      )}
    </div>
  );
}
