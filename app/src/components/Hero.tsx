import type { ScoredListing } from '../domain/types';
import {
  EXPIRY_DAYS, FEE_CAP_MYR, GRACE_DAYS, PAYOUT_HOLD_DAYS, PRODUCT_NAME,
} from '../domain/config';
import { formatAge, formatMYR, formatUSDApprox, shortName } from '../domain/format';
import { bandLabel } from './ListingCard';

interface HeroProps {
  /** The animal at the top of the book, ranked by the demo model. */
  listing: ScoredListing;
  statusLabel?: string;
  onCoverFees: (id: string) => void;
  onBrowse: () => void;
}

/**
 * The home page opens as a ledger, not a hero. One waiting animal is
 * entered in the book beside its portrait, and the money rule follows
 * as dated lines in the order the money actually moves.
 */
export default function Hero({ listing, statusLabel, onCoverFees, onBrowse }: HeroProps) {
  const name = shortName(listing.name);
  const waiver = Math.min(listing.feeMYR, FEE_CAP_MYR);
  return (
    <>
      <section className="section opening" aria-labelledby="opening-heading">
        <div className="opening-grid">
          <div className="opening-entry">
            <p className="label">First entry in the book, ranked by the demo model</p>
            <h1 id="opening-heading">{name} has waited {listing.waitDaysDemo} demo days.</h1>
            <p className="lede">
              {PRODUCT_NAME} holds donor money against the adoption fees of
              animals predicted to wait longest. The rescuer is paid only
              when an adoption completes. Money behind an unused waiver
              moves to the next animal, and the expiry stays in the ledger.
            </p>
            <dl className="entry-lines">
              <div>
                <dt>Animal</dt>
                <dd>{name}, {listing.species.toLowerCase()}, {formatAge(listing.ageMonths)}</dd>
              </div>
              <div>
                <dt>Long-stay estimate</dt>
                <dd>{bandLabel('', listing.pLongStay)}</dd>
              </div>
              <div>
                <dt>Adoption fee</dt>
                <dd>{formatMYR(listing.feeMYR)} ({formatUSDApprox(listing.feeMYR)})</dd>
              </div>
              <div>
                <dt>Cover would hold</dt>
                <dd>{formatMYR(waiver)} for {EXPIRY_DAYS} days</dd>
              </div>
              <div>
                <dt>Paid to</dt>
                <dd>{listing.rescuerName}, only on completed adoption</dd>
              </div>
            </dl>
            <div className="opening-actions">
              {statusLabel ? (
                <p className="status-line">{statusLabel}</p>
              ) : (
                <button type="button" className="btn" onClick={() => onCoverFees(listing.id)}>
                  Cover {name}&rsquo;s fee
                </button>
              )}
              <button type="button" className="link-button" onClick={onBrowse}>
                Read the rest of the book
              </button>
            </div>
            <p className="synthetic-note">
              Synthetic demo listing. The ranking is a demo model estimate,
              not a measured probability.
            </p>
          </div>
          <figure className="opening-photo">
            <img src={listing.image} alt={listing.alt} width={900} height={1100}
              loading="eager" decoding="sync" />
            <figcaption>
              {name}&rsquo;s demo portrait. Photos illustrate synthetic
              listings. No real animal is listed here yet.
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="section" aria-labelledby="rule-heading">
        <p className="label">The money rule, in order</p>
        <h2 id="rule-heading">How a gift is held</h2>
        <ol className="rule-lines">
          <li>
            <span className="rule-when">Day 0</span>
            <p>
              A donor gift is held in the fund. Waivers are issued against
              95% of it for animals predicted to wait longest, and 5% is
              held as an operating reserve. Smaller gifts join the pool, or
              are held toward one named animal, until a full fee is reached.
            </p>
          </li>
          <li>
            <span className="rule-when">Adoption day</span>
            <p>
              If an adoption completes while cover runs, the fee is owed to
              the rescuer. It is released after a {PAYOUT_HOLD_DAYS} day hold,
              and the receipt names the animal, the amount and the day the
              hold ends.
            </p>
          </li>
          <li>
            <span className="rule-when">Day {EXPIRY_DAYS}</span>
            <p>
              A waiver nobody used expires. The money rolls to the next
              animal in the book, for at most 3 cycles or 90 days. The
              expiry is published in the ledger alongside every redemption.
            </p>
          </li>
        </ol>
        <p className="small muted">
          A {GRACE_DAYS} day completion grace and a donor checkout choice at the end
          of a tranche are planned terms. They are not simulated in this
          sandbox, and this page does not claim otherwise.
        </p>
      </section>
    </>
  );
}
