import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { adopterConfirms } from '@/app/actions';
import { ConfirmForm, CopyButton } from '@/components/Form';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { DAY } from '@/lib/dates';
import { rm } from '@/lib/money';
import { RULES } from '@/lib/rules';

export const metadata: Metadata = { title: 'Your adoption request', robots: { index: false } };

export default async function Adoption({ params }: PageProps<'/adoption/[token]'>) {
  const { token } = await params;
  const [a] = await db()<{ status: string; adopter_confirmed_at: Date | null; name: string; slug: string; rescuer: string; fee_sen: number; cover_sen: number | null; paid_sen: number | null; promised: number | null; back: boolean }[]>`
    select a.status, a.adopter_confirmed_at, p.name, p.slug, u.name as rescuer, p.fee_sen, c.amount_sen as cover_sen,
      (select o.amount_sen from waivnest.payouts o where o.pet_id = p.id and o.status <> 'cancelled' order by o.created_at desc limit 1) as paid_sen,
      (select r.amount_sen from waivnest.promises r where r.pet_id = p.id and r.status in ('open', 'home', 'due', 'sent', 'asked', 'kept') order by r.created_at desc limit 1) as promised,
      a.status = 'adopted' and not p.sample and p.adopted_at > ${new Date(Date.now() - RULES.payoutHoldDays * DAY)} and not exists (select 1 from waivnest.payouts o where o.pet_id = p.id and o.status = 'paid')
        and not exists (select 1 from waivnest.promises r where r.pet_id = p.id and r.status in ('sent', 'asked', 'kept')) as back
    from waivnest.applications a join waivnest.pets p on p.id = a.pet_id join waivnest.users u on u.id = p.owner_id
    left join waivnest.covers c on c.pet_id = p.id and c.status = 'open' where a.token = ${token}`;
  if (!a) notFound();
  const owed = a.fee_sen - (a.cover_sen ?? 0);
  return (
    <div className="page wrap"><div className="narrow stack-l">
      {a.status === 'new' && <><h1 className="calm">Your request for {a.name} is with {a.rescuer}</h1><p className="lead">They will contact you if they want to arrange a visit. Keep this page: it is how you confirm the adoption later.</p></>}
      {a.status === 'chosen' && <><h1 className="calm">{a.rescuer} chose your home for {a.name}</h1>
        <p className="lead">{a.promised ? `A donor has promised to pay ${a.rescuer} ${a.promised < a.fee_sen ? `${rm(a.promised)} of the fee. You pay the other ${rm(a.fee_sen - a.promised)}` : `the ${rm(a.fee_sen)} fee, so you do not pay it`}. Ask ${a.rescuer} what happens if the donor does not pay.` : a.cover_sen ? (owed > 0 ? `The fund covers ${rm(a.cover_sen)} of the fee. You pay ${rm(owed)}.` : 'The adoption fee is covered, so you pay nothing.') : a.fee_sen ? `The adoption fee is ${rm(a.fee_sen)}, paid to the rescuer.` : 'There is no adoption fee.'}</p>
        {a.adopter_confirmed_at ? <p className="message">You have confirmed. {a.rescuer} confirms next.</p>
          : <ConfirmForm action={adopterConfirms} fields={{ link: token }} open={`${a.name} is home with me`} title={`Is ${a.name} home with you now?`} body="Confirm only after you have brought the pet home. This is what gets the rescuer paid." confirm="Yes, confirm the adoption" plain={false} />}</>}
      {a.status === 'adopted' && <><h1 className="calm">{a.name} is home</h1><p className="lead">Thank you for giving {a.name} a place.{a.paid_sen ? ` The fund covers ${rm(a.paid_sen)} of the adoption fee.` : a.promised ? ' A donor pays the fee once you have settled in.' : ''}</p>
        {a.back && <ConfirmForm action={adopterConfirms} fields={{ link: token, step: 'back' }} open={`${a.name} is not with me`} title={`Is ${a.name} not with you?`} body={`The adoption is undone, nobody is paid, and ${a.rescuer} is told.`} confirm="Undo the adoption" />}</>}
      {(a.status === 'declined' || a.status === 'withdrawn') && <><h1 className="calm">This request is closed</h1><p className="lead">{a.name} is going to another home or is not available. <Link href="/pets">See other pets</Link></p></>}
      {(a.status === 'new' || a.status === 'chosen') && <div className="actions"><CopyButton text={`${env.siteUrl}/adoption/${token}`} label="Copy private link" /><Link href={`/pets/${a.slug}`}>See {a.name}</Link></div>}
    </div></div>
  );
}
