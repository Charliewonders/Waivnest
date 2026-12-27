import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ApplyForm } from '@/components/forms';
import { CopyButton } from '@/components/Form';
import { PetPhoto } from '@/components/Pet';
import { PhotoSet } from '@/components/PhotoSet';
import { ageOld, day, daysBetween } from '@/lib/dates';
import { env } from '@/lib/env';
import { rm } from '@/lib/money';
import { basis, percent } from '@/lib/model';
import { donorPath, needsDonor, petBySlug, photoUrls } from '@/lib/pets';
import { RULES } from '@/lib/rules';
import { freshen } from '@/lib/service';
import { pairOf } from '@/lib/trial';

const load = cache(async (slug: string) => {
  await freshen().catch(console.error);
  return petBySlug(slug);
});

export async function generateMetadata({ params }: PageProps<'/pets/[slug]'>): Promise<Metadata> {
  const pet = await load((await params).slug);
  if (!pet) return { title: 'Pet not found' };
  return {
    title: `${pet.name}, ${ageOld(pet.age_months)} ${pet.species}`, description: `${pet.name} is waiting for a home in ${pet.area}. ${pet.fee_sen ? `Adoption fee ${rm(pet.fee_sen)}.` : 'No adoption fee.'}`,
    alternates: { canonical: `/pets/${pet.slug}` }, robots: pet.review === 'approved' ? undefined : { index: false },
    openGraph: pet.photo_path ? { images: [pet.photo_path] } : undefined,
  };
}

const HEALTH = { healthy: 'Healthy', minor: 'Minor health issue', serious: 'Serious health issue' } as const;

export default async function PetPage({ params }: PageProps<'/pets/[slug]'>) {
  const pet = await load((await params).slug);
  if (!pet) notFound();
  const done = [pet.vaccinated && 'vaccinated', pet.dewormed && 'dewormed', pet.sterilised && 'neutered'].filter(Boolean).join(', ');
  const open = needsDonor(pet);
  const pair = pet.held ? await pairOf(pet.id) : null;
  const left = pet.cover_sen ? pet.fee_sen - pet.cover_sen : pet.fee_sen;
  return (
    <div className="page wrap">
      {pet.review === 'waiting' && <p className="message" style={{ marginBottom: 32 }}>This listing is being checked. Anyone with the link can open it, but it is not in the list of pets yet{env.live ? '' : ', and gifts for it use test money'}.</p>}
      <article className="pet-page">
        {pet.photo_path ? <div className="photo-set"><div className="photo"><PetPhoto pet={pet} sizes="(min-width: 900px) 560px, 100vw" priority /></div></div> : <PhotoSet urls={photoUrls(pet)} alt={pet.photo_alt} />}
        <div className="stack-l">
          <header className="stack">
            <h1>{pet.name}</h1>
            <p className="lead">{ageOld(pet.age_months)} {pet.sex} {pet.species} in {pet.area}</p>
          </header>

          {pet.status === 'adopted' ? (
            <p className="lead">{pet.name} went home on {day(pet.adopted_at!)}.</p>
          ) : (
            <div className="stack">
              {pet.cover_sen ? (
                <p className="lead">A cover is open until {day(pet.cover_until!)}. An adopter pays {left > 0 ? rm(left) : 'nothing'}, and the fund pays the rescuer {rm(pet.cover_sen)}.</p>
              ) : pet.promise_until ? (
                <p className="lead">A donor has promised to pay {pet.rescuer} {rm(pet.promise_sen!)} if {pet.name} is adopted by {day(pet.promise_until)}. An adopter pays {pet.fee_sen > pet.promise_sen! ? `the other ${rm(pet.fee_sen - pet.promise_sen!)}` : 'nothing'}.</p>
              ) : pair ? (
                <p className="lead">The adoption fee is {rm(pet.fee_sen)}. {pair.status === 'open' ? `${pet.name} is in our trial with ${pair.first_pet === pet.id ? pair.second : pair.first}. A donor can promise one fee for the two, and a draw picks which pet it is for.` : `${pet.name} is in our trial, so nobody can promise the fee ${pair.closes_at ? `before ${day(pair.closes_at)}` : 'while the draw is running'}.`} <Link href="/trial">About the trial</Link></p>
              ) : pet.fee_sen > 0 && pet.direct ? (
                <p className="lead">The adoption fee is {rm(pet.fee_sen)}. {pet.fee_sen > RULES.maxCoverSen ? `Promise ${rm(RULES.maxCoverSen)} of it` : 'Promise it'} now, and pay {pet.rescuer} directly once {pet.name} has gone home.</p>
              ) : pet.fee_sen > 0 && !pet.fund ? (
                <p className="lead">The adoption fee is {rm(pet.fee_sen)}. Donors can promise it once we have checked the rescuer’s payment page.</p>
              ) : pet.fee_sen > 0 ? (
                <p className="lead">The adoption fee is {rm(pet.fee_sen)}{pet.named_sen > 0 ? <>, and {rm(pet.named_sen)} is given so far</> : null}. {pet.named_sen > 0 ? 'Give the rest' : 'Give it'} and {pet.name} gets a cover straight away.</p>
              ) : <p className="lead">There is no adoption fee for {pet.name}.</p>}
              <div className="actions">
                {open && <Link className="button" href={donorPath(pet)}>{pet.direct ? 'Promise' : 'Cover'} {pet.name}’s fee</Link>}
                {pair?.status === 'open' && pair.public && <Link className="button" href={`/promise?pair=${pair.code}`}>Promise a fee for the two</Link>}
                {pet.status === 'listed' && <a className={`button${open || pair?.status === 'open' ? ' plain' : ''}`} href="#adopt">Ask to adopt {pet.name}</a>}
                <CopyButton text={`${env.siteUrl}/pets/${pet.slug}`} label="Copy link" />
              </div>
            </div>
          )}

          {pet.story && <p style={{ whiteSpace: 'pre-line' }}>{pet.story}</p>}

          <dl className="facts">
            <dt>Size</dt><dd>{pet.size[0]!.toUpperCase() + pet.size.slice(1)}, {pet.coat} coat</dd>
            <dt>Breed</dt><dd>{pet.mixed ? 'Mixed' : 'Pedigree'}</dd>
            <dt>Health</dt><dd>{HEALTH[pet.health]}{done && `, ${done}`}</dd>
            <dt>Cared for by</dt><dd>{pet.rescuer}</dd>
            {pet.status !== 'adopted' && <><dt>Listed</dt><dd>{daysBetween(pet.listed_at, new Date())} days ago</dd></>}
          </dl>

          {pet.status !== 'adopted' && (
            <section className="panel stack" aria-labelledby="chance">
              <h2 id="chance" className="name">{percent(pet.p30)} chance of a home within 30 days</h2>
              <div className="meter"><div className="bar" aria-hidden="true"><span style={{ width: percent(pet.p30) }} /></div></div>
              <p className="small muted">{basis} {percent(pet.p100)} chance of still waiting after 100 days. <Link href="/how-it-works#estimates">How good is it?</Link></p>
            </section>
          )}

          {pet.status === 'listed' && (
            <section id="adopt" className="stack-l">
              <h2>Ask to adopt {pet.name}</h2>
              <ApplyForm petId={pet.id} />
            </section>
          )}
          {pet.status === 'chosen' && <p className="message">A home has been chosen for {pet.name}. New requests are closed for now.</p>}
        </div>
      </article>
    </div>
  );
}
