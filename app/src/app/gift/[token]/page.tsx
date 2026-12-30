import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { playAction } from '@/app/actions';
import { CopyButton, Form } from '@/components/Form';
import { MoneyPath } from '@/components/MoneyPath';
import { PrintButton, Refresh, TopWhen } from '@/components/Small';
import { DAY, day } from '@/lib/dates';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { rm } from '@/lib/money';
import { checkPending } from '@/lib/payments';
import { RULES } from '@/lib/rules';
import { petBySlug } from '@/lib/pets';
import { giftRef } from '@/lib/service';
import { fundState } from '@/lib/stats';

export const metadata: Metadata = { title: 'Your gift', robots: { index: false } };

interface Gift {
  id: string; amount_sen: number; used_sen: number; refunded_sen: number; status: string; provider: string; provider_ref: string | null; donor_name: string; received_at: Date | null; created_at: Date; live: boolean;
  pet_id: string | null; name: string | null; slug: string | null; pet_status: string | null; sample: boolean | null; cover_until: Date | null; cover_ended: boolean;
}
const names = new Intl.ListFormat('en-GB').format.bind(new Intl.ListFormat('en-GB'));
const load = (token: string) => db()<Gift[]>`
  select g.id, g.amount_sen, g.used_sen, g.refunded_sen, g.status, g.provider, g.provider_ref, g.donor_name, g.received_at, g.created_at, g.live, g.pet_id, p.name, p.slug, p.status as pet_status, p.sample, c.expires_at as cover_until,
    exists (select 1 from waivnest.covers e where e.pet_id = g.pet_id and e.status = 'expired' and e.closed_at >= g.received_at) as cover_ended
  from waivnest.gifts g left join waivnest.pets p on p.id = g.pet_id left join waivnest.covers c on c.pet_id = p.id and c.status = 'open' where g.token = ${token}`;

