import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { deskAction } from '@/app/actions';
import { ConfirmForm, CopyButton, Form, Success } from '@/components/Form';
import { PetForm } from '@/components/forms';
import { Out } from '@/components/Out';
import { PetTrial } from '@/components/Trial';
import { requireUser } from '@/lib/auth';
import { DAY, day } from '@/lib/dates';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { mailOn } from '@/lib/mail';
import { basis, improvements } from '@/lib/model';
import { rm } from '@/lib/money';
import { showPhone } from '@/lib/phone';
import { percent } from '@/lib/percent';
import { facts, ownPet } from '@/lib/pets';
import { messageLink } from '@/lib/promises';
import { RULES } from '@/lib/rules';
import { freshen } from '@/lib/service';
import { pairOf, runDraws } from '@/lib/trial';

export const metadata: Metadata = { title: 'Manage a pet', robots: { index: false } };

interface Promised { id: string; code: string; amount_sen: number; donor_name: string; contact: string; pair: string | null; status: 'new' | 'draw' | 'open' | 'home' | 'due' | 'sent' | 'asked' | 'kept' | 'missed'; expires_at: Date; due_at: Date | null; pay_from: Date | null; sent_at: Date | null; receipt: string; check_token: string | null; held: boolean }
interface Request { id: string; name: string; contact: string; home: string; message: string; status: string; created_at: Date; adopter_confirmed_at: Date | null; rescuer_confirmed_at: Date | null }

