import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { deskAction } from '@/app/actions';
import { ConfirmForm, CopyButton, Success } from '@/components/Form';
import { PetForm } from '@/components/forms';
import { requireUser } from '@/lib/auth';
import { day } from '@/lib/dates';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { basis, improvements } from '@/lib/model';
import { rm } from '@/lib/money';
import { percent } from '@/lib/percent';
import { chanceNow, facts, ownPet } from '@/lib/pets';

export const metadata: Metadata = { title: 'Manage a pet', robots: { index: false } };

interface Request { id: string; name: string; contact: string; home: string; message: string; status: string; created_at: Date; adopter_confirmed_at: Date | null; rescuer_confirmed_at: Date | null }

export default async function Manage({ params, searchParams }: PageProps<'/desk/[id]'>) {
  const user = await requireUser();
  const { id } = await params;
  const pet = z.uuid().safeParse(id).success ? await ownPet(user.id, id) : null;
  if (!pet || pet.status === 'withdrawn') notFound();
  const requests = await db()<Request[]>`select id, name, contact, home, message, status, created_at, adopter_confirmed_at, rescuer_confirmed_at from waivnest.applications where pet_id = ${pet.id} order by created_at desc`;
  const [payout] = await db()<{ amount_sen: number; status: string; due_at: Date; reference: string }[]>`select amount_sen, status, due_at, reference from waivnest.payouts where pet_id = ${pet.id} order by created_at desc limit 1`;
  const chosen = requests.find((r) => r.status === 'chosen');
  const open = requests.filter((r) => r.status === 'new');
  const ideas = improvements(facts(pet));
  const seen = pet.review === 'approved' || (!env.live && pet.review === 'waiting');
  const editable = pet.status === 'listed' && !pet.cover_sen;
  return (
    <div className="page wrap stack-l">
      {(await searchParams).saved && editable && !requests.length && <Success>{pet.name}’s listing is saved. We check new and changed listings before they join the public list.</Success>}
      <header className="split"><h1>{pet.name}</h1>{seen && <div className="actions"><CopyButton text={`${env.siteUrl}/pets/${pet.slug}`} label="Copy listing link" /><Link className="button plain compact" href={`/pets/${pet.slug}`}>Open listing</Link></div>}</header>
      <div className="two start">
        <div className="stack-l">
          {pet.status === 'adopted' && <section className="stack"><h2>Adopted on {day(pet.adopted_at!)}</h2>
            <p className="lead">{!payout ? 'There was no open cover, so no payout is due.' : payout.status === 'paid' ? `${rm(payout.amount_sen)} was paid. Reference: ${payout.reference}.` : `${rm(payout.amount_sen)} is due on ${day(payout.due_at)}.`}</p></section>}
          {chosen && <section className="stack"><h2>{chosen.name} is adopting {pet.name}</h2><p>{chosen.contact}</p>
            {chosen.rescuer_confirmed_at ? <p className="message">You have confirmed. {chosen.name} confirms next, from their own link.</p> : (
              <div className="actions">
                <ConfirmForm action={deskAction} fields={{ step: 'confirm', id: chosen.id }} open="Pet has gone home" title={`Has ${pet.name} gone home?`} body={`Confirm once ${chosen.name} has taken ${pet.name} home. The adoption is complete when they confirm too.`} confirm="Yes, confirm the adoption" plain={false} />
                <ConfirmForm action={deskAction} fields={{ step: 'release', id: chosen.id }} open="It did not work out" title={`List ${pet.name} again?`} body={`${chosen.name}’s request will be closed and ${pet.name} goes back on the list.`} confirm={`List ${pet.name} again`} />
              </div>)}</section>}
          {pet.status === 'listed' && <section className="stack"><h2>Requests</h2>
            {open.length ? <ul className="rows">{open.map((r) => (
              <li key={r.id} style={{ padding: '20px 0', borderBottom: '1px solid var(--line)' }} className="stack">
                <p><span className="strong">{r.name}</span>, lives in {r.home === 'house' ? 'a house' : r.home === 'flat' ? 'a flat' : 'another kind of home'}<br /><span className="muted">{r.contact}, {day(r.created_at)}</span></p>
                {r.message && <p style={{ whiteSpace: 'pre-line' }}>{r.message}</p>}
                <ConfirmForm action={deskAction} fields={{ step: 'choose', id: r.id }} open="Choose this home" title={`Choose ${r.name} for ${pet.name}?`} body="New requests close while you arrange it. You can list the pet again if it does not work out." confirm={`Choose ${r.name}`} />
              </li>))}</ul> : <p className="empty">No requests yet. Share the listing link to bring people here.</p>}</section>}
          {editable && <section className="stack-l"><h2>Change the listing</h2>
            <PetForm known={{ id: pet.id, name: pet.name, species: pet.species, years: Math.floor(pet.age_months / 12), months: pet.age_months % 12, sex: pet.sex, size: pet.size, coat: pet.coat, mixed: pet.mixed, health: pet.health, vaccinated: pet.vaccinated, dewormed: pet.dewormed, sterilised: pet.sterilised, fee: pet.fee_sen / 100, area: pet.area, story: pet.story }} />
            <ConfirmForm action={deskAction} fields={{ step: 'withdraw', id: pet.id }} open="Remove listing" title={`Remove ${pet.name}’s listing?`} body="It disappears from Waivnest and cannot be brought back. You can list the pet again later." confirm="Remove listing" /></section>}
        </div>
        {pet.status !== 'adopted' && <aside className="panel stack-l">
          <div className="stack"><h3>{percent(chanceNow(pet))} chance of a home within 30 days</h3><div className="meter"><div className="bar" aria-hidden="true"><span style={{ width: percent(chanceNow(pet)) }} /></div></div>
            <p className="small muted">{basis}</p>
            <p>{pet.cover_sen ? `A cover of ${rm(pet.cover_sen)} is open until ${day(pet.cover_until!)}. The listing cannot be changed while it is open.` : pet.fee_sen ? 'No cover is open yet. Longer expected waits go first.' : 'This pet has no fee, so it needs no cover.'}</p></div>
          {!!ideas.length && pet.status === 'listed' && <div><h3 style={{ marginBottom: 12 }}>What goes with a better chance</h3><dl className="rows">{ideas.map((c) => <div className="row" key={c.text}><dt>{c.text}</dt><dd className="end">{percent(c.home30)}</dd></div>)}</dl></div>}
        </aside>}
      </div>
    </div>
  );
}
