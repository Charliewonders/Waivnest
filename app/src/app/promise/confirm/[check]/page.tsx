import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { confirmPromise } from '@/app/actions';
import { Form } from '@/components/Form';
import { db } from '@/lib/db';
import { rm } from '@/lib/money';
import { RULES } from '@/lib/rules';

export const metadata: Metadata = { title: 'Confirm your promise', robots: { index: false } };

/** Opened from the donor's own phone or mailbox. Nothing happens until the button is pressed, because message apps open links by themselves. */
export default async function Confirm({ params }: PageProps<'/promise/confirm/[check]'>) {
  const { check } = await params;
  const [p] = await db()<{ token: string; status: string; amount_sen: number; name: string; other: string | null; rescuer: string }[]>`
    select r.token, r.status, r.amount_sen, p.name, b.name as other, u.name as rescuer from waivnest.promises r join waivnest.pets p on p.id = r.pet_id join waivnest.users u on u.id = p.owner_id
    left join waivnest.trial_pairs t on t.id = r.pair_id left join waivnest.pets b on b.id = t.second_pet where r.check_token = ${check}`;
  if (!p) notFound();
  if (p.status !== 'new' && p.status !== 'ended') redirect(`/promise/${p.token}`);
  return (
    <div className="page wrap"><div className="narrow stack-l">
      {p.status === 'new' ? <>
        <h1 className="calm">{p.other ? `Promise up to ${rm(p.amount_sen)} for ${p.name} or ${p.other}?` : `Promise ${rm(p.amount_sen)} for ${p.name}?`}</h1>
        <p className="lead">There is nothing to pay now. {p.other && 'After you confirm, a public random number picks one of the two. '}If {p.other ? 'that pet' : p.name} is adopted in the next {RULES.coverDays} days, you pay {p.rescuer} after a wait of {RULES.payoutHoldDays} days.</p>
        <Form action={confirmPromise} submit="Confirm my promise"><input type="hidden" name="check" value={check} /></Form>
        <p className="muted">If you did not ask for this, close the page. Nothing happens.</p>
      </> : <>
        <h1 className="calm">{p.other ? `${p.name} and ${p.other} do` : `${p.name} does`} not need your promise any more</h1>
        <p className="lead">You owe nothing. <Link href="/pets?cover=needed">See pets that need a donor</Link></p>
      </>}
    </div></div>
  );
}
