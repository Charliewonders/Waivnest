import type { Metadata } from 'next';
import Link from 'next/link';
import { adminAction } from '@/app/actions';
import { ConfirmForm } from '@/components/Form';
import { requireAdmin } from '@/lib/auth';
import { day } from '@/lib/dates';
import { db } from '@/lib/db';
import { rm } from '@/lib/money';
import { fundState } from '@/lib/stats';

export const metadata: Metadata = { title: 'Fund desk', robots: { index: false } };

export default async function Admin() {
  await requireAdmin();
  const [fund, listings, payouts, messages, pages] = await Promise.all([
    fundState(),
    db()<{ id: string; name: string; slug: string; rescuer: string; fee_sen: number }[]>`select p.id, p.name, p.slug, u.name as rescuer, p.fee_sen from waivnest.pets p join waivnest.users u on u.id = p.owner_id where p.review = 'waiting' and p.status <> 'withdrawn' order by p.listed_at limit 50`,
    db()<{ id: string; name: string; rescuer: string; email: string; amount_sen: number; due_at: Date; ready: boolean }[]>`select o.id, p.name, u.name as rescuer, u.email, o.amount_sen, o.due_at, o.due_at <= now() as ready from waivnest.payouts o join waivnest.pets p on p.id = o.pet_id join waivnest.users u on u.id = o.rescuer_id where o.status = 'due' order by o.due_at limit 50`,
    db()<{ id: string; name: string; contact: string; body: string; created_at: Date }[]>`select id, name, contact, body, created_at from waivnest.messages where not handled order by created_at limit 50`,
    db()<{ id: string; name: string; email: string; pay_url: string; pay_name: string; pay_checked_at: Date | null }[]>`select id, name, email, pay_url, pay_name, pay_checked_at from waivnest.users where pay_url like 'https://%' order by pay_checked_at desc nulls first, created_at limit 200`,
  ]);
  return (
    <div className="page wrap stack-l">
      <h1 className="calm">Fund desk</h1>
      <p className="lead">The fund holds {rm(fund.heldSen)} and has promised {rm(fund.promisedSen)}.</p>
      <section className="stack"><h2>Payouts due</h2>
        {payouts.length ? <ul className="rows">{payouts.map((p) => <li className="row" key={p.id}><p><span className="strong">{rm(p.amount_sen)} to {p.rescuer}</span> for {p.name}<br /><span className="muted small">{p.email}, due {day(p.due_at)}</span></p>
          <div className="actions">
            {p.ready && <ConfirmForm action={adminAction} fields={{ step: 'pay', id: p.id }} open="Record payout" title={`Record ${rm(p.amount_sen)} to ${p.rescuer}?`} body="Send the bank transfer first, then enter its reference. The ledger line cannot be changed afterwards." confirm="Record payout" plain={false}><div className="control"><label htmlFor={`r-${p.id}`}>Bank reference</label><p className="hint">Shown in the public ledger, so leave out names and account numbers.</p><input id={`r-${p.id}`} className="input" name="reference" required maxLength={60} autoComplete="off" /></div></ConfirmForm>}
            <ConfirmForm action={adminAction} fields={{ step: 'cancel', id: p.id }} open="Pet came back" title={`Cancel this payout and list ${p.name} again?`} body="Use this only when the adoption has fallen through." confirm="Cancel payout" />
          </div></li>)}</ul> : <p className="empty">No payouts are due.</p>}</section>
      <section className="stack"><h2>Listings to check</h2>
        {listings.length ? <ul className="rows">{listings.map((l) => <li className="row" key={l.id}><p><Link href={`/pets/${l.slug}`}>{l.name}</Link> from {l.rescuer}, {rm(l.fee_sen)}</p>
          <div className="actions"><ConfirmForm action={adminAction} fields={{ step: 'approve', id: l.id }} open="Approve" title={`Show ${l.name} to everyone?`} body="The listing joins the public list and can get a cover." confirm="Approve listing" plain={false} /><ConfirmForm action={adminAction} fields={{ step: 'reject', id: l.id }} open="Turn down" title={`Turn down ${l.name}’s listing?`} body="Its page stops working, and any cover on it ends." confirm="Turn down listing" /></div></li>)}</ul> : <p className="empty">No listings are waiting.</p>}</section>
      <section className="stack"><h2>Payment pages</h2>
        {pages.length ? <ul className="rows">{pages.map((u) => <li className="row" key={u.id}><p><span className="strong">{u.name}</span>, {u.email}<br />Name on the page: {u.pay_name}<br /><a href={u.pay_url} target="_blank" rel="noopener noreferrer nofollow" style={{ overflowWrap: 'anywhere' }}>{u.pay_url}</a>{u.pay_checked_at && <><br /><span className="muted small">Checked {day(u.pay_checked_at)}</span></>}</p>
          <div className="actions">{!u.pay_checked_at && <ConfirmForm action={adminAction} fields={{ step: 'pay-page', id: u.id, url: u.pay_url, name: u.pay_name }} open="Approve" title={`Let donors pay ${u.pay_name} here?`} body="Approve only if the page belongs to this rescuer: the name matches their registration, and you have asked them through a contact that you found yourself." confirm="Approve payment page" plain={false} />}<ConfirmForm action={adminAction} fields={{ step: 'no-pay-page', id: u.id }} open="Take down" title="Take down this payment page?" body="Donors stop seeing it at once. Everyone who has promised this rescuer a fee and has not paid is told that they owe nothing." confirm="Take down payment page" /></div></li>)}</ul> : <p className="empty">No rescuer has added a payment page.</p>}</section>
      <section className="stack"><h2>Messages</h2>
        {messages.length ? <ul className="rows">{messages.map((m) => <li className="row" key={m.id}><p><span className="strong">{m.name}</span>, {m.contact}<br /><span style={{ whiteSpace: 'pre-line' }}>{m.body}</span><br /><span className="muted small">{day(m.created_at)}</span></p>
          <ConfirmForm action={adminAction} fields={{ step: 'answered', id: m.id }} open="Mark as answered" title="Mark this message as answered?" body="It leaves this list and is deleted after 90 days." confirm="Mark as answered" /></li>)}</ul> : <p className="empty">No messages are waiting.</p>}</section>
    </div>
  );
}
