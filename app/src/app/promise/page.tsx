import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PromiseForm } from '@/components/forms';
import { PetPhoto } from '@/components/Pet';
import { rm } from '@/lib/money';
import { promised } from '@/lib/promises';
import { donorPath, needsDonor, petBySlug } from '@/lib/pets';
import { RULES } from '@/lib/rules';
import { pairByCode, type Pair } from '@/lib/trial';

export const metadata: Metadata = { title: 'Promise a fee', description: 'Promise a pet’s adoption fee. Pay the rescuer directly, once the pet has gone home.', robots: { index: false } };

export default async function PromiseFee({ searchParams }: PageProps<'/promise'>) {
  const { pet: slug, pair: code } = await searchParams;
  if (typeof code === 'string') {
    const pair = await pairByCode(code);
    if (!pair || pair.status !== 'open' || !pair.public) redirect('/trial');
    return <PromisePair pair={pair} />;
  }
  const pet = typeof slug === 'string' ? await petBySlug(slug) : null;
  if (!pet) redirect('/pets');
  if (!needsDonor(pet)) redirect(`/pets/${pet.slug}`);
  if (!pet.direct) redirect(donorPath(pet));
  const sum = rm(promised(pet.fee_sen));
  return (
    <div className="page wrap two start">
      <div className="stack-l">
        <div className="stack"><h1>Promise {pet.name}’s adoption fee</h1>
          <p className="lead">You pay nothing today. When {pet.name} goes home, you pay {sum} straight to {pet.rescuer}.</p></div>
        <PromiseForm petId={pet.id} submit={`Promise ${sum}`} />
        <p className="small muted">{pet.sample ? 'This is an example pet, so nothing is charged at any step.' : 'This is real money, paid on the rescuer’s own payment page. Waivnest never holds it, so it cannot return it. Your promise starts once you answer a message sent to your contact.'}</p>
      </div>
      <div className="stack-l">
        <div className="pet"><div className="photo" style={{ maxWidth: 420 }}><PetPhoto pet={pet} sizes="420px" priority /></div></div>
        <dl className="facts">
          <dt>You pay</dt><dd>{sum}, only if {pet.name} is adopted</dd>
          <dt>Paid to</dt><dd>{pet.rescuer}</dd>
          <dt>When</dt><dd>{pet.sample ? `Within ${RULES.promiseDueDays} days of the adoption` : `${RULES.payoutHoldDays} to ${RULES.payoutHoldDays + RULES.promiseDueDays} days after the adoption`}</dd>
          <dt>Not in {RULES.coverDays} days?</dt><dd>The promise ends</dd>
        </dl>
        <p><Link href={`/pets/${pet.slug}`}>Back to {pet.name}</Link></p>
      </div>
    </div>
  );
}

/** One promise for two pets of the public trial. A draw picks which of them it is for. */
async function PromisePair({ pair: p }: { pair: Pair }) {
  const pets = await Promise.all([petBySlug(p.first_slug), petBySlug(p.second_slug)]);
  const most = rm(promised(Math.max(p.first_fee, p.second_fee)));
  return (
    <div className="page wrap two start">
      <div className="stack-l">
        <div className="stack"><h1>Promise a fee for {p.first} or {p.second}</h1>
          <p className="lead">You pay nothing today. A public random number picks one of the two. When that pet goes home, you pay its fee straight to {p.rescuer}.</p></div>
        <PromiseForm pair={p.code} submit={`Promise up to ${most}`} />
        <p className="small muted">This is real money, paid on the rescuer’s own payment page. Waivnest never holds it, so it cannot return it. The draw starts once you answer a message sent to your contact.</p>
      </div>
      <div className="stack-l">
        <div className="draw">{pets.map((pet) => pet && <div className="photo" key={pet.id}><PetPhoto pet={pet} sizes="(min-width: 900px) 290px, 50vw" priority /></div>)}</div>
        <dl className="facts">
          <dt>You pay</dt><dd>{rm(promised(p.first_fee))} for {p.first} or {rm(promised(p.second_fee))} for {p.second}, only if the picked pet is adopted</dd>
          <dt>Paid to</dt><dd>{p.rescuer}</dd>
          <dt>When</dt><dd>{RULES.payoutHoldDays} to {RULES.payoutHoldDays + RULES.promiseDueDays} days after the adoption</dd>
          <dt>Not in {RULES.coverDays} days?</dt><dd>The promise ends</dd>
          <dt>The other pet</dt><dd>Stays on the list as before</dd>
        </dl>
        <p><Link href="/trial">Why a draw decides</Link></p>
      </div>
    </div>
  );
}
