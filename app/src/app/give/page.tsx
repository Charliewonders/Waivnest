import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { GiveForm } from '@/components/forms';
import { PetPhoto } from '@/components/Pet';
import { env } from '@/lib/env';
import { rm } from '@/lib/money';
import { donorPath, needsDonor, petBySlug } from '@/lib/pets';
import { RULES } from '@/lib/rules';

export const metadata: Metadata = { title: 'Give', description: 'Cover a shelter pet’s adoption fee. The money is spent only when the pet goes home.', alternates: { canonical: '/give' } };

export default async function Give({ searchParams }: PageProps<'/give'>) {
  const s = await searchParams;
  const found = typeof s.pet === 'string' ? await petBySlug(s.pet) : null;
  if (found && found.direct && needsDonor(found)) redirect(donorPath(found));
  const need = found && found.fund && needsDonor(found) ? Math.min(found.fee_sen, RULES.maxCoverSen) - found.named_sen : 0;
  const pet = found && need > 0 ? found : null;
  return (
    <div className="page wrap two start">
      <div className="stack-l">
        <h1>{pet ? `Cover ${pet.name}’s adoption fee` : 'Give to the fund'}</h1>
        {found && !pet && <p className="message">{found.status === 'adopted' ? `${found.name} has gone home.` : found.fee_sen === 0 ? `${found.name} has no adoption fee.` : !found.fund && !found.promise_until ? `${found.name}’s fee is paid straight to the rescuer, not from the fund.` : `${found.name}’s fee is already covered.`} This gift helps the next pet.</p>}
        {s.cancelled && <p className="message">The payment was cancelled and nothing was taken.</p>}
        <GiveForm pet={pet ? { id: pet.id, name: pet.name, feeSen: Math.min(pet.fee_sen, RULES.maxCoverSen), givenSen: Math.min(pet.named_sen, pet.fee_sen, RULES.maxCoverSen) } : null} submit="Continue to payment" />
        <p className="small muted">
          {env.live ? `You pay ${env.fundHolder} through Stripe. Waivnest never sees your card.` : env.stripeKey ? 'Next is Stripe’s test page. No real money is taken.' : 'Next is a test payment. No card is asked for and no money is taken.'}
        </p>
      </div>
      <div className="stack-l">
        {pet && <div className="pet"><div className="photo" style={{ maxWidth: 420 }}><PetPhoto pet={pet} sizes="420px" priority /></div></div>}
        <dl className="facts">
          {pet && <><dt>Adoption fee</dt><dd>{rm(pet.fee_sen)}</dd>{pet.fee_sen > RULES.maxCoverSen && <><dt>The fund pays up to</dt><dd>{rm(RULES.maxCoverSen)}</dd></>}{pet.named_sen > 0 && <><dt>Given so far</dt><dd>{rm(pet.named_sen)}</dd></>}</>}
          <dt>Spent when</dt><dd>{pet ? `${pet.name} is adopted` : 'a covered pet is adopted'}</dd>
          <dt>Not in {RULES.coverDays} days?</dt><dd>It covers another pet</dd>
          <dt>Our share</dt><dd>None</dd>
        </dl>
        {pet && <p><Link href="/give">Give to the fund instead</Link></p>}
      </div>
    </div>
  );
}
