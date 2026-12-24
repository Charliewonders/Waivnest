import type { ScoredListing } from '../domain/types';
import { FEE_CAP_MYR } from '../domain/config';
import { formatAge, formatMYR, formatUSDApprox, shortName } from '../domain/format';

interface ListingCardProps {
  listing: ScoredListing;
  /** Editorial size. The first animal in the book is large, rest are rows. */
  variant?: 'large' | 'row';
  statusLabel?: string;
  onCover?: (id: string) => void;
}

/**
 * Long-stay wording stays a band, never a precise percentage. The demo
 * model has no validation behind it, so a band is all it can honestly say.
 */
export function bandLabel(band: string, p: number): string {
  const b = band.toLowerCase();
  if (b.includes('highest')) return 'Highest long-stay band';
  if (b.includes('high')) return 'High long-stay band';
  if (b.includes('raised') || b.includes('med')) return 'Raised long-stay band';
  if (b.includes('lower') || b.includes('low')) return 'Lower long-stay band';
  if (p >= 0.75) return 'Highest long-stay band';
  if (p >= 0.55) return 'High long-stay band';
  if (p >= 0.35) return 'Raised long-stay band';
  return 'Lower long-stay band';
}

function CoverAction({ listing, statusLabel, onCover }: ListingCardProps) {
  const name = shortName(listing.name);
  if (statusLabel) return <p className="status-line">{statusLabel}</p>;
  if (listing.feeMYR <= 0) {
    return <p className="muted small">No fee to cover. Gifts pass to the next animal.</p>;
  }
  if (!onCover) return null;
  return (
    <button type="button" className="btn btn-small" onClick={() => onCover(listing.id)}>
      Cover {name}&rsquo;s fee
    </button>
  );
}

function PartialNote({ listing }: { listing: ScoredListing }) {
  if (listing.feeMYR <= FEE_CAP_MYR) return null;
  return (
    <p className="partial-note">
      Fee above the {formatMYR(FEE_CAP_MYR)} cap, so cover is partial:{' '}
      {formatMYR(FEE_CAP_MYR)} covered and {formatMYR(listing.feeMYR - FEE_CAP_MYR)}{' '}
      left for the adopter. It is never called fully covered.
    </p>
  );
}

export default function ListingCard(props: ListingCardProps) {
  const { listing, variant = 'row' } = props;
  const name = shortName(listing.name);
  const meta = `${listing.species}, ${formatAge(listing.ageMonths)}, ${listing.location.replace(' (demo)', '')}`;
  const feeText = listing.feeMYR > 0
    ? `${formatMYR(listing.feeMYR)} (${formatUSDApprox(listing.feeMYR)})`
    : 'No fee';

  if (variant === 'large') {
    return (
      <article className="entry-large">
        <figure>
          <img src={listing.image} alt={listing.alt} width={900} height={1100}
            loading="lazy" decoding="async" />
        </figure>
        <div>
          <p className="label">{bandLabel('', listing.pLongStay)}, demo model estimate</p>
          <h3>{name}</h3>
          <p className="entry-meta">{meta}</p>
          <dl className="entry-lines">
            <div><dt>Waiting so far</dt><dd>{listing.waitDaysDemo} demo days</dd></div>
            <div><dt>Adoption fee</dt><dd>{feeText}</dd></div>
            <div><dt>Rescuer</dt><dd>{listing.rescuerName}</dd></div>
          </dl>
          <PartialNote listing={listing} />
          <div className="entry-foot">
            <CoverAction {...props} />
            <span className="synthetic-note">Synthetic demo listing</span>
          </div>
        </div>
      </article>
    );
  }

  return (
    <li className="entry-row">
      <img src={listing.image} alt={listing.alt} width={224} height={224}
        loading="lazy" decoding="async" />
      <div>
        <h3>{name}</h3>
        <p className="entry-meta">{meta}</p>
        <p className="entry-row-facts">
          <span>{bandLabel('', listing.pLongStay)}</span>
          <span>Waiting <strong>{listing.waitDaysDemo} demo days</strong></span>
          <span>Fee <strong>{feeText}</strong></span>
          <span>{listing.rescuerName}</span>
        </p>
        <PartialNote listing={listing} />
        <div className="entry-foot">
          <CoverAction {...props} />
          <span className="synthetic-note">Synthetic demo listing</span>
        </div>
      </div>
    </li>
  );
}
