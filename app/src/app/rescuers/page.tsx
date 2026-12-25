import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { MoneyPath } from '@/components/MoneyPath';
import { env } from '@/lib/env';
import { rm } from '@/lib/money';
import { RULES } from '@/lib/rules';

export const metadata: Metadata = { title: 'For rescuers', description: 'List a pet. When it is adopted under a cover, the fund pays you the adoption fee.', alternates: { canonical: '/rescuers' } };

export default function Rescuers() {
  return (
    <>
      <div className="page wrap two">
        <div className="stack-l">
          <div className="stack"><h1>List a pet and be paid its adoption fee</h1><p className="lead">You keep your fee, the adopter pays less or nothing, and pets that would wait longest come first.</p></div>
          <div className="actions"><Link className="button" href="/join">Create an account</Link><Link className="link" href="/sign-in">Sign in <Icon name="arrow" size={20} /></Link></div>
        </div>
        <div className="pet"><div className="photo" style={{ aspectRatio: '1' }}><Image src="/pets/animal-04.webp" alt="A light brown dog standing in the sun" fill priority sizes="(min-width: 900px) 560px, 100vw" style={{ objectPosition: '60% 20%' }} /></div></div>
      </div>
      <section className="section field"><div className="wrap">
        <h2>What you do</h2>
        <MoneyPath steps={[
          { icon: 'camera', title: 'List the pet', text: 'A photo, a few facts and a story. You see its estimated wait at once.' },
          { icon: 'chat', title: 'Read requests', text: 'Adopters write to you. You choose the home, as you always do.' },
          { icon: 'home', title: 'Confirm the adoption', text: 'You and the adopter each confirm once the pet has gone home.' },
          { icon: 'ledger', title: 'Get paid', text: env.live ? `The fund sends the fee after ${RULES.payoutHoldDays} days.` : `On this test site the payout is recorded at once. With real payments it is sent after ${RULES.payoutHoldDays} days.` },
        ]} />
      </div></section>
      <section className="section"><div className="wrap two start">
        <h2>The rules, in short</h2>
        <dl className="rows">
          <div className="row"><dt>Most the fund pays for one pet</dt><dd className="end">{rm(RULES.maxCoverSen)}</dd></div>
          <div className="row"><dt>Open covers for one rescuer</dt><dd className="end">{RULES.maxOpenPerRescuer}</dd></div>
          <div className="row"><dt>How long a cover lasts</dt><dd className="end">{RULES.coverDays} days</dd></div>
          <div className="row"><dt>Extra time once a home is chosen</dt><dd className="end">{RULES.extensionDays} days</dd></div>
          <div className="row"><dt>Cost to you</dt><dd className="end">None</dd></div>
        </dl>
      </div></section>
    </>
  );
}
