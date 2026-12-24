import {
  EXPIRY_DAYS, FEE_CAP_MYR, MIN_GIFT_MYR, PRODUCT_NAME,
} from '../domain/config';
import { formatMYR } from '../domain/format';

const CLAIMS: [string, string][] = [
  [
    `The name and logo of ${PRODUCT_NAME}`,
    'Charles chose this name and supplied the official logo on 24 December 2026. The domain waivnest.com returned not found (RDAP 404) on two registry checks, and exact name searches found no existing brand, product or app using it. Trademark registers and social handles have not been verified and remain unknown. Nothing has been bought or registered, and no availability is claimed. The TM in the supplied logo is kept as supplied. It does not mean the trademark is verified or registered.',
  ],
  [
    'Sandbox payments only',
    'Every gift, waiver, payout and receipt in this demo is simulated. No real money moves, no card is charged, and no funds-raised figure is claimed. Real payments through a regulated provider are planned, not live.',
  ],
  [
    'Synthetic demo listings, honest photos',
    'Animal names, fees, rescuers and outcomes here are invented demo data, labelled synthetic wherever they appear. Each photograph matches the species and description of the listing it illustrates, and alt text describes the photograph. The animal pictured is not a real listed animal.',
  ],
  [
    'Never scraped',
    'No live PetFinder.my listing data or photos were scraped, crawled, queried or copied. Competition data is used only within its licence and raw data is not redistributed.',
  ],
  [
    'Demo model, no accuracy claim yet',
    'The long-stay estimator in the browser is a demo model. The site shows long-stay bands, not precise percentages, because no validation exists yet. Grouped validation, calibration and a notebook-to-web parity check are planned in the public notebook before any accuracy or parity claim is made.',
  ],
  [
    'No causal claim',
    'The model predicts which animals are likely to wait longest. Nothing here proves a fee waiver causes a faster adoption, and that is never claimed. The honest claim is narrower. Cover removes the fee barrier for animals predicted to wait longest.',
  ],
  [
    'Pooled shares are never oversold',
    `Gifts from ${formatMYR(MIN_GIFT_MYR)} that cannot issue a waiver alone join the donor pool, or are held toward one named animal when the donor chose that animal. The pool issues a waiver when it reaches a full fee. A pooled donor is told their share, never that they covered a whole animal unless they did.`,
  ],
  [
    'Partial cover is labelled partial',
    `Waivers cover the listed fee up to a ${formatMYR(FEE_CAP_MYR)} cap. Above the cap, cover is partial, the adopter remainder is stated exactly, and the words "fee covered" are never used unqualified.`,
  ],
  [
    'Expiry and rollover, as simulated',
    `Cover runs ${EXPIRY_DAYS} days from issue. Unredeemed money rolls to the next animal for at most 3 cycles or 90 days, and every expiry is written in the ledger. A 14 day completion grace and a donor checkout choice at the end of a tranche are planned terms. They are not simulated in this sandbox.`,
  ],
  [
    'Reserve and payout hold',
    'Waivers are issued against 95% of held funds. The other 5% is held as an operating reserve for payment reversals. A payout is held 14 days after adoption completion and shown as held in the ledger until the hold ends. Only then is it shown as released.',
  ],
  [
    'Currency honesty',
    'Malaysian ringgit (MYR) is the primary currency everywhere. US dollar figures are approximations only, at RM 4.17 to US$1 on 24 December 2026, and are never the charge currency in this demo.',
  ],
  [
    'Sponsor representation, without endorsement',
    'Built for PetFinder.my, shelters and rescuers as a hackathon entry. This independent demo does not imply endorsement, partnership or a live integration with PetFinder.my. Any add-on is demonstrated on our own test page with synthetic listings.',
  ],
  [
    'Safeguards, designed and partly simulated',
    'One active waiver per animal, per-rescuer caps, a fee cap frozen at issue, and a ledger that includes expiries are simulated here. Payout identity checks and adoption verification are planned production workflows. They must be implemented and abuse-tested before any stronger claim, and no rescuer in this demo is described as verified.',
  ],
  [
    'The ledger can be reset, and says so',
    'Entries are only appended while the demo runs, including expiries and held payouts. Resetting the demo restarts the sandbox from its seeded history, which is labelled as seed data in the notes. A live version would not delete entries.',
  ],
  [
    'Unknowns stay unknown',
    'Donor demand, redemption rates, production payment fees and payout rails, verification workflow with rescuers, trademark status of the name, and legal treatment of real-money giving in Malaysia are not yet established. They are stated as unknowns, not filled with invented figures.',
  ],
];

/** Claims as a numbered register a donor can scan, not a wall of cards. */
export default function ClaimsSection() {
  return (
    <section className="section" aria-labelledby="claims-heading">
      <div className="doc-wide">
        <p className="label">Claims and limitations</p>
        <h2 id="claims-heading">What {PRODUCT_NAME} claims, entry by entry</h2>
        <p className="lede">
          Every statement in this product is meant to match this register.
          Planned work and unknowns are labelled as planned and unknown.
        </p>
        <ol className="register">
          {CLAIMS.map(([title, body], i) => (
            <li key={title}>
              <span className="reg-no">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
