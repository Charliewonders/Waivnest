import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { playAction, promiseStep } from '@/app/actions';
import { ConfirmForm, CopyButton, Form } from '@/components/Form';
import { MoneyPath } from '@/components/MoneyPath';
import { PrintButton, TopWhen } from '@/components/Small';
import { day } from '@/lib/dates';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { rm } from '@/lib/money';
import { RULES } from '@/lib/rules';
import { freshen } from '@/lib/service';

export const metadata: Metadata = { title: 'Your promise', robots: { index: false } };

interface Row {
  code: string; amount_sen: number; donor_name: string; status: 'open' | 'due' | 'sent' | 'kept' | 'missed' | 'ended'; created_at: Date; expires_at: Date; due_at: Date | null; closed_at: Date | null;
  pet_id: string; name: string; slug: string; pet_status: string; sample: boolean; adopted_at: Date | null; rescuer: string; pay_name: string; pay_url: string; pay_checked_at: Date | null;
}

export default async function PromisePage({ params }: PageProps<'/promise/[token]'>) {
  const { token } = await params;
  await freshen().catch(console.error);
  const [p] = await db()<Row[]>`
    select r.code, r.amount_sen, r.donor_name, r.status, r.created_at, r.expires_at, r.due_at, r.closed_at, p.id as pet_id, p.name, p.slug, p.status as pet_status, p.sample, p.adopted_at,
      u.name as rescuer, u.pay_name, u.pay_url, u.pay_checked_at
    from waivnest.promises r join waivnest.pets p on p.id = r.pet_id join waivnest.users u on u.id = p.owner_id where r.token = ${token}`;
  if (!p) notFound();
  const sum = rm(p.amount_sen);
  const owed = p.status === 'due' || p.status === 'missed';
  const words = {
    open: [`You promised ${p.name}’s fee`, `There is nothing to pay yet. If ${p.name} is adopted by ${day(p.expires_at)}, you pay ${sum} to ${p.rescuer} from this page. If not, the promise ends.`],
    due: [`${p.name} is home. Pay ${sum} to ${p.rescuer}`, `You promised this fee on ${day(p.created_at)}. Please pay by ${p.due_at ? day(p.due_at) : ''}.`],
    missed: [`${p.name}’s fee is still waiting`, `${p.rescuer} has not received the ${sum} you promised. You can still pay it.`],
    sent: ['Thank you. The rescuer checks next', `${p.rescuer} confirms here once ${sum} has arrived. It can take a few days.`],
    kept: [`You paid ${p.name}’s adoption fee`, `${p.rescuer} received ${sum}${p.closed_at ? ` on ${day(p.closed_at)}` : ''}.`],
    ended: ['This promise has ended', `You owe nothing for ${p.name}.`],
  }[p.status] as [string, string];
  const at = { open: 1, due: 2, missed: 2, sent: 3, kept: 4, ended: 0 }[p.status];
  return (
    <div className="page wrap stack-l">
      <TopWhen changes={p.status} />
      <header className="split">
        <div className="stack narrow"><h1 className="calm">{words[0]}</h1><p className="lead">{words[1]}</p></div>
        {p.status !== 'ended' && <div className="actions no-print"><CopyButton text={`${env.siteUrl}/promise/${token}`} label="Copy private link" />{p.status === 'kept' && <PrintButton />}</div>}
      </header>

      {owed && (p.pay_checked_at && p.pay_url ? (
        <section className="panel stack-l">
          <ol className="prose" style={{ listStyle: 'decimal', paddingLeft: 24 }}>
            <li>Open the payment page. The money goes to <strong>{p.pay_name}</strong>{p.sample ? ' (example, nothing is charged)' : <> on <strong>{new URL(p.pay_url).hostname}</strong></>}.</li>
            <li>Pay <strong>{sum}</strong>, and write <strong>{p.code}</strong> where the page takes a note or reference.</li>
            <li>Come back here and press <strong>I have paid {sum}</strong>.</li>
          </ol>
          <div className="actions">
            <a className="button" href={p.pay_url} target="_blank" rel="noopener noreferrer nofollow">Open payment page</a>
            <CopyButton text={p.code} label={`Copy ${p.code}`} />
            <Form action={promiseStep} submit={`I have paid ${sum}`} compact plain className=""><input type="hidden" name="link" value={token} /><input type="hidden" name="step" value="paid" /></Form>
          </div>
          {!p.sample && <p className="small muted">If anything looks wrong, such as another name on the page or doubt that {p.name} was adopted, <Link href="/help#message">write to us</Link> before you pay.</p>}
        </section>
      ) : <p className="message">{p.rescuer} has changed their payment page and we are checking it. Do not pay yet. You get {RULES.promiseDueDays} days again once it is checked.</p>)}

      {p.status === 'open' && <p className="message">Save this private link, because you pay from this page later. {p.rescuer} has your contact and is asked to write to you when {p.name} goes home.</p>}

      {p.status !== 'ended' && <MoneyPath level="h2" at={at} steps={[
        { icon: 'tag', title: 'You promised', text: `${sum} on ${day(p.created_at)}.` },
        { icon: 'home', title: `${p.name} goes home`, text: p.adopted_at && at > 1 ? `Adopted on ${day(p.adopted_at)}.` : 'The adopter and the rescuer both confirm it.' },
        { icon: 'clock', title: 'You pay the rescuer', text: at > 2 ? 'You told us it is paid.' : `On their own page, within ${RULES.promiseDueDays} days.` },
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
          <dt>Amount</dt><dd>{sum}{p.sample ? ', example' : ''}</dd>
        </dl>
      </section>}
      <div className="actions no-print">
        {p.status === 'open' && <ConfirmForm action={promiseStep} fields={{ link: token, step: 'back' }} open="Take back my promise" title={`Take back your promise for ${p.name}?`} body="Another donor can then promise the fee. You owe nothing." confirm="Take it back" />}
        {(p.status === 'ended' || p.status === 'kept') && <Link className="button" href="/pets?cover=needed">See pets that need a donor</Link>}
        <Link className="button plain compact" href={`/pets/${p.slug}`}>See {p.name}</Link>
      </div>
    </div>
  );
}
