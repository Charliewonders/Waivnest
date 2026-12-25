import type { Metadata } from 'next';
import { UPDATED } from '@/lib/content';
import { day } from '@/lib/dates';
import { env } from '@/lib/env';
import { rm } from '@/lib/money';
import { RULES } from '@/lib/rules';

export const metadata: Metadata = { title: 'Terms', alternates: { canonical: '/terms' } };
export default function Terms() {
  return (
    <div className="page wrap"><div className="prose">
      <h1>Terms</h1>
      <p className="lead">{env.live ? `The fund is held by ${env.fundHolder}. Waivnest is the software that runs it.` : 'This is a test site. No real money is taken or paid, and the pets are examples.'}</p>
      <h2>Giving</h2><ul>
        <li>A gift is used only for adoption fees. It is spent when a covered pet is adopted.</li>
        <li>Choosing a pet puts it first in line. It does not guarantee that this pet is adopted or that your gift pays for it.</li>
        <li>Money that has not paid a fee can be returned if you write to us within 14 days.</li></ul>
      <h2>Listing</h2><ul>
        <li>List only pets in your care, with true facts and your own photos.</li>
        <li>Set a fair fee that reflects vaccination, neutering and care. The fund pays up to {rm(RULES.maxCoverSen)} for one pet.</li>
        <li>Confirm an adoption only after the pet has gone home. A false confirmation ends your account and cancels the payout.</li></ul>
      <h2>Adopting</h2><ul>
        <li>The rescuer decides who can adopt. A covered fee does not change that.</li>
        <li>If it does not work out within {RULES.payoutHoldDays} days, tell the rescuer so the pet can be listed again.</li></ul>
      <h2>Estimates</h2><p>The chances shown for a pet are estimates from past listings, not promises.</p>
      <p className="muted small">Last updated {day(UPDATED)}</p>
    </div></div>
  );
}
