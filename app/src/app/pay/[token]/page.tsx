import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { payTest } from '@/app/actions';
import { Form } from '@/components/Form';
import { Out } from '@/components/Out';
import { Refresh } from '@/components/Small';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { rm } from '@/lib/money';
import { checkoutUrl, checkPending } from '@/lib/payments';

export const metadata: Metadata = { title: 'Payment', robots: { index: false } };

interface Gift { id: string; amount_sen: number; status: string; provider: 'test' | 'stripe'; provider_ref: string | null; name: string | null }
const load = async (token: string) => (await db()<Gift[]>`
  select g.id, g.amount_sen, g.status, g.provider, g.provider_ref, p.name from waivnest.gifts g left join waivnest.pets p on p.id = g.pet_id where g.token = ${token}`)[0];

export default async function Pay({ params }: PageProps<'/pay/[token]'>) {
  const { token } = await params;
  let gift = await load(token);
  if (!gift) notFound();
  if (gift.status === 'pending' && gift.provider_ref) {
    await checkPending(gift.id, gift.provider_ref).catch(console.error);
    gift = (await load(token))!;
  }
  if (gift.status !== 'pending') redirect(`/gift/${token}`);
  const sum = rm(gift.amount_sen);
  const what = <dl className="facts"><dt>For</dt><dd>{gift.name ? `${gift.name}’s adoption fee first` : 'The fund'}</dd></dl>;
  if (gift.provider === 'stripe') {
    const url = gift.provider_ref ? await checkoutUrl(gift.provider_ref).catch(() => null) : null;
    return (
      <div className="page wrap"><div className="narrow stack-l">
        <h1 className="calm">Pay {sum}</h1>
        <p className="lead">{url ? 'Stripe’s payment page opens in a new tab. Your receipt appears here once you have paid.' : 'This payment page has closed, and nothing was taken.'}</p>
        {what}
        {url ? <><Out className="button" href={url}>Open payment page</Out><Refresh /></> : <Link className="button" href="/give">Start again</Link>}
        <p><Link href="/give?cancelled=1">Cancel this gift</Link></p>
      </div></div>
    );
  }
  if (env.stripeKey) notFound(); // the test checkout exists only while no payment key is set
  return (
    <div className="page wrap"><div className="narrow stack-l">
      <h1 className="calm">Test payment of {sum}</h1>
      <p className="lead">This stands in for the card page. Nothing is charged. Everything after it is the real thing: the fund, the ledger and your receipt.</p>
      {what}
      <Form action={payTest} submit={`Pay ${sum} in test money`}><input type="hidden" name="gift" value={token} /></Form>
      <p><Link href="/give?cancelled=1">Cancel this gift</Link></p>
    </div></div>
  );
}
