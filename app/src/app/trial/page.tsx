import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckDraws, TryDraw } from '@/components/Draw';
import { Icon } from '@/components/Icon';
import { MoneyPath } from '@/components/MoneyPath';
import { Out } from '@/components/Out';
import { day } from '@/lib/dates';
import { beaconUrl } from '@/lib/draw';
import { model } from '@/lib/model';
import { rm } from '@/lib/money';
import { percent } from '@/lib/percent';
import { RULES } from '@/lib/rules';
import { freshen } from '@/lib/service';
import { runDraws, trialState, type Pair } from '@/lib/trial';
import { pairsFor, points, smallestGap, verdict } from '@/lib/trial-sum';

export const metadata: Metadata = { title: 'The trial', description: 'Does a promised fee help a pet go home sooner? A public trial with a draw that anybody can check.', alternates: { canonical: '/trial' } };

const home = (p: Pair, which: 1 | 2) => (p.status !== 'done' ? 'Waiting' : (which === 1 ? p.first_home : p.second_home) ? 'Home' : 'Not home');

export default async function Trial() {
  await runDraws().catch(console.error);
  await freshen().catch(console.error);
  const t = await trialState();
  const n = RULES.trialPairs, wait = RULES.payoutHoldDays;
  const share = (x: number) => (t.pairs ? `${x} of ${t.pairs}${t.decided ? `, ${percent(x / t.pairs)}` : ''}` : 'None yet');
  return (
    <>
      <div className="page wrap two start">
        <div className="stack">
          <h1>Does paying the fee help?</h1>
          <p className="lead">Nobody knows yet whether a promised fee brings a pet home sooner. So we test it in public. One donor promises one fee for two similar pets, and a random number that nobody controls picks which pet gets it.</p>
        </div>
        <section aria-labelledby="so-far" className="stack">
          <h2 id="so-far" className="name">Result so far</h2>
          <dl className="rows">
            <div className="row"><dt>Pairs finished</dt><dd className="end">{t.pairs} of {n}</dd></div>
            <div className="row"><dt>Pairs in their {RULES.coverDays} days</dt><dd className="end">{t.running}</dd></div>
            <div className="row"><dt>Home in time, with a promised fee</dt><dd className="end">{share(t.covered)}</dd></div>
            <div className="row"><dt>Home in time, without one</dt><dd className="end">{share(t.other)}</dd></div>
            {t.decided && <div className="row"><dt>Gap, and the range the true gap is likely in</dt><dd className="end">{points(t.gap)}<br />{points(t.low)} to {points(t.high)}</dd></div>}
            {t.word.covered + t.word.other > 0 && <div className="row"><dt>Homes known only from the rescuer’s word</dt><dd className="end">{t.word.covered} with a fee, {t.word.other} without</dd></div>}
            {t.silent.covered + t.silent.other > 0 && <div className="row"><dt>Not heard about, counted as not home</dt><dd className="end">{t.silent.covered} with a fee, {t.silent.other} without</dd></div>}
            {t.decided && t.known.pairs < t.pairs && <div className="row"><dt>Gap in the {t.known.pairs} pairs where we heard about both</dt><dd className="end">{points(t.known.gap)}<br />{points(t.known.low)} to {points(t.known.high)}</dd></div>}
          </dl>
          <p className="message">{t.drawn.length || t.waiting.length ? verdict(t) : 'No rescuer has entered a pair yet. The pets on Waivnest today are examples, and examples never count here.'}</p>
        </section>
      </div>

      {t.waiting.length > 0 && (
        <section className="section" style={{ paddingTop: 0 }} aria-labelledby="waiting"><div className="wrap two start">
          <div className="stack"><h2 id="waiting">Pairs that need a donor</h2><p>You pay nothing today. If the pet that is picked goes home within {RULES.coverDays} days, you pay its rescuer {wait} days later.</p></div>
          <div className="rows">{t.waiting.map((p) => <Link className="row" key={p.id} href={`/promise?pair=${p.code}`}><span><span className="strong">{p.first} and {p.second}</span><br /><span className="muted small">{p.rescuer}</span></span><span className="end">Up to {rm(Math.min(RULES.maxCoverSen, Math.max(p.first_fee, p.second_fee)))}</span></Link>)}</div>
        </div></section>)}

      <section className="section field" aria-labelledby="try"><div className="wrap">
        <TryDraw fee={rm(28_000)} pets={[
          { name: 'Raja', src: '/pets/animal-09.webp', alt: 'Raja, an orange and white cat, sitting by a window and looking up', focus: '50% 42%' },
          { name: 'Puteri', src: '/pets/animal-08.webp', alt: 'Puteri, a fluffy black cat, looking at the camera', focus: '50% 35%' },
        ]} />
      </div></section>

      <section className="section" aria-labelledby="how"><div className="wrap">
        <h2 id="how">How a pair goes through the trial</h2>
        <MoneyPath steps={[
          { icon: 'paw', title: 'Two similar pets', text: `A rescuer enters two dogs or two cats whose estimated chances are within ${RULES.trialGap * 100} points of each other.` },
          { icon: 'tag', title: 'One promise', text: 'A donor promises one fee for the two, without choosing between them.' },
          { icon: 'ledger', title: 'A number picks', text: 'The ledger first says which public random number will decide. The number itself comes out seconds later.' },
          { icon: 'home', title: 'We compare', text: `After ${RULES.coverDays} days we see which of the two went home. Both are asked about in the same way.` },
        ]} />
      </div></section>

      <section className="section field" aria-labelledby="plan"><div className="wrap two start">
        <div className="stack"><h2 id="plan">The plan, fixed before the first draw</h2><p>Written down first, so that nobody can choose the rules after seeing the result.</p></div>
        <dl className="rows">
          <div className="row one"><dt className="strong">What counts as home</dt><dd>Adopted here within {RULES.coverDays} days of the draw, checked by a person, and still there {wait} days after that. Or the rescuer tells us that it found a home another way. The same for both pets. A pet we hear nothing about counts as not home.</dd></div>
          <div className="row one"><dt className="strong">Which pairs count</dt><dd>The first {n} that are drawn, whatever happens to them. If a donor or a rescuer changes their mind, the pair still counts.</dd></div>
          <div className="row one"><dt className="strong">When we answer</dt><dd>Once, when all {n} have finished. Anything before that can be luck.</dd></div>
          <div className="row one"><dt className="strong">What {n} pairs can show</dt><dd>Only a large effect. A true gap of about {Math.round(smallestGap(n) * 100)} points shows up four times out of five. Past listings suggest {(model.metrics.fee_high! * 100).toFixed(0)} points at most, and a gap that small would need about {(Math.round(pairsFor(model.metrics.fee_high!) / 100) * 100).toLocaleString('en-MY')} pairs. So this trial can find a large effect or rule one out. It cannot settle a small one.</dd></div>
          <div className="row one"><dt className="strong">The pet that is not picked</dt><dd>It stays on the list and can be adopted as before. Nobody can promise its fee for {RULES.coverDays} days. After that, anybody can.</dd></div>
        </dl>
      </div></section>

      <section className="section" aria-labelledby="draws"><div className="wrap stack-l">
        <div className="two start">
          <h2 id="draws">Every draw</h2>
          <div className="prose"><p>The random numbers come from <Out href="https://docs.drand.love/about/">drand</Out>, a free public service run by independent organisations together. A new number comes out every three seconds, and none of them can know it in advance or change it.</p></div>
        </div>
        {t.drawn.length ? <>
          <table className="ledger-table">
            <thead><tr><th scope="col">Pair and number</th><th scope="col">Picked</th><th scope="col">Other pet</th><th scope="col" className="num opt">Drawn</th></tr></thead>
            <tbody>{[...t.drawn].reverse().map((p) => {
              const a = p.picked === 1 ? 1 : 2, b = a === 1 ? 2 : 1;
              return <tr key={p.id}><td><span className="strong">{p.code}</span><br /><span className="small"><Out href={beaconUrl(p.round!)}>{p.round!.toLocaleString('en-MY')}</Out></span></td><td>{a === 1 ? p.first : p.second}<br /><span className="small muted">{home(p, a)}</span></td><td>{b === 1 ? p.first : p.second}<br /><span className="small muted">{home(p, b)}</span></td><td className="num opt">{day(p.drawn_at!)}</td></tr>;
            })}</tbody>
          </table>
          <div className="actions"><CheckDraws /><a className="link" href="/api/trial?format=csv" download>Download every pair <Icon name="download" size={20} /></a></div>
        </> : <p className="empty">No draw yet. Each one will be listed here with its number, and a button that repeats it in your browser.</p>}
      </div></section>

      <section className="section field" aria-labelledby="limits"><div className="wrap two start">
        <h2 id="limits">What this cannot show</h2>
        <div className="prose">
          <p>The rescuers and adopters know which pet was picked. An adopter may take the picked pet instead of its partner, which would make the gap look larger than the number of extra adoptions.</p>
          <p>A rescuer is paid only for the picked pet, and only if its adoption is confirmed here. News of the other pet may reach us less often, which would make the fee look more helpful than it is. So we ask about both in one message, show how many we did not hear about in each group, and give the result without them too.</p>
          <p>A few rescuers are not all rescuers. The answer holds for the kind of pets that were entered.</p>
          <p>The time on a ledger line is ours. A donor sees which number will decide before it comes out, and can check that we kept to it.</p>
        </div>
      </div></section>

      <section className="section" aria-labelledby="enter"><div className="wrap two start">
        <h2 id="enter">Enter two of your pets</h2>
        <div className="stack">
          <p className="lead">Any rescuer whose payment page we have checked can enter. You keep choosing the homes, and you can take a pair out until a donor has promised.</p>
          <div className="actions"><Link className="button" href="/desk#trial">Choose two pets</Link><Link className="link" href="/rescuers">How joining works <Icon name="arrow" size={20} /></Link></div>
        </div>
      </div></section>
    </>
  );
}
