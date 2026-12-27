import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { playAction, promiseStep } from '@/app/actions';
import { ConfirmForm, CopyButton, Form } from '@/components/Form';
import { ReceiptField } from '@/components/forms';
import { Out } from '@/components/Out';
import { MoneyPath } from '@/components/MoneyPath';
import { PrintButton, Refresh, TopWhen } from '@/components/Small';
import { day } from '@/lib/dates';
import { db } from '@/lib/db';
import { beaconUrl } from '@/lib/draw';
import { env } from '@/lib/env';
import { mailOn } from '@/lib/mail';
import { rm } from '@/lib/money';
import { showPhone } from '@/lib/phone';
import { RULES } from '@/lib/rules';
import { freshen } from '@/lib/service';
import { runDraws } from '@/lib/trial';

export const metadata: Metadata = { title: 'Your promise', robots: { index: false } };

interface Row {
  code: string; amount_sen: number; donor_name: string; contact: string; receipt: string; earlier_receipts: string[]; pay_from: Date | null; denied_at: Date | null; decided: string;
  pair: string | null; other: string | null; round: number | null; drawn: boolean;
  status: 'new' | 'draw' | 'open' | 'home' | 'due' | 'sent' | 'asked' | 'kept' | 'missed' | 'ended'; created_at: Date; expires_at: Date; due_at: Date | null; closed_at: Date | null;
  pet_id: string; name: string; slug: string; pet_status: string; sample: boolean; adopted_at: Date | null; rescuer: string; pay_name: string; pay_url: string; pay_checked_at: Date | null;
}

