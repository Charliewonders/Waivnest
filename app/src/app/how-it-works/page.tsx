import type { Metadata } from 'next';
import Link from 'next/link';
import { Out } from '@/components/Out';
import { MoneyPath } from '@/components/MoneyPath';
import { FILM } from '@/lib/content';
import { day } from '@/lib/dates';
import { env } from '@/lib/env';
import { model, patterns } from '@/lib/model';
import { rm } from '@/lib/money';
import { directState } from '@/lib/promises';
import { percent } from '@/lib/percent';
import { RULES } from '@/lib/rules';

export const metadata: Metadata = { title: 'How it works', description: 'How covers, the fund and the adoption estimates work, with the test results.', alternates: { canonical: '/how-it-works' } };

export default async function How() {
  const { open: joined } = await directState();
  const m = model.metrics as Record<string, number>;
  const real = model.trainedOn === 'petfinder';
  const x = (v: number) => 40 + v * 400, y = (v: number) => 300 - v * 280;
  return (
    <>
      <div className="page wrap"><header className="split"><h1>How it works</h1><Out className="link" href={FILM}>Watch the 3-minute film</Out></header><MoneyPath level="h2" /></div>
      <section className="section" id="ways"><div className="wrap stack-l">
        <h2>Two ways to pay a fee</h2>
        <table className="ledger-table compare">
          <thead><tr><th scope="col"><span className="sr">Question</span></th><th scope="col">Gift to the fund</th><th scope="col">Promise for one pet</th></tr></thead>
          <tbody>
            <tr><th scope="row">You pay</th><td>Today</td><td>{RULES.payoutHoldDays} to {RULES.payoutHoldDays + RULES.promiseDueDays} days after the pet goes home</td></tr>
            <tr><th scope="row">Paid to</th><td>{env.live ? env.fundHolder : 'The organisation that holds the fund'}</td><td>The rescuer, on the rescuer’s own page</td></tr>
            <tr><th scope="row">Most for one pet</th><td>{rm(RULES.maxCoverSen)}</td><td>{rm(RULES.maxCoverSen)}</td></tr>
            <tr><th scope="row">If nobody adopts the pet</th><td>Your money covers another pet</td><td>You owe nothing</td></tr>
            <tr><th scope="row">What can go wrong</th><td>The fund has to be held by somebody you trust</td><td>The donor may not pay, or a rescuer and a friend may lie about an adoption</td></tr>
            <tr><th scope="row">Real money today</th><td>{env.live ? 'Yes' : 'No, test money until an organisation holds the fund'}</td><td>{joined ? 'Yes, for every pet that is not an example' : 'Ready, but no rescuer has joined yet'}</td></tr>
          </tbody>
        </table>
        <p className="muted">Pets of rescuers with a checked payment page take promises. All others are covered by the fund. Waivnest never holds a promised fee and takes no share of either.</p>
      </div></section>
      <section className="section" id="checks" style={{ paddingTop: 0 }}><div className="wrap two start">
        <h2>What we check before real money moves</h2>
        <dl className="rows">
          <div className="row one"><dt className="strong">Who the rescuer is</dt><dd>A person looks at a public record and calls or writes to the rescuer, then writes down what they found.</dd></div>
          <div className="row one"><dt className="strong">Who the donor is</dt><dd>A promise counts only after the donor has answered from the phone or email they gave.</dd></div>
          <div className="row one"><dt className="strong">Whether the adoption happened</dt><dd>Both sides confirm it. We hold a rescuer’s first paid adoption, and every one with a warning sign, until a person has looked at it.</dd></div>
          <div className="row one"><dt className="strong">Whether the pet stayed</dt><dd>The fee waits {RULES.payoutHoldDays} days. If the pet comes back, nobody pays.</dd></div>
          <div className="row one"><dt className="strong">Whether the money arrived</dt><dd>If the donor and the rescuer disagree, a person compares the receipt with the account. A rescuer who is wrong {RULES.maxWrong} times can take no more promises.</dd></div>
        </dl>
      </div></section>
      <section className="section field" id="fund"><div className="wrap two start">
        <h2>How much the fund can promise</h2>
        <div className="prose">
          <p>Every covered pet has an estimated chance of being adopted within {RULES.coverDays} days. Past listings do not show that covering a fee brings an adoption sooner. In case it does, the fund plans for a slightly higher chance than the one on the pet’s page. From those chances it works out every possible total it might have to pay, and how likely each one is.</p>
          <p>A new cover opens only if the money held would be enough 99 times in 100. Two margins make that stricter: each chance is raised by {Math.round((RULES.stress - 1) * 100)}%, and one month in five is treated as unusually busy.</p>
          <p>Whatever the sums say, the fund never promises more than {RULES.maxStretch} times what it holds. If a payout ever cannot be made on the day, it is first in line for the next gift and no new cover opens until it is paid.</p>
        </div>
      </div></section>
      <section className="section" id="estimates"><div className="wrap two start">
        <div className="stack">
          <h2>How good the estimates are</h2>
          {real ? (
            <p className="lead">Trained on {model.rows.toLocaleString('en-MY')} past PetFinder.my listings and tested on rescuers it had never seen.</p>
          ) : (
            <p className="message">These estimates come from a starter model trained on {model.rows.toLocaleString('en-MY')} practice listings that we generated. They show the system working and say nothing about real pets yet.</p>
          )}
          <dl className="rows">
            <div className="row"><dt>Told apart two pets, one adopted in 30 days and one not</dt><dd className="end">{percent(m.home30_auc!)} of the time</dd></div>
            <div className="row"><dt>Same question, still waiting after 100 days</dt><dd className="end">{percent(m.wait100_auc!)} of the time</dd></div>
            <div className="row"><dt>Average gap between the chance given and what happened</dt><dd className="end">{(m.home30_error! * 100).toFixed(1)} points</dd></div>
            <div className="row"><dt>Months in a test of {m.fund_months} when the fund ran short</dt><dd className="end">{Math.round(m.fund_months_short! * m.fund_months!)}</dd></div>
            <div className="row"><dt>The same, with twice the extra adoptions we allow for</dt><dd className="end">{Math.round(m.fund_months_short_doubled! * m.fund_months!)}</dd></div>
          </dl>
          <p className="small muted">A coin toss would be right 50% of the time. Model {model.version}, {day(model.trainedAt)}.</p>
          <Out className="link" href="https://github.com/Charliewonders/Waivnest/tree/main/notebook">Open the notebook</Out>
        </div>
        <figure className="panel">
          <svg className="curve" viewBox="0 0 460 340" role="img" aria-label="Chance given against the share that was adopted, in ten groups. The points sit close to the line of a perfect match.">
            <line x1={x(0)} y1={y(0)} x2={x(1)} y2={y(1)} stroke="var(--muted)" strokeDasharray="4 6" />
            <path d={`M${x(0)} ${y(1)}V${y(0)}H${x(1)}`} fill="none" stroke="var(--ink)" />
            {model.curve.map((c) => <circle key={c.predicted} cx={x(c.predicted)} cy={y(c.actual)} r={7} fill="var(--ink)"><title>{`Given ${percent(c.predicted)}, happened ${percent(c.actual)}`}</title></circle>)}
            {[0, 0.5, 1].map((t) => <g key={t}><text x={x(t)} y={322} textAnchor="middle">{percent(t)}</text>{t > 0 && <text x={34} y={y(t) + 4} textAnchor="end">{percent(t)}</text>}</g>)}
          </svg>
          <figcaption className="small muted">Across: the chance given. Up: the share really adopted. On the line is a perfect match.{!real && ' Practice listings.'}</figcaption>
        </figure>
      </div></section>
      <section className="section field"><div className="wrap two start">
        <h2>What it does not know</h2>
        <div className="prose">
          <p>The estimates use facts in the listing: kind, age, size, coat, health, vaccinations, fee, photos and the length of the story. They do not see the pet’s temper, the photo itself or who walks in tomorrow.</p>
          <p>{patterns}</p>
          {real && <p>We compared {m.fee_pets!.toLocaleString('en-MY')} past listings, like with like. Pets without a fee were adopted within 30 days {(m.fee_effect! * 100).toFixed(1)} points more often, but the true gap could be anywhere from {(-m.fee_low! * 100).toFixed(1)} points less to {(m.fee_high! * 100).toFixed(1)} points more. So we cannot say that covering a fee brings an adoption sooner. Only a trial that covers some pets and not others, picked at random, would show that. <Link href="/trial">We built one, in public</Link>.</p>}
          <p>What a cover does for certain is narrower. A rescuer gets back money already spent on the pet, and a donor’s money is spent only when a pet goes home.{real && <> In a test of {m.fund_months} months on past listings, paying every fee in advance took {rm(Math.round(m.fund_grant_cost!) * 100)} for each pet that went home. Paying only after the adoption took {rm(Math.round(m.fund_cover_cost!) * 100)}.</>}</p>
          <p><Link className="link" href="/estimate">Try it on a pet of your own</Link></p>
        </div>
      </div></section>
    </>
  );
}