/** The donor's side of a fee paid straight to this rescuer. */
function PromisedFee({ promise: p, pet }: { promise: Promised; pet: string }) {
  const either = p.status === 'new' && !!p.pair;
  const sum = `${either ? 'up to ' : ''}${rm(p.amount_sen)}`;
  if (either) pet = p.pair!;
  const gone = p.contact === 'Removed';
  const emailed = mailOn() && p.contact.includes('@');
  const say = p.status === 'new'
    ? messageLink(p.contact, `Your promise for ${pet}`, `Hello ${p.donor_name}, thank you for offering to pay ${either ? `an adoption fee for ${pet}` : `${pet}'s adoption fee`} on Waivnest. ${emailed ? 'Please open the link in the email we sent you, and look in your spam folder too.' : `Please open this link and confirm that it was you: ${env.siteUrl}/promise/confirm/${p.check_token}`} There is nothing to pay now.`)
    : messageLink(p.contact, `${pet} is home`, `Hello ${p.donor_name}, ${pet} has settled in at a new home. Please open your private Waivnest page and pay the ${sum} you promised, with the reference ${p.code}. Pay only from that page. Thank you.`);
  const [title, text] = {
    draw: [`${p.donor_name} promised a fee for the pair`, 'The draw is running. This page shows which pet was picked in a few seconds.'],
    new: [`${p.donor_name} wants to promise ${sum}${either ? ` for ${pet}` : ''}`, `It counts once they open the link in ${emailed ? 'the email we sent them' : 'your message'}. ${emailed ? 'You can remind them.' : 'Send it now.'} The offer ends on ${day(p.expires_at)}.`],
    open: [`${p.donor_name} promised ${sum}`, `They pay you directly if ${pet} is adopted by ${day(p.expires_at)}. They have answered at this contact.`],
    home: [`${p.donor_name} pays you ${sum} soon`, `${p.held ? `We are checking the adoption and may write to you or the adopter. ` : ''}The donor is asked to pay on ${p.pay_from ? day(p.pay_from) : ''}, if ${pet} is still in the new home.`],
    due: [`${p.donor_name} owes you ${sum}`, `Due by ${p.due_at ? day(p.due_at) : ''}. The reference is ${p.code}. ${emailed ? 'We have emailed them.' : 'Write to them now, because Waivnest does not send messages by itself.'}`],
    sent: [`${p.donor_name} says ${sum} is paid`, `Look for it in your account with the reference ${p.code} or the receipt number ${p.receipt}. Answer by ${p.sent_at ? day(new Date(p.sent_at.getTime() + RULES.moneyDays * DAY)) : ''}, or we decide.`],
    asked: ['We are looking into this payment', `${p.donor_name} says ${sum} is paid, with the receipt number ${p.receipt}. Look again, because you cannot take new promises until this is settled.`],
    missed: [`${sum} did not arrive in time`, `You can still write to ${p.donor_name}. If it arrives later, mark it as received.`],
    kept: [`You received ${sum}`, 'It is in the public ledger.'],
  }[p.status] as [string, string];
  const fields = { id: p.id };
  return (
    <section className="stack">
      <h2>{gone ? `The fee of ${sum}` : title}</h2><p>{text}</p>
      {!gone && p.status !== 'kept' && <p className="muted">{showPhone(p.contact)}</p>}
      {p.status !== 'kept' && <div className="actions">
        {['due', 'sent', 'asked', 'missed'].includes(p.status) && <ConfirmForm action={deskAction} fields={{ ...fields, step: 'received' }} open="Money received" title={`Did ${sum} arrive?`} body="Confirm only after you see it in your account. The ledger line cannot be changed afterwards." confirm="Yes, it arrived" plain={false} />}
        {say && !gone && ['new', 'due', 'missed'].includes(p.status) && <Out className={`button compact${p.status === 'new' ? '' : ' plain'}`} href={say}>Write to {p.donor_name}</Out>}
        {p.status === 'sent' && <ConfirmForm action={deskAction} fields={{ ...fields, step: 'not-received' }} open="Not received" title="Has the money not arrived?" body={`${p.donor_name}’s page tells them. If they show that they paid, a person here decides. Bank payments can take three working days.`} confirm="It has not arrived" />}
        {(p.status === 'open' || p.status === 'new') && <ConfirmForm action={deskAction} fields={{ ...fields, step: 'decline' }} open="Close this promise" title="Close this promise?" body="Use this when the donor cannot be reached. Another donor can then promise the fee." confirm="Close the promise" />}
      </div>}
    </section>
  );
}

export default async function Manage({ params, searchParams }: PageProps<'/desk/[id]'>) {
  const user = await requireUser();
  const { id } = await params;
  await runDraws().catch(console.error);
  await freshen().catch(console.error);
  const pet = z.uuid().safeParse(id).success ? await ownPet(user.id, id) : null;
  if (!pet || pet.status === 'withdrawn') notFound();
  const pair = await pairOf(pet.id);
  const requests = await db()<Request[]>`select id, name, contact, home, message, status, created_at, adopter_confirmed_at, rescuer_confirmed_at from waivnest.applications where pet_id = ${pet.id} order by created_at desc`;
  const [payout] = await db()<{ amount_sen: number; status: string; due_at: Date; reference: string }[]>`select amount_sen, status, due_at, reference from waivnest.payouts where pet_id = ${pet.id} order by created_at desc limit 1`;
  const promises = await db()<Promised[]>`select r.id, r.code, r.amount_sen, r.donor_name, r.contact, r.status, r.expires_at, r.due_at, r.pay_from, r.sent_at, r.receipt, r.check_token,
    exists (select 1 from waivnest.applications a where a.pet_id = r.pet_id and a.status = 'adopted' and a.held) as held,
    (select x.name || ' or ' || y.name from waivnest.trial_pairs t join waivnest.pets x on x.id = t.first_pet join waivnest.pets y on y.id = t.second_pet where t.id = r.pair_id) as pair
    from waivnest.promises r where (r.pet_id = ${pet.id} or (r.status in ('new', 'draw') and r.pair_id = ${pair?.id ?? null})) and r.status <> 'ended' order by r.status = 'new', r.created_at desc limit 20`;
  const promise = promises.find((p) => p.status !== 'new' && p.status !== 'draw');
  const inTrial = !!pair && (pair.status === 'open' || pair.status === 'sealed' || (pair.status === 'drawn' && !(pair.first_pet === pet.id ? pair.first_said : pair.second_said)));
  const canUndo = pet.status === 'adopted' && !pet.sample && payout?.status !== 'paid' && !(promise && ['sent', 'asked', 'kept'].includes(promise.status));
  const chosen = requests.find((r) => r.status === 'chosen');
  const open = requests.filter((r) => r.status === 'new');
  const ideas = improvements(facts(pet));
  const seen = pet.review === 'approved' || (!env.live && pet.review === 'waiting');
  const editable = pet.status === 'listed' && !pet.cover_sen && !pet.promise_until && !inTrial;
  return (
    <div className="page wrap stack-l">
      {(await searchParams).saved && editable && !requests.length && <Success>{pet.name}’s listing is saved. We check new and changed listings before they join the public list.</Success>}
      <header className="split"><h1>{pet.name}</h1>{seen && <div className="actions"><CopyButton text={`${env.siteUrl}/pets/${pet.slug}`} label="Copy listing link" /><Link className="button plain compact" href={`/pets/${pet.slug}`}>Open listing</Link></div>}</header>
      <div className="two start">
        <div className="stack-l">
          {pet.status === 'adopted' && <section className="stack"><h2>Adopted on {day(pet.adopted_at!)}</h2>
            <p className="lead">{promise ? `${rm(promise.amount_sen)} was promised by a donor.` : !payout ? 'No donor had covered the fee.' : payout.status === 'paid' ? `${rm(payout.amount_sen)} was paid. Reference: ${payout.reference}.` : `${rm(payout.amount_sen)} is due on ${day(payout.due_at)}.`}</p>
            {canUndo && <div className="actions"><ConfirmForm action={deskAction} fields={{ step: 'returned', id: pet.id }} open={`${pet.name} came back`} title={`List ${pet.name} again?`} body={`${pet.name} goes back on the list, and nobody owes anything for this adoption.`} confirm={`List ${pet.name} again`} /></div>}</section>}
          {pair && <PetTrial pair={pair} petId={pet.id} />}
          {promise && (pet.status === 'adopted' || promise.status === 'open') && <PromisedFee promise={promise} pet={pet.name} />}
          {pet.status !== 'adopted' && !pet.promise_until && promises.filter((p) => p.status === 'new' || p.status === 'draw').map((p) => <PromisedFee key={p.id} promise={p} pet={pet.name} />)}
          {chosen && <section className="stack"><h2>{chosen.name} is adopting {pet.name}</h2><p>{showPhone(chosen.contact)}</p>
            {chosen.rescuer_confirmed_at ? <p className="message">You have confirmed. {chosen.name} confirms next, from their own link.</p> : (
              <div className="actions">
                <ConfirmForm action={deskAction} fields={{ step: 'confirm', id: chosen.id }} open="Pet has gone home" title={`Has ${pet.name} gone home?`} body={`Confirm once ${chosen.name} has taken ${pet.name} home. The adoption is complete when they confirm too.`} confirm="Yes, confirm the adoption" plain={false} />
                <ConfirmForm action={deskAction} fields={{ step: 'release', id: chosen.id }} open="It did not work out" title={`List ${pet.name} again?`} body={`${chosen.name}’s request will be closed and ${pet.name} goes back on the list.`} confirm={`List ${pet.name} again`} />
              </div>)}</section>}
          {pet.status === 'listed' && <section className="stack"><h2>Requests</h2>
            {open.length ? <ul className="rows">{open.map((r) => (
              <li key={r.id} style={{ padding: '20px 0', borderBottom: '1px solid var(--line)' }} className="stack">
                <p><span className="strong">{r.name}</span>, lives in {r.home === 'house' ? 'a house' : r.home === 'flat' ? 'a flat' : 'another kind of home'}<br /><span className="muted">{showPhone(r.contact)}, {day(r.created_at)}</span></p>
                {r.message && <p style={{ whiteSpace: 'pre-line' }}>{r.message}</p>}
                <ConfirmForm action={deskAction} fields={{ step: 'choose', id: r.id }} open="Choose this home" title={`Choose ${r.name} for ${pet.name}?`} body={`${r.name}’s page tells them at once, and new requests close. You can list ${pet.name} again if it does not work out.`} confirm={`Choose ${r.name}`} />
              </li>))}</ul> : <p className="empty">No requests yet. Share the listing link to bring people here.</p>}</section>}
          {editable && <section className="stack-l"><h2>Change the listing</h2>
            <PetForm known={{ id: pet.id, name: pet.name, species: pet.species, years: Math.floor(pet.age_months / 12), months: pet.age_months % 12, sex: pet.sex, size: pet.size, coat: pet.coat, mixed: pet.mixed, health: pet.health, vaccinated: pet.vaccinated, dewormed: pet.dewormed, sterilised: pet.sterilised, fee: pet.fee_sen / 100, area: pet.area, story: pet.story }} />
            <Form action={deskAction} submit="Remove listing" compact plain className=""><input type="hidden" name="step" value="withdraw" /><input type="hidden" name="id" value={pet.id} /></Form></section>}
        </div>
        {pet.status !== 'adopted' && <aside className="panel stack-l">
          <div className="stack"><h3>{percent(pet.p30)} chance of a home within 30 days</h3><div className="meter"><div className="bar" aria-hidden="true"><span style={{ width: percent(pet.p30) }} /></div></div>
            <p className="small muted">{basis}</p>
            <p>{pet.promise_until ? `A donor has promised the fee until ${day(pet.promise_until)}. The listing cannot be changed until then.` : pet.cover_sen ? `A cover of ${rm(pet.cover_sen)} is open until ${day(pet.cover_until!)}. The listing cannot be changed while it is open.` : pet.held ? 'The listing cannot be changed while the pet is in the trial.' : pet.fee_sen ? (pet.direct ? 'No donor has promised the fee yet. Share the listing link to find one.' : pet.fund ? 'No cover is open yet. Longer expected waits go first.' : 'Donors can promise the fee once your payment page has been checked.') : 'This pet has no fee, so it needs no cover.'}</p></div>
          {!!ideas.length && pet.status === 'listed' && <div><h3 style={{ marginBottom: 12 }}>What goes with a better chance</h3><dl className="rows">{ideas.map((c) => <div className="row" key={c.text}><dt>{c.text}</dt><dd className="end">{percent(c.home30)}</dd></div>)}</dl></div>}
        </aside>}
      </div>
    </div>
  );
}
