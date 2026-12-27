'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { beaconUrl, genuine, pick, roundAt, timeOf, type Beacon } from '@/lib/draw';
import { Icon } from './Icon';
import { Out } from './Out';
import { Groups } from './Small';

/** Asks drand from the visitor's own browser. Where a network blocks that, our server passes a copy on. */
async function ask(round: number): Promise<{ number: Beacon; own: boolean } | null> {
  for (const [own, url] of [[true, beaconUrl(round)], [false, `/api/beacon/${round}`]] as const) {
    try {
      const answer = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (!answer.ok) continue;
      const number = (await answer.json()) as Beacon;
      if (await genuine(number, round)) return { number, own };
    } catch { /* the next way */ }
  }
  return null;
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
const said = (round: number) => round.toLocaleString('en-MY');

interface Shown { name: string; src: string; alt: string; focus: string }
type State = { step: 'ready' } | { step: 'waiting'; round: number; left: number } | { step: 'done'; number: Beacon; first: number; picked: 1 | 2 } | { step: 'failed' };

/** A draw with two example pets. It uses a real public random number and the same rule as the trial, and saves nothing. */
export function TryDraw({ pets, fee }: { pets: [Shown, Shown]; fee: string }) {
  const [state, setState] = useState<State>({ step: 'ready' });
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const busy = state.step === 'waiting';
  const run = async () => {
    const round = roundAt(Date.now()) + 2;
    for (let left = Math.ceil((timeOf(round) - Date.now()) / 1000); left > 0 && alive.current; left--) { setState({ step: 'waiting', round, left }); await wait(1000); }
    if (!alive.current) return;
    setState({ step: 'waiting', round, left: 0 });
    await wait(400); // the number needs a moment to travel
    let found = await ask(round);
    if (!found) { await wait(1500); found = await ask(round); }
    if (!alive.current) return;
    if (!found) return setState({ step: 'failed' });
    const text = `${found.number.randomness}:EXAMPLE`;
    const first = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))[0]!;
    setState({ step: 'done', number: found.number, first, picked: await pick(found.number.randomness, 'EXAMPLE') });
  };
  const chosen = state.step === 'done' ? pets[state.picked - 1]! : null;
  return (
    <div className="two start">
      <div>
        <div className={`draw ${state.step === 'done' ? `to${state.picked}` : state.step}`}>
          {pets.map((p) => <div className="photo" key={p.name}><Image src={p.src} alt={p.alt} fill sizes="(min-width: 900px) 290px, 50vw" style={{ objectPosition: p.focus }} /></div>)}
          <div className="line" aria-hidden="true"><span className="hang"><span className={`tag ${chosen ? 'covered' : 'need'}`}>{chosen ? 'Fee promised' : fee}</span></span></div>
        </div>
        <div className="draw-names">{pets.map((p) => <p key={p.name}><span className="name strong">{p.name}</span><br /><span className="muted">example pet</span></p>)}</div>
      </div>
      <div className="stack">
        <h2 id="try">Try a draw</h2>
        <p>These two are example pets. Nothing is saved, and the draw does not count in the trial.</p>
        <button type="button" className="button" onClick={run} disabled={busy}>
          <span className="swap"><span className={busy ? 'off' : undefined}>Draw between them</span><span className={busy ? undefined : 'off'}><span className="spinner" aria-hidden="true" />Drawing</span></span>
        </button>
        <div className="draw-says" role="status">
          {state.step === 'ready' && <p className="muted">First we name a public random number that is not out yet. Then it comes out, and it picks.</p>}
          {state.step === 'waiting' && <p><span className="strong">Number {said(state.round)} decides.</span> {state.left > 0 ? `It comes out in ${state.left} s.` : 'It is coming out now.'}</p>}
          {state.step === 'failed' && <p className="message bad"><Icon name="warn" />The public random numbers cannot be reached just now. Try again in a minute.</p>}
          {state.step === 'done' && chosen && <div className="stack">
            <p className="lead strong">{chosen.name} gets the promise.</p>
            <p>Mixed with the pair’s name, number {said(state.number.round)} gave {state.first}. That is {state.first % 2 ? 'odd, which picks the second pet' : 'even, which picks the first pet'}.</p>
            <p className="mono muted"><Groups text={state.number.randomness} /></p>
            <Out className="link" href={beaconUrl(state.number.round)}>See this number at its source <Icon name="arrow" size={20} /></Out>
          </div>}
        </div>
      </div>
    </div>
  );
}

interface Rec { code: string; status: string; first_pet: string; second_pet: string; round: number | null; randomness: string | null; picked_pet: string | null }

/** Repeats every draw of the trial in the visitor's browser: the number, the pick, and that the ledger named the number before it existed. */
export function CheckDraws() {
  const [state, setState] = useState<{ busy?: string; ok?: boolean; text?: string }>({});
  const run = async () => {
    setState({ busy: 'Checking' });
    try {
      const [{ pairs }, { lines }] = (await Promise.all(['/api/trial', '/api/ledger'].map(async (u) => (await fetch(u, { cache: 'no-store' })).json()))) as [{ pairs: Rec[] }, { lines: { at: string; kind: string; ref: string }[] }];
      const drawn = pairs.filter((p) => p.picked_pet);
      let copies = 0;
      for (const [i, p] of drawn.entries()) {
        setState({ busy: `Checking ${i + 1} of ${drawn.length}` });
        const found = await ask(p.round!);
        if (!found) return setState({ ok: false, text: `Number ${said(p.round!)} could not be fetched, so the check stopped at pair ${p.code}. Try again in a minute.` });
        if (!found.own) copies++;
        const picked = (await pick(found.number.randomness, p.code)) === 1 ? p.first_pet : p.second_pet;
        const note = lines.find((l) => l.kind === 'trial_sealed' && l.ref === `${p.code} number ${p.round}`);
        if (found.number.randomness !== p.randomness || picked !== p.picked_pet || !note || new Date(note.at).getTime() >= timeOf(p.round!)) return setState({ ok: false, text: `Pair ${p.code} does not match its public random number.` });
      }
      setState({ ok: true, text: `All ${drawn.length} draws match. ${copies ? 'Your network does not reach drand, so this check used our copy of the numbers. Open a number in the list to compare it.' : 'Your browser fetched every number from drand itself.'}` });
    } catch {
      setState({ ok: false, text: 'The check could not run. Reload the page and try again.' });
    }
  };
  return (
    <div className="stack">
      <button type="button" className="button plain compact" onClick={run} disabled={!!state.busy}>{state.busy ? <span className="spinner" aria-hidden="true" /> : <Icon name="shield" size={20} />}{state.busy ?? 'Check every draw'}</button>
      {state.text && <p className={`message${state.ok ? '' : ' bad'}`} role="status"><Icon name={state.ok ? 'check' : 'warn'} />{state.text}</p>}
    </div>
  );
}
