import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { blurred } from '@/components/blur';
import { Icon } from '@/components/Icon';
import { MoneyPath } from '@/components/MoneyPath';
import { env } from '@/lib/env';
import { rm } from '@/lib/money';
import { RULES } from '@/lib/rules';

export const metadata: Metadata = { title: 'For rescuers', description: 'List a pet. If a donor promises its fee or the fund covers it, you are paid after it goes home.', alternates: { canonical: '/rescuers' } };

export default function Rescuers() {
  return (
    <>
      <div className="page wrap two">
        <div className="stack-l">
          <div className="stack"><h1>List a pet and be paid its adoption fee</h1><p className="lead">If a donor promises the fee or the fund covers it, you are paid after the pet goes home, and the adopter pays less or nothing.</p></div>
          <div className="actions"><Link className="button" href="/join">Create an account</Link><Link className="link" href="/sign-in">Sign in <Icon name="arrow" size={20} /></Link></div>
        </div>
        <div className="pet"><div className="photo" style={{ aspectRatio: '1' }}><Image src="/pets/animal-04.webp" alt="A light brown dog standing in the sun" fill priority {...blurred('/pets/animal-04.webp')} sizes="(min-width: 900px) 560px, 100vw" style={{ objectPosition: '60% 20%' }} /></div></div>
      </div>
      <section className="section field"><div className="wrap">
        <h2>What you do</h2>
        <MoneyPath steps={[
          { icon: 'camera', title: 'List the pet', text: 'A photo, a few facts and a story. You see its estimated wait at once.' },
          { icon: 'chat', title: 'Read requests', text: 'Adopters write to you. You choose the home, as you always do.' },
          { icon: 'home', title: 'Confirm the adoption', text: 'You and the adopter each confirm once the pet has gone home.' },
          { icon: 'ledger', title: 'Get paid', text: `If a donor promised the fee, they pay you on your own page after a wait of ${RULES.payoutHoldDays} days.` },
        ]} />
      </div></section>
      <section className="section"><div className="wrap two start">
        <h2>How you are paid</h2>
        <div className="prose">
          <p>Add your own payment page after you join. We check the page and make sure who you are. Then donors promise your pets’ fees and pay you there, with real money, {RULES.payoutHoldDays} to {RULES.payoutHoldDays + RULES.promiseDueDays} days after each pet has gone home. You press <strong>Money received</strong>, and the public ledger shows it.</p>
          <p>You can also enter two similar pets in <Link href="/trial">the trial</Link>. A donor promises one fee for the two, and a draw picks which pet gets it.</p>
          <p>A promise starts when the donor opens the link in a message that you send them from your desk. A donor can still break it. You have their contact, and you decide with the adopter what happens then.</p>
          <p>{env.live ? `Without a payment page, the fund held by ${env.fundHolder} covers your pets and pays you ${RULES.payoutHoldDays} days after the adoption.` : 'Without a payment page, a listing can be tried with test money only. The fund pays real fees once an organisation holds it.'}</p>
        </div>
      </div></section>
      <section className="section field"><div className="wrap two start">
        <h2>The rules, in short</h2>
        <dl className="rows">
          <div className="row"><dt>Most a gift or a promise pays for one pet</dt><dd className="end">{rm(RULES.maxCoverSen)}</dd></div>
          <div className="row"><dt>Covers or promises one rescuer can have running</dt><dd className="end">{RULES.maxOpenPerRescuer}</dd></div>
          <div className="row"><dt>How long a cover lasts</dt><dd className="end">{RULES.coverDays} days</dd></div>
          <div className="row"><dt>Extra time once a home is chosen</dt><dd className="end">{RULES.extensionDays} days</dd></div>
          <div className="row"><dt>Our share</dt><dd className="end">None</dd></div>
        </dl>
      </div></section>
    </>
  );
}
