import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PromiseForm } from '@/components/forms';
import { PetPhoto } from '@/components/Pet';
import { rm } from '@/lib/money';
import { promised } from '@/lib/promises';
import { donorPath, needsDonor, petBySlug } from '@/lib/pets';
import { RULES } from '@/lib/rules';

export const metadata: Metadata = { title: 'Promise a fee', description: 'Promise a pet’s adoption fee. Pay the rescuer directly, once the pet has gone home.', robots: { index: false } };

export default async function PromiseFee({ searchParams }: PageProps<'/promise'>) {
  const { pet: slug } = await searchParams;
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
