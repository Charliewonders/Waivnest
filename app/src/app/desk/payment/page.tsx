import type { Metadata } from 'next';
import Link from 'next/link';
import { PayPageForm } from '@/components/forms';
import { requireUser } from '@/lib/auth';
import { day } from '@/lib/dates';
import { db } from '@/lib/db';

export const metadata: Metadata = { title: 'Payment page', robots: { index: false } };

export default async function Payment() {
  const user = await requireUser();
  const [u] = await db()<{ pay_url: string; pay_name: string; pay_checked_at: Date | null }[]>`select pay_url, pay_name, pay_checked_at from waivnest.users where id = ${user.id}`;
  return (
    <div className="page wrap"><div className="narrow stack-l">
      <div className="stack"><h1 className="calm">Your payment page</h1>
        <p className="lead">Donors pay you here, straight into your own account. Waivnest never holds the money and takes no share.</p></div>
      {u!.pay_url && <p className="message">{u!.pay_checked_at ? `Checked on ${day(u!.pay_checked_at)}. If you change it, it is hidden until we have checked it again.` : 'We are checking this page and will contact you to make sure who you are. Donors cannot see it yet.'}</p>}
      <PayPageForm name={u!.pay_name} url={u!.pay_url} />
      <div className="prose">
        <h2>If you have no payment page</h2>
        <p>Open an account in your own or your shelter’s name with a payment company that serves Malaysia, such as HitPay, Billplz, toyyibPay or Stripe, and make a payment link that lets the donor type a note. They ask for your registration papers and take a fee from each payment.</p>
        <p><Link href="/desk">Back to your pets</Link></p>
      </div>
    </div></div>
  );
}