export default async function PromisePage({ params }: PageProps<'/promise/[token]'>) {
  const { token } = await params;
  await runDraws().catch(console.error);
  await freshen().catch(console.error);
  const [p] = await db()<Row[]>`
    select r.code, r.amount_sen, r.donor_name, r.contact, r.receipt, r.earlier_receipts, r.pay_from, r.denied_at, r.decided, r.status, r.created_at, r.expires_at, r.due_at, r.closed_at, p.id as pet_id, p.name, p.slug, p.status as pet_status, p.sample, p.adopted_at,
      u.name as rescuer, u.pay_name, u.pay_url, u.pay_checked_at, t.code as pair, b.name as other, t.round::float8 as round, t.picked is not null as drawn
    from waivnest.promises r join waivnest.pets p on p.id = r.pet_id join waivnest.users u on u.id = p.owner_id
    left join waivnest.trial_pairs t on t.id = r.pair_id left join waivnest.pets b on b.id = case when t.first_pet = p.id then t.second_pet else t.first_pet end where r.token = ${token}`;
  if (!p) notFound();
  // Until the draw, a promise for a pair of the trial is for either pet.
  const either = !!p.pair && !p.drawn, name = either ? `${p.name} or ${p.other}` : p.name;
  const sum = `${either ? 'up to ' : ''}${rm(p.amount_sen)}`;
  const owed = p.status === 'due' || p.status === 'missed';
  const byMail = mailOn() && p.contact.includes('@');
  const words = {
    new: ['Answer one message to start your promise', `${byMail ? `We sent an email to ${p.contact}` : `${p.rescuer} writes to you at ${showPhone(p.contact)}`}. Open the link in it by ${day(p.expires_at)}. Until then your promise does not count.`],
    draw: ['The draw is running', `Public random number ${p.round?.toLocaleString('en-MY')} decides between ${p.name} and ${p.other}. It comes out within a few seconds, and nobody knows it before then.`],
    open: [p.pair ? `The draw picked ${p.name}` : `You promised ${p.name}’s fee`, `There is nothing to pay yet. If ${p.name} is adopted by ${day(p.expires_at)}, you pay ${sum} to ${p.rescuer} from this page. If not, the promise ends.`],
    home: [`${p.name} has gone home`, `Nothing to pay yet. ${p.pay_from && p.pay_from > new Date() ? `If ${p.name} is still there on ${day(p.pay_from)}, this page shows where to pay the ${sum}.` : `We are checking the adoption. This page shows where to pay once we have.`}`],
    due: [`${p.name} is home. Pay ${sum} to ${p.rescuer}`, `You promised this fee on ${day(p.created_at)}. Please pay by ${p.due_at ? day(p.due_at) : ''}.`],
    missed: [`${p.name}’s fee is still waiting`, `${p.rescuer} has not received the ${sum} you promised. You can still pay it.`],
    asked: ['We are looking into your payment', `We compare your receipt with ${p.rescuer}’s account. There is nothing for you to do.`],
    sent: ['Thank you. The rescuer checks next', `${p.rescuer} confirms here once ${sum} has arrived. It can take a few days.`],
    kept: [`You paid ${p.name}’s adoption fee`, `${p.rescuer} received ${sum}${p.closed_at ? ` on ${day(p.closed_at)}` : ''}.`],
    ended: ['This promise has ended', `You owe nothing for ${name}.`],
  }[p.status] as [string, string];
  // Never ask somebody to pay twice.
  if (owed && p.denied_at) [words[0], words[1]] = p.decided === 'unpaid'
    ? [`Your ${sum} did not reach ${p.rescuer}`, `We compared your receipt with their account. Ask your bank where the money went before you pay again. Please settle it by ${p.due_at ? day(p.due_at) : ''}.`]
    : [`${p.rescuer} has not found your ${sum}`, 'If you have paid, do not pay again. Ask us to look into it. If the payment failed, you can pay below.'];
  const at = { new: 0, draw: 1, open: 1, home: 2, due: 2, missed: 2, sent: 3, asked: 3, kept: 4, ended: 0 }[p.status];
  return (
    <div className="page wrap stack-l">
      <TopWhen changes={p.status} />
      <header className="split">
        <div className="stack narrow"><h1 className="calm">{words[0]}</h1><p className="lead">{words[1]}</p></div>
        {p.status !== 'ended' && <div className="actions no-print"><CopyButton text={`${env.siteUrl}/promise/${token}`} label="Copy private link" />{p.status === 'kept' && <PrintButton />}</div>}
      </header>

      {owed && p.denied_at && p.decided !== 'unpaid' && (
        <div className="actions"><ConfirmForm action={promiseStep} fields={{ link: token, step: 'look' }} open="I did pay, look into it" title="Shall we look into it?" body={`A person compares your receipt number, ${p.receipt}, with ${p.rescuer}’s account. Keep your receipt, because we may ask for it.`} confirm="Look into it" plain={false} /></div>)}

      {owed && (p.pay_checked_at && p.pay_url ? (
        <section className="panel stack-l">
          <ol className="prose" style={{ listStyle: 'decimal', paddingLeft: 24 }}>
            <li>Open the payment page. The money goes to <strong>{p.pay_name}</strong>{p.sample ? ' (example, nothing is charged)' : <> on <strong>{new URL(p.pay_url).hostname}</strong></>}.</li>
            <li>Pay <strong>{sum}</strong>, and write <strong>{p.code}</strong> where the page takes a note or reference.</li>
            <li>Come back here and press <strong>I have paid {sum}</strong>.</li>
          </ol>
          <div className="actions">
            <Out className="button" href={p.pay_url}>Open payment page</Out>
            <CopyButton text={p.code} label={`Copy ${p.code}`} />
            {p.sample ? <Form action={promiseStep} submit={`I have paid ${sum}`} compact plain className=""><input type="hidden" name="link" value={token} /><input type="hidden" name="step" value="paid" /></Form>
              : <ConfirmForm action={promiseStep} fields={{ link: token, step: 'paid' }} open={`I have paid ${sum}`} title={`Have you paid ${sum}?`} body={`${p.rescuer} looks for it and answers within ${RULES.moneyDays} days.`} confirm="Yes, it is paid"><ReceiptField /></ConfirmForm>}
          </div>
          {!p.sample && <p className="small muted">If anything looks wrong, such as another name on the page or doubt that {p.name} was adopted, <Link href="/help#message">write to us</Link> before you pay.</p>}
        </section>
      ) : <p className="message">{p.rescuer} has changed their payment page and we are checking it. Do not pay yet. You get {RULES.promiseDueDays} days again once it is checked.</p>)}

      {p.status === 'draw' && <Refresh />}
      {p.status === 'open' && <p className="message">Save this private link, because you pay from this page later. {p.sample ? `A real rescuer would first check that your contact works, and you would wait ${RULES.payoutHoldDays} days after the adoption.` : byMail ? `We email you when it is time to pay.` : `${p.rescuer} has your contact and is asked to write to you when it is time to pay.`}</p>}

      {p.status !== 'ended' && <MoneyPath level="h2" at={at} steps={[
        p.status === 'new' ? { icon: 'chat', title: 'You answer', text: 'Open the link in the message.' } : { icon: 'tag', title: 'You promised', text: `${either ? `Up to ${rm(p.amount_sen)}` : sum} on ${day(p.created_at)}.` },
        { icon: 'home', title: either ? 'The picked pet goes home' : `${p.name} goes home`, text: p.adopted_at && at > 1 ? `Adopted on ${day(p.adopted_at)}.` : 'The adopter and the rescuer both confirm it.' },
        { icon: 'clock', title: 'You pay the rescuer', text: at > 2 ? 'You told us it is paid.' : p.sample || owed ? `On their own page, within ${RULES.promiseDueDays} days.` : `On their own page, after a wait of ${RULES.payoutHoldDays} days.` },
        { icon: 'ledger', title: 'The rescuer confirms', text: at > 3 ? 'It is in the public ledger.' : 'Then it is written in the public ledger.' },
      ]} />}

      {p.sample && p.status === 'open' && p.pet_status === 'listed' && !env.live && (
        <section className="panel stack no-print">
          <h2>See what happens next</h2>
          <p>{p.name} is an example pet, so you can play either ending now. If you leave it, the example starts again after {RULES.testCoverHours} hours.</p>
          <div className="actions">
            <Form action={playAction} submit={`${p.name} is adopted`} compact className=""><input type="hidden" name="pet" value={p.pet_id} /><input type="hidden" name="ending" value="adopted" /></Form>
            <Form action={playAction} submit="30 days pass" compact plain className=""><input type="hidden" name="pet" value={p.pet_id} /><input type="hidden" name="ending" value="expired" /></Form>
          </div>
        </section>
      )}

      {p.status !== 'ended' && <section>
        <h2 style={{ marginBottom: 20 }}>Details</h2>
        <dl className="facts">
          <dt>Payment reference</dt><dd>{p.code}</dd>
          <dt>From</dt><dd>{p.donor_name}</dd>
          <dt>To</dt><dd>{p.rescuer}</dd>
          <dt>Amount</dt><dd>{either ? `Up to ${rm(p.amount_sen)}` : sum}{p.sample ? ', example' : ''}</dd>
          {p.pair && p.round && <><dt>Draw</dt><dd>Pair {p.pair}, <Out href={beaconUrl(p.round)}>number {p.round.toLocaleString('en-MY')}</Out>. <Link href="/trial#draws">Check it</Link></dd></>}
          {p.receipt && <><dt>Your receipt number{p.earlier_receipts.length > 0 && 's'}</dt><dd>{[...p.earlier_receipts, p.receipt].join(', ')}</dd></>}
        </dl>
      </section>}
      <div className="actions no-print">
        {(p.status === 'open' || p.status === 'new') && <ConfirmForm action={promiseStep} fields={{ link: token, step: 'back' }} open="Take back my promise" title={`Take back your promise for ${name}?`} body="Another donor can then promise the fee. You owe nothing." confirm="Take it back" />}
        {(p.status === 'ended' || p.status === 'kept') && <Link className="button" href="/pets?cover=needed">See pets that need a donor</Link>}
        <Link className="button plain compact" href={`/pets/${p.slug}`}>See {p.name}</Link>
      </div>
    </div>
  );
}
