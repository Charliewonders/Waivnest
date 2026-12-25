import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { LedgerTable } from '@/components/Ledger';
import { MoneyPath } from '@/components/MoneyPath';
import { PetGrid } from '@/components/Pet';
import { Reach } from '@/components/Reach';
import { Tag3D } from '@/components/Tag3D';
import { env, stretchAllowed } from '@/lib/env';
import { rm } from '@/lib/money';
import { listPets } from '@/lib/pets';
import { basis } from '@/lib/model';
import { RULES } from '@/lib/rules';
import { freshen } from '@/lib/service';
import { ledgerLines } from '@/lib/stats';

export default async function Home() {
  await freshen().catch(console.error);
  const [pets, lines] = await Promise.all([listPets({ limit: 12 }), ledgerLines(5)]);
  const star = pets.find((p) => p.slug === 'oyen' && p.status !== 'adopted');
  const needy = pets.find((p) => !p.cover_sen && p.status === 'listed' && p.fee_sen > 0);
  const next = star && !star.cover_sen ? star : needy;
  const row = pets.filter((p) => p.id !== star?.id && p.status !== 'adopted').slice(0, 4);
  const fees = pets.filter((p) => p.fee_sen > 0);
  const typical = fees.length ? Math.round(fees.reduce((s, p) => s + Math.min(p.fee_sen, RULES.maxCoverSen), 0) / fees.length / 1000) * 1000 : 28_000;
  const chance = fees.length ? fees.reduce((s, p) => s + p.p30_covered, 0) / fees.length : 0.4;
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div className="hero-text">
            <h1>Pay a shelter pet’s adoption fee.</h1>
            <p className="lead">Your money is spent only when the pet goes home. No home in 30 days? It covers another pet.</p>
            <div className="actions">
              <Link className="button" href={next ? `/give?pet=${next.slug}` : '/give'}>{next ? `Cover ${next.name}’s fee, ${rm(Math.min(next.fee_sen, RULES.maxCoverSen))}` : 'Give to the fund'}</Link>
              <Link className="link" href="/pets">See all pets <Icon name="arrow" size={20} /></Link>
            </div>
          </div>
          <div className="hero-photo">
            <Image src="/pets/animal-07.webp" alt={star ? star.photo_alt : 'A ginger cat against a rose wall'} fill priority sizes="(min-width: 900px) 48vw, 100vw" />
            <Tag3D fee={star ? rm(star.fee_sen) : rm(28_000)} name={star?.name ?? 'Your pet'} covered={!!star?.cover_sen} />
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
        <div className="wrap"><h2 id="path">Where a gift goes</h2><MoneyPath /></div>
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

      <section className="section field" aria-labelledby="ledger">
        <div className="wrap stack-l">
          <div className="split"><h2 id="ledger">Latest in the ledger</h2><Link className="link" href="/ledger">Open the ledger <Icon name="arrow" size={20} /></Link></div>
          {lines.length ? <LedgerTable lines={lines} /> : <p className="empty">Nothing yet. The first gift will be the first line. <Link href="/give">Give</Link></p>}
        </div>
      </section>

      <section className="section" aria-labelledby="rescuer">
        <div className="wrap two">
          <div className="pet" style={{ order: 1 }}><div className="photo" style={{ aspectRatio: '3 / 2' }}><Image src="/pets/animal-06.webp" alt="A cream dog lying down with its paws crossed" fill sizes="(min-width: 900px) 580px, 100vw" style={{ objectPosition: '50% 45%' }} /></div></div>
          <div className="stack">
            <h2 id="rescuer">Caring for a pet that needs a home?</h2>
            <p className="lead">List it here. When it is adopted under a cover, the fund pays you the fee.</p>
            <div className="actions"><Link className="button" href="/join">List a pet</Link><Link className="link" href="/estimate">Estimate its wait first <Icon name="arrow" size={20} /></Link></div>
          </div>
        </div>
      </section>
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Waivnest', url: env.siteUrl, potentialAction: { '@type': 'SearchAction', target: `${env.siteUrl}/search?q={q}`, 'query-input': 'required name=q' } }) }} />
    </>
  );
}
