import Link from 'next/link';
import { deskAction } from '@/app/actions';
import { day } from '@/lib/dates';
import { env } from '@/lib/env';
import { percent } from '@/lib/percent';
import { RULES } from '@/lib/rules';
import { heard, type matches, type Pair } from '@/lib/trial';
import { ConfirmForm, CopyButton, Form } from './Form';
import { Icon } from './Icon';

const names = (p: Pair) => `${p.first} and ${p.second}`;
const pickedName = (p: Pair) => (p.picked === 1 ? p.first : p.second);
/** Is the 30 days' wait over, and is there a pet we have not heard about? */
const silent = (p: Pair) => ([[p.first_pet, p.first, 1], [p.second_pet, p.second, 2]] as const).filter(([, , which]) => p.status === 'drawn' && p.closes_at! <= new Date() && !heard(p, which));

const state = (p: Pair): string =>
  p.status === 'open' ? 'Waiting for a donor. Share the link with people who might promise the fee.'
  : p.status === 'sealed' ? 'A donor has promised. The draw is running.'
  : p.status === 'done' ? `Finished. ${p.first} counted as ${p.first_home ? 'home' : 'not home'}, ${p.second} as ${p.second_home ? 'home' : 'not home'}.`
  : silent(p).length ? `The draw picked ${pickedName(p)}. Tell us by ${day(p.final_at!)} where the pets are.` : `The draw picked ${pickedName(p)}. We compare the two on ${day(p.closes_at!)}.`;

/** The rescuer's list of pairs, and the pets that could be the next one. */
export function DeskTrial({ pairs, free }: { pairs: Pair[]; free: Awaited<ReturnType<typeof matches>> }) {
  return (
    <section id="trial" className="stack-l" aria-labelledby="trial-title">
      <div className="stack narrow"><h2 id="trial-title">The trial</h2>
        <p>Enter two similar pets. A donor promises one fee for the two, and a draw picks which one gets it. <Link href="/trial">See how it works</Link></p></div>
      {pairs.length > 0 && <div className="rows">{pairs.map((p) => (
        <div className="row pair" key={p.id}><div><p className="strong">{names(p)}</p><p className="muted small">{state(p)}</p></div>
          {p.status === 'open' && <div className="actions"><CopyButton text={`${env.siteUrl}/promise?pair=${p.code}`} label="Copy donor link" />
            <Form action={deskAction} submit="Take out" compact plain className=""><input type="hidden" name="step" value="trial-leave" /><input type="hidden" name="id" value={p.id} /></Form></div>}
          {silent(p).length > 0 && <div className="actions">{silent(p).map(([id, name]) => <Link key={id} className="button plain compact" href={`/desk/${id}`}>Tell us about {name}</Link>)}</div>}
        </div>))}</div>}
      {free.length > 0 ? <div className="rows">{free.map(([a, b]) => (
        <div className="row pair" key={a.id}><div><p className="strong">{a.name} and {b.name}</p><p className="muted small">Both {a.species}s, {percent(a.p30)} and {percent(b.p30)} chance of a home within 30 days</p></div>
          <ConfirmForm action={deskAction} fields={{ step: 'trial-join', id: a.id, with: b.id }} open="Enter the two" title={`Enter ${a.name} and ${b.name}?`} confirm="Enter the two"
            body={`They take no other promises while they wait for a donor. Once a donor has promised, the pair stays in, and neither listing can change for ${RULES.coverDays} days. Only the pet that is picked gets the fee. Both can be adopted as usual.`} /></div>))}</div>
        : !pairs.length && <p className="empty">You need two pets of the same kind with similar chances, a fee, and a checked listing each. Your <Link href="/desk/payment">payment page</Link> has to be checked too.</p>}
    </section>
  );
}

/** On one pet's own page: where its pair stands, and the question we ask about both pets alike. */
export function PetTrial({ pair: p, petId }: { pair: Pair; petId: string }) {
  const which = p.first_pet === petId ? 1 : 2, name = which === 1 ? p.first : p.second, other = which === 1 ? p.second : p.first;
  const said = which === 1 ? p.first_said : p.second_said, adopted = which === 1 ? p.first_adopted : p.second_adopted;
  const over = !!p.closes_at && p.closes_at <= new Date();
  const fields = { id: petId };
  const text = p.status === 'open' ? `${name} and ${other} wait for a donor to promise one fee for the two. You can take them out on your pets page until then.`
    : p.status === 'sealed' ? 'A donor has promised one fee for the two. The draw is running.'
    : p.status === 'done' ? `Finished. ${name} counted as ${(which === 1 ? p.first_home : p.second_home) ? 'home' : 'not home'}.`
    : `${p.picked === which ? `The draw picked ${name}.` : `The draw picked ${other}. ${name} stays on the list as before.`} ${over ? `Where was ${name} on ${day(p.closes_at!)}?` : `We compare the two on ${day(p.closes_at!)}.`}`;
  return (
    <section className="stack">
      <h2>{name} is in the trial with {other}</h2><p>{text}</p>
      {p.status === 'drawn' && !adopted && (said
        ? <p className="message"><Icon name="check" />{`You told us that ${name} ${{ home: 'has gone home', gone: 'is no longer available', waiting: 'was still waiting' }[said]}.`}</p>
        : <div className="actions">
          <ConfirmForm action={deskAction} fields={{ ...fields, step: 'trial-home' }} open={over ? `Went home by ${day(p.closes_at!)}` : 'Went home without Waivnest'} title={`Did ${name} find a home another way?`} confirm="Yes, take it off the list"
            body={`${name} counts as home and leaves the list.${p.picked === which ? ' The donor owes nothing, because the adoption was not confirmed here.' : ''} This cannot be changed afterwards.`} />
          <ConfirmForm action={deskAction} fields={{ ...fields, step: 'trial-gone' }} open="No longer available" title={`Take ${name} off the list?`} confirm="Yes, take it off the list"
            body={`Use this if ${name} has died, is ill or has moved to another shelter. It counts as not home.${p.picked === which ? ' The donor owes nothing.' : ''} This cannot be changed afterwards.`} />
          {over && <ConfirmForm action={deskAction} fields={{ ...fields, step: 'trial-waiting' }} open="Was still waiting" title={`Was ${name} still waiting on ${day(p.closes_at!)}?`} body={`${name} counts as not home. The listing stays as it is. This answer cannot be changed afterwards.`} confirm="Yes, still waiting" />}
        </div>)}
    </section>
  );
}
