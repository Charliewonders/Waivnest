import Image from 'next/image';
import Link from 'next/link';
import { blurred } from '@/components/blur';
import { Icon } from '@/components/Icon';
import { LedgerTable } from '@/components/Ledger';
import { MoneyPath } from '@/components/MoneyPath';
import { PetGrid } from '@/components/Pet';
import { Reach } from '@/components/Reach';
import { Tag3D } from '@/components/Tag3D';
import { env, stretchAllowed } from '@/lib/env';
import { rm } from '@/lib/money';
import { donorPath, listPets, needsDonor } from '@/lib/pets';
import { basis, model } from '@/lib/model';
import { RULES } from '@/lib/rules';
import { freshen } from '@/lib/service';
import { ledgerLines } from '@/lib/stats';

export default async function Home() {
  await freshen().catch(console.error);
  const [pets, lines] = await Promise.all([listPets({ limit: 12 }), ledgerLines(5)]);
  const star = pets.find((p) => p.slug === 'oyen' && p.status !== 'adopted');
  const needy = pets.find((p) => needsDonor(p) && p.status === 'listed');
  const next = star && needsDonor(star) ? star : needy;
  const row = pets.filter((p) => p.id !== star?.id && p.status !== 'adopted').slice(0, 4);
  // The slider uses the pets the fund was tested on, not the example pets.
  const typical = Math.round(model.metrics.fund_typical_fee! / 10) * 1000;
  const chance = model.metrics.fund_typical_chance!;
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div className="hero-text">
            <h1>Pay a shelter pet’s adoption fee.</h1>
            <p className="lead">Your money is spent only when the pet goes home. No home in 30 days? It covers another pet.</p>
            <div className="actions">
              <Link className="button" href={next ? donorPath(next) : '/give'}>{next ? `${next.direct ? 'Promise' : 'Cover'} ${next.fee_sen > RULES.maxCoverSen ? `${rm(RULES.maxCoverSen)} of ${next.name}’s fee` : `${next.name}’s fee, ${rm(next.fee_sen)}`}` : 'Give to the fund'}</Link>
              <Link className="link" href="/pets">See all pets <Icon name="arrow" size={20} /></Link>
            </div>
          </div>
          <div className="hero-photo">
            <Image src="/pets/hero-cat.webp" alt={star ? `${star.name}, a ginger cat, looking down to one side` : 'A ginger cat looking down to one side'} fill priority {...blurred('/pets/hero-cat.webp')} sizes="(min-width: 900px) 48vw, 100vw" />
            <Tag3D fee={star ? rm(star.fee_sen) : rm(28_000)} name={star?.name ?? 'Your pet'} covered={!!star && !!(star.cover_sen || star.promise_until)} />
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="waiting">
        <div className="wrap stack-l">
          <div className="split"><h2 id="waiting">Likely to wait longest</h2><Link className="link" href="/pets">See all pets <Icon name="arrow" size={20} /></Link></div>
          {row.length ? <PetGrid pets={row} /> : <p className="empty">No pets are listed yet. <Link href="/rescuers">List the first one</Link>.</p>}
        </div>
      </section>

      <section className="section field" aria-labelledby="path">
        <div className="wrap"><h2 id="path">Where a gift goes</h2><MoneyPath />
          <div className="stack narrow" style={{ marginTop: 56 }}>
            <h3>Or pay the rescuer yourself</h3>
            <p>Some rescuers have their own payment page. For their pets you make a promise and pay nothing today. When the pet has gone home, you pay the fee straight to the rescuer.</p>
            <Link className="link" href="/how-it-works#ways">Compare the two ways <Icon name="arrow" size={20} /></Link>
          </div></div>
      </section>

      {stretchAllowed && (
        <section className="section" aria-labelledby="reach">
          <div className="wrap two start">
            <div className="stack">
              <h2 id="reach">Why the fund covers more than it holds</h2>
              <p className="lead">Some covered pets are not adopted in time, so their fees are never called on. The fund uses that to cover more pets, and stops where the money would be enough 99 times in 100.</p>
              <Link className="link" href="/how-it-works#fund">See how it is worked out <Icon name="arrow" size={20} /></Link>
            </div>
            <Reach typicalSen={typical} chance={chance} basis={basis} />
          </div>
        </section>
      )}

      <section className="section" aria-labelledby="trial">
        <div className="wrap two start">
          <h2 id="trial">Does paying the fee help?</h2>
          <div className="stack">
            <p className="lead">Past listings do not prove that it brings a home sooner. So rescuers can enter two similar pets in a public trial, and a random number that nobody controls picks which one gets a promised fee.</p>
            <Link className="link" href="/trial">See the trial and try a draw <Icon name="arrow" size={20} /></Link>
          </div>
        </div>
      </section>

      <section className="section field" aria-labelledby="ledger">
        <div className="wrap stack-l">
          <div className="split"><h2 id="ledger">Latest in the ledger</h2><Link className="link" href="/ledger">Open the ledger <Icon name="arrow" size={20} /></Link></div>
          {lines.length ? <LedgerTable lines={lines} /> : <p className="empty">Nothing yet. The first gift will be the first line. <Link href="/give">Give</Link></p>}
        </div>
      </section>

      <section className="section" aria-labelledby="rescuer">
        <div className="wrap two">
          <div className="pet" style={{ order: 1 }}><div className="photo" style={{ aspectRatio: '3 / 2' }}><Image src="/pets/animal-06.webp" alt="A cream dog lying down with its paws crossed" fill {...blurred('/pets/animal-06.webp')} sizes="(min-width: 900px) 580px, 100vw" style={{ objectPosition: '50% 45%' }} /></div></div>
          <div className="stack">
            <h2 id="rescuer">Caring for a pet that needs a home?</h2>
            <p className="lead">List it here. If a donor promises its fee or the fund covers it, you are paid when it goes home.</p>
            <div className="actions"><Link className="button plain" href="/join">List a pet</Link><Link className="link" href="/estimate">Estimate its wait first <Icon name="arrow" size={20} /></Link></div>
          </div>
        </div>
      </section>
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Waivnest', url: env.siteUrl, potentialAction: { '@type': 'SearchAction', target: `${env.siteUrl}/search?q={q}`, 'query-input': 'required name=q' } }) }} />
    </>
  );
}
