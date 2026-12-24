import { costScenarios } from '../domain/cost';
import { PRODUCT_NAME } from '../domain/config';
import { formatMYR, formatPct } from '../domain/format';

const WEIGHTS: [string, string, string][] = [
  ['Data science and modelling', '30%', 'Long-stay model, grouped validation, calibration, baselines'],
  ['Impact and viability', '30%', 'Named payer, money path, safeguards, sponsor fit'],
  ['User experience', '20%', 'Donor task completion, receipt, edge cases in plain words'],
  ['Operating cost and margin', '10%', 'Cost per 1,000 users against funds raised'],
  ['Writeup and demo', '10%', 'Honest claims, limitations stated, working product shown'],
];

/** Proof as a plain document. No panels, no dashboard dressing. */
export default function ProofSection() {
  const scenarios = costScenarios();
  return (
    <section className="section" aria-labelledby="proof-heading">
      <div className="doc">
        <p className="label">Proof</p>
        <h2 id="proof-heading">What can be shown today</h2>
        <p className="lede">
          {PRODUCT_NAME} has no measured results yet. This page keeps
          labelled assumptions apart from planned work, and says which is
          which.
        </p>

        <div className="doc-section">
          <h3>How this entry is judged</h3>
          <p className="muted">
            Weights published for the AI Fur Good main track, as recorded in
            the entry brief on 24 December 2026.
          </p>
          <div className="table-wrap">
            <table>
              <caption>Judging weights for AI Fur Good</caption>
              <thead>
                <tr>
                  <th scope="col">Criterion</th>
                  <th scope="col" className="amount">Weight</th>
                  <th scope="col">Evidence offered</th>
                </tr>
              </thead>
              <tbody>
                {WEIGHTS.map(([name, weight, evidence]) => (
                  <tr key={name}>
                    <td data-label="Criterion">{name}</td>
                    <td data-label="Weight" className="amount">{weight}</td>
                    <td data-label="Evidence offered">{evidence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="doc-section">
          <h3>The model, stated plainly</h3>
          <p>
            The estimator in this demo is a small demo model running in your
            browser. It ranks animals by long-stay risk from listing details
            only. Species, age, gender, fee, health, vaccination, deworming,
            sterilisation, photo count and description length are the inputs.
            Rescuer identity and location are excluded, so the score cannot
            lean on who listed the animal.
          </p>
          <p>
            No accuracy figure is claimed, and the site shows bands rather
            than precise percentages for that reason. The public notebook is
            planned to carry grouped validation by rescuer, dummy and
            single-feature baselines, calibration, and error slices by
            species, age and health. A notebook-to-web parity check on
            identical fresh inputs is planned before any parity claim.
          </p>
          <p>
            A historical backtest can compare coverage against random,
            cheapest-fee-first and longest-wait allocation. That is
            descriptive coverage only. It does not prove waivers cause
            faster adoptions, and that claim is not made anywhere here.
          </p>
        </div>

        <div className="doc-section">
          <h3>Cost scenarios, with assumptions labelled</h3>
          <p className="muted">
            Planning scenarios, not measurements. There is no real traffic
            and no real payment yet. Inference runs in the browser, so server
            inference cost is RM 0 in every scenario. Waivers are issued
            against 95% of held funds, with 5% held as an operating reserve.
            These scenarios cover hosting only. Payment processing, payout,
            support and compliance costs are not in the table, so the
            comparison flatters the model and should be read that way.
          </p>
          <div className="table-wrap">
            <table>
              <caption>Monthly cost and funds per 1,000 users, by scenario</caption>
              <thead>
                <tr>
                  <th scope="col">Scenario</th>
                  <th scope="col" className="amount">Users</th>
                  <th scope="col" className="amount">Givers</th>
                  <th scope="col" className="amount">Average gift</th>
                  <th scope="col" className="amount">Hosting</th>
                  <th scope="col" className="amount">Cost / 1,000</th>
                  <th scope="col" className="amount">Funds / 1,000</th>
                </tr>
              </thead>
              <tbody>
                {scenarios.map((s) => (
                  <tr key={s.label}>
                    <td data-label="Scenario">{s.label}</td>
                    <td data-label="Users" className="amount">{s.users.toLocaleString('en-MY')}</td>
                    <td data-label="Givers" className="amount">{formatPct(s.conversion)} give</td>
                    <td data-label="Average gift" className="amount">{formatMYR(s.avgGiftMYR)}</td>
                    <td data-label="Hosting" className="amount">{formatMYR(s.hostingMYR)}</td>
                    <td data-label="Cost / 1,000" className="amount">{formatMYR(s.costPer1000MYR)}</td>
                    <td data-label="Funds / 1,000" className="amount">{formatMYR(s.fundsPer1000MYR)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul>
            {scenarios.map((s) => (
              <li key={s.label}><strong>{s.label}.</strong> {s.assumptions}</li>
            ))}
          </ul>
        </div>

        <div className="doc-section">
          <h3>Limitations</h3>
          <ul>
            <li>Donor and company willingness to pre-fund waivers is unproven.</li>
            <li>
              Redemption rates, conversion and average gifts are assumptions
              until tester or pilot evidence exists.
            </li>
            <li>
              Production payment provider, payout rails, refund handling and
              tax treatment in Malaysia are not settled. Real payments are
              planned, never presented as live.
            </li>
            <li>
              Adoption and payout verification with shelters and rescuers is
              a planned workflow. The demo simulates it and labels it. No
              rescuer here is described as verified.
            </li>
            <li>
              The waiver cap, expiry window and gift amounts are design
              parameters to be sensitivity-tested in the notebook, not
              claimed optima.
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
