import type { Metadata } from 'next';
import Link from 'next/link';
import { UPDATED } from '@/lib/content';
import { day } from '@/lib/dates';

export const metadata: Metadata = { title: 'Privacy', alternates: { canonical: '/privacy' } };
export default function Privacy() {
  return (
    <div className="page wrap"><div className="prose">
      <h1>Privacy</h1>
      <p className="lead">We store what a gift, a listing or an adoption needs, and nothing else.</p>
      <h2>If you give</h2><p>The amount, the time, the pet you chose, the name you typed for the receipt, and which link brought you here. Card details go to Stripe and never reach us. The public ledger shows the amount and a reference, not your name.</p>
      <h2>If you promise a fee</h2><p>Your name, and the phone number or email you give. Only the rescuer of that pet sees them, to tell you when the pet has gone home. They are deleted 90 days after the promise is settled. The payment page belongs to the rescuer, and its own privacy terms apply there.</p>
      <h2>If you ask to adopt</h2><p>Your name, contact, kind of home and message. Only the rescuer of that pet sees them. They are deleted 90 days after you sent them if the request is closed, and after 180 days in every case.</p>
      <h2>If you list pets</h2><p>Your name or shelter, town, email, the address of your payment page and the name on it, and a scrambled form of your password that cannot be read back. Photos are redrawn when you upload them, which removes the place and camera details hidden in the file.</p>
      <h2>Cookies</h2><p>Up to three: one keeps you signed in, one remembers light or dark, one remembers that you closed the cookie note. There are no trackers and no advertising.</p>
      <h2>Protection against abuse</h2><p>We count recent requests using a scrambled form of your internet address, deleted within two days.</p>
      <h2>See or delete your data</h2><p><Link href="/help#message">Write to us</Link>. Ledger lines stay, because the record would break without them, and they hold no names of people.</p>
      <p className="muted small">Last updated {day(UPDATED)}</p>
    </div></div>
  );
}
