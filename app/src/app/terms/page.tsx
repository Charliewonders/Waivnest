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
      <p className="lead">{env.live ? `The fund is held by ${env.fundHolder}. Waivnest is the software that runs it.` : 'The fund and the example pets use test money. A promise for any other pet is real money, and the donor pays it straight to the rescuer.'}</p>
      <h2>Giving</h2><ul>
        <li>A gift is used only for adoption fees. It is spent when a covered pet is adopted.</li>
        <li>Choosing a pet puts it first in line. It does not guarantee that this pet is adopted or that your gift pays for it.</li>
        <li>Money that has not paid a fee can be returned if you write to us within 14 days.</li></ul>
      <h2>Promising</h2><ul>
        <li>A promise is between you and the rescuer. It starts when you answer the message sent to your contact. If the pet goes home and is still there after {RULES.payoutHoldDays} days, you pay the rescuer what you promised within {RULES.promiseDueDays} days. If it does not, you owe nothing.</li>
        <li>You can take a promise back until the adoption is confirmed.</li>
        <li>Waivnest shows you the rescuer’s payment page and records what each side says. It does not collect, hold or pass on the money, and it cannot return it. Refunds are between you and the rescuer.</li>
        <li>If you and the rescuer disagree about a payment, we look at your receipt and their account and decide what the record says.</li></ul>
      <h2>Listing</h2><ul>
        <li>List only pets in your care, with true facts and your own photos.</li>
        <li>Set a fair fee that reflects vaccination, neutering and care. A gift or a promise pays up to {rm(RULES.maxCoverSen)} of it.</li>
        <li>Confirm an adoption only after the pet has gone home. A false confirmation ends your account and cancels the payment. We may call the adopter first.</li>
        <li>A payment page must belong to you or your shelter, and be allowed to receive the money. Before we approve it, we make sure who you are. Say within {RULES.moneyDays} days whether a fee arrived. If you are wrong about that {RULES.maxWrong} times, the page is taken down.</li></ul>
      <h2>Adopting</h2><ul>
        <li>The rescuer decides who can adopt. A covered fee does not change that.</li>
        <li>If it does not work out within {RULES.payoutHoldDays} days, tell the rescuer so the pet can be listed again.</li></ul>
      <h2>Estimates</h2><p>The chances shown for a pet are estimates from past listings, not promises.</p>
      <p className="muted small">Last updated {day(UPDATED)}</p>
    </div></div>
  );
}