export default async function GiftPage({ params }: PageProps<'/gift/[token]'>) {
  const { token } = await params;
  let [gift] = await load(token);
  if (!gift) notFound();
  if (gift.status === 'pending' && gift.provider === 'stripe' && gift.provider_ref) {
    await checkPending(gift.id, gift.provider_ref).catch(console.error);
    [gift] = await load(token);
  }
  const g = gift!;
  if (g.status === 'pending' || g.status === 'failed') {
    return (
      <div className="page wrap"><div className="narrow stack-l">
        <h1 className="calm">{g.status === 'pending' ? 'Waiting for your payment' : 'This payment did not go through'}</h1>
        <p className="lead">{g.status === 'pending' ? 'Bank payments can take a few minutes. This page updates by itself.' : 'Nothing was taken. You can try again.'}</p>
        {g.status === 'pending' ? <Refresh /> : <Link className="button" href="/give">Try again</Link>}
      </div></div>
    );
  }
  const uses = await db()<{ amount_sen: number; name: string; slug: string; paid_at: Date }[]>`
    select u.amount_sen, p.name, p.slug, o.paid_at from waivnest.gift_uses u join waivnest.payouts o on o.id = u.payout_id join waivnest.pets p on p.id = o.pet_id where u.gift_id = ${g.id} order by o.paid_at`;
  const left = g.amount_sen - g.used_sen - g.refunded_sen;
  const covered = !!g.cover_until;
  const fund = await fundState();
  const waiting = !covered && g.slug && g.pet_status !== 'adopted' ? await petBySlug(g.slug) : null;
  // Money given before a cover ended is no longer kept for that pet, whoever gives to it later.
  const ended = !!waiting && g.cover_ended;
  const kept = waiting && !ended && waiting.named_sen > 0 && g.received_at ? new Date(g.received_at.getTime() + RULES.keepDays * DAY) : null;
  const own = uses.find((u) => u.slug === g.slug);
  const stage = uses.length ? 4 : covered || (!kept && left > 0) ? 2 : 1;
  const title = g.status === 'refunded' ? `${rm(g.refunded_sen)} was returned to you`
    : uses.length ? (left > 0 ? `Your gift paid ${rm(g.used_sen)} so far` : `${names(uses.map((u) => u.name))} ${uses.length > 1 ? 'are' : 'is'} home. Your gift paid ${rm(g.used_sen)}`)
    : covered ? `${g.name}’s fee is covered` : `Your ${rm(g.amount_sen)} is in the fund`;
  return (
    <div className="page wrap stack-l">
      <TopWhen changes={title} />
      <header className="split">
        <div className="stack narrow"><h1 className="calm">{title}</h1>
          <p className="lead">{
            g.status === 'refunded' ? 'It can take a few days to reach your account.'
            : uses.length ? (left > 0 ? `${rm(left)} is still in the fund, ready for the next adoption.` : 'All of it has been spent on adoption fees.')
            : covered ? `If ${g.name} is adopted by ${day(g.cover_until!)}, the fund pays the fee. If not, your gift covers another pet.`
            : waiting && !ended && waiting.named_sen >= Math.min(waiting.fee_sen, RULES.maxCoverSen) ? `The whole fee is given. ${g.name}’s cover opens once the listing has been checked.`
            : waiting && kept ? `${rm(waiting.named_sen)} of ${g.name}’s ${rm(Math.min(waiting.fee_sen, RULES.maxCoverSen))} is given so far. Your gift is kept for ${g.name} until ${day(kept)}, then it covers another pet.`
            : ended ? `${g.name}’s cover ended without an adoption, so no fee was paid. ${fund.covers ? `Your money is standing behind ${fund.covers === 1 ? 'the pet' : `the ${fund.covers} pets`} covered now.` : 'Your money is ready for the next pet that needs a cover.'}`
            : fund.covers ? `It is standing behind ${fund.covers === 1 ? 'the pet' : `the ${fund.covers} pets`} covered now.` : 'It is ready for the next pet that needs a cover.'}</p>
        </div>
        <div className="actions no-print"><CopyButton text={`${env.siteUrl}/gift/${token}`} label="Copy private link" /><PrintButton /></div>
      </header>
      {g.status !== 'refunded' && <MoneyPath level="h2" at={stage} steps={[
        { icon: 'tag', title: 'You gave', text: `${rm(g.amount_sen)} on ${day(g.received_at!)}.` },
        { icon: 'clock', title: ended ? `${g.name}’s cover ended` : covered || own || kept ? `Cover for ${g.name}` : 'Behind open covers', text: covered ? `Open until ${day(g.cover_until!)}.` : own ? 'Opened and used.' : ended ? (fund.covers ? 'Your gift covers another pet now.' : 'Your gift covers the next pet.') : kept ? 'Waiting for the whole fee.' : 'Ready for the next adoption.' },
        { icon: 'home', title: uses.length ? uses.map((u) => u.name).join(', ') : 'A pet goes home', text: uses.length ? `Adopted${uses.length > 1 ? ', one after the other' : ''}.` : 'Both sides confirm it.' },
        { icon: 'ledger', title: uses.length ? 'Rescuer paid' : 'The rescuer is paid', text: uses.length ? `${rm(g.used_sen)} of your gift.` : 'This page will show it.' },
      ]} />}
      {!!uses.length && (
        <section><h2 style={{ marginBottom: 20 }}>What it paid for</h2>
          <div className="rows">{uses.map((u) => <Link className="row" key={u.slug + u.paid_at} href={`/pets/${u.slug}`}><span><span className="strong">{u.name}</span><br /><span className="muted small">{day(u.paid_at)}</span></span><span className="end">{rm(u.amount_sen)}</span></Link>)}</div>
        </section>
      )}
      {!env.live && covered && g.sample && g.pet_status === 'listed' && (
        <section className="panel stack no-print">
          <h2>See what happens next</h2>
          <p>{g.name} is an example pet, so you can play either ending now instead of waiting {RULES.coverDays} days. If you leave it, the example starts again after {RULES.testCoverHours} hours.</p>
          <div className="actions">
            <Form action={playAction} submit={`${g.name} is adopted`} compact className=""><input type="hidden" name="pet" value={g.pet_id!} /><input type="hidden" name="ending" value="adopted" /></Form>
            <Form action={playAction} submit="30 days pass" compact plain className=""><input type="hidden" name="pet" value={g.pet_id!} /><input type="hidden" name="ending" value="expired" /></Form>
          </div>
        </section>
      )}
      <section>
        <h2 style={{ marginBottom: 20 }}>Receipt</h2>
        <dl className="facts">
          <dt>Reference</dt><dd>{giftRef(g.id)}</dd>
          {g.donor_name && <><dt>From</dt><dd>{g.donor_name}</dd></>}
          <dt>To</dt><dd>{g.live ? env.fundHolder : 'Test fund, no real money'}</dd>
          <dt>Amount</dt><dd>{rm(g.amount_sen)}</dd>
          <dt>Received</dt><dd>{day(g.received_at!)}</dd>
          {g.refunded_sen > 0 && <><dt>Returned</dt><dd>{rm(g.refunded_sen)}</dd></>}
        </dl>
        <p className="no-print" style={{ marginTop: 24 }}><Link className="link" href="/ledger">Find it in the ledger</Link></p>
      </section>
    </div>
  );
}
