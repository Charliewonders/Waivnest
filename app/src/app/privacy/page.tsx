import type { Metadata } from 'next';
import Link from 'next/link';
import { UPDATED } from '@/lib/content';
import { day } from '@/lib/dates';
import { mailOn } from '@/lib/mail';

export const metadata: Metadata = { title: 'Privacy', alternates: { canonical: '/privacy' } };
export default function Privacy() {
  return (
    <div className="page wrap"><div className="prose">
      <h1>Privacy</h1>
      <p className="lead">We store what a gift, a listing or an adoption needs, and nothing else.</p>
      <h2>If you give</h2><p>The amount, the time, the pet you chose, the name you typed for the receipt, and which link brought you here. Card details go to Stripe and never reach us. The public ledger shows the amount and a reference, not your name.</p>
      <h2>If you promise a fee</h2><p>Your name, and the phone number or email you give. The rescuer of that pet sees them, to check that you are there and to tell you when it is time to pay. If you pay, we also keep the number on your receipt. The person at our desk sees all three if the adoption or the payment has to be checked. They are deleted 90 days after the promise is settled. The payment page belongs to the rescuer, and its own privacy terms apply there.</p>
      <h2>If you ask to adopt</h2><p>Your name, contact, kind of home and message. The rescuer of that pet sees them, and so does the person at our desk if a donor pays the fee and the adoption has to be checked. They are deleted 90 days after you sent them, or when the request closes if that is later. A request that nobody answers closes after 180 days. A scrambled form of your contact stays for a year. It cannot be read, and shows us only whether the same person adopts again and again from one rescuer.</p>
      <h2>If you list pets</h2><p>Your name or shelter, town, email, the address of your payment page and the name on it, and a scrambled form of your password that cannot be read back. If you ask to be paid, we also keep a note of how we made sure who you are, without ID or account numbers. Photos are redrawn when you upload them, which removes the place and camera details hidden in the file.</p>
      {mailOn() && <><h2>Emails</h2><p>We write only about your own pets, promises and account, and never to sell something. An email is deleted here as soon as it is sent.</p></>}
      <h2>Cookies</h2><p>Up to three: one keeps you signed in, one remembers light or dark, one remembers that you closed the cookie note. There are no trackers and no advertising.</p>
      <h2>Protection against abuse</h2><p>We count recent requests using a scrambled form of your internet address, deleted within two days. When an adoption is confirmed, the same scrambled form is kept for 90 days, to notice when both sides are one person. When a fee is promised it is kept until you answer, 3 days at most, so that one visitor cannot fill a pet’s page with jokes.</p>
      <h2>See or delete your data</h2><p><Link href="/help#message">Write to us</Link>. Ledger lines stay, because the record would break without them, and they hold no names of people.</p>
      <p className="muted small">Last updated {day(UPDATED)}</p>
    </div></div>
  );
}
