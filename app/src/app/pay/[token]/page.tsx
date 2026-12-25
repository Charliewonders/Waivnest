import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { payTest } from '@/app/actions';
import { Form } from '@/components/Form';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { rm } from '@/lib/money';

export const metadata: Metadata = { title: 'Test payment', robots: { index: false } };

export default async function Pay({ params }: PageProps<'/pay/[token]'>) {
  const { token } = await params;
  if (env.stripeKey) notFound();
  const [gift] = await db()<{ amount_sen: number; status: string; name: string | null }[]>`
    select g.amount_sen, g.status, p.name from waivnest.gifts g left join waivnest.pets p on p.id = g.pet_id where g.token = ${token} and g.provider = 'test'`;
  if (!gift) notFound();
  if (gift.status !== 'pending') redirect(`/gift/${token}`);
  return (
    <div className="page wrap"><div className="narrow stack-l">
      <h1 className="calm">Test payment of {rm(gift.amount_sen)}</h1>
      <p className="lead">This stands in for the card page. Nothing is charged. Everything after it is the real thing: the fund, the ledger and your receipt.</p>
      <dl className="facts"><dt>For</dt><dd>{gift.name ? `${gift.name}’s adoption fee first` : 'The fund'}</dd></dl>
      <Form action={payTest} submit={`Pay ${rm(gift.amount_sen)} in test money`}><input type="hidden" name="gift" value={token} /></Form>
      <p><Link href="/give?cancelled=1">Cancel this gift</Link></p>
    </div></div>
  );
}
