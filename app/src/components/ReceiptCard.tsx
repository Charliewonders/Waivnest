import type { Listing, Receipt } from '../domain/types';
import { PAYOUT_HOLD_DAYS, PRODUCT_NAME, SANDBOX_LABEL } from '../domain/config';
import { formatMYR, formatUSDApprox, shortName } from '../domain/format';

interface ReceiptCardProps {
  receipt: Receipt;
  listing: Listing;
  nextListing?: Listing;
}

/**
 * Adoption receipt on one narrow sheet. The next animal is called
 * covered only when a waiver for it was actually issued. Otherwise it
 * is named as next in the book, still waiting for cover.
 */
export default function ReceiptCard({ receipt, listing, nextListing }: ReceiptCardProps) {
  const partial = receipt.amountMYR < listing.feeMYR;
  const name = shortName(listing.name);
  return (
    <article className="receipt-sheet" aria-labelledby="receipt-heading">
      <figure>
        <img src={listing.image} alt={listing.alt} width={900} height={620}
          loading="eager" decoding="async" />
      </figure>
      <p className="label">Adoption receipt, synthetic demo listing</p>
      <h2 id="receipt-heading">
        {partial ? `${name}'s fee was part-covered.` : `${name}'s fee was covered.`}
      </h2>
      <p><span className="stamp">{SANDBOX_LABEL}</span></p>
      <p className="receipt-amount">{formatMYR(receipt.amountMYR)}</p>
      <p className="muted">
        {formatUSDApprox(receipt.amountMYR)}. MYR is the charge currency in a
        real version. In this sandbox nothing was charged.
      </p>
      <dl className="entry-lines">
        <div><dt>Animal</dt><dd>{name}, {listing.species.toLowerCase()}</dd></div>
        <div><dt>Listed fee</dt><dd>{formatMYR(listing.feeMYR)}</dd></div>
        <div>
          <dt>Cover</dt>
          <dd>{partial
            ? `Partial. Adopter remainder ${formatMYR(listing.feeMYR - receipt.amountMYR)}`
            : 'Full fee covered'}</dd>
        </div>
        <div><dt>Paid to</dt><dd>{listing.rescuerName}, the rescuer</dd></div>
        <div><dt>Funded by</dt><dd>{receipt.donorLabel}</dd></div>
        <div><dt>Status</dt><dd>Redeemed on completed adoption</dd></div>
        <div><dt>Adoption day</dt><dd>Day {receipt.day}</dd></div>
        <div>
          <dt>Payout released</dt>
          <dd>{receipt.payoutDueDay !== undefined
            ? `Day ${receipt.payoutDueDay}, after the ${PAYOUT_HOLD_DAYS} day hold`
            : `After the ${PAYOUT_HOLD_DAYS} day hold`}</dd>
        </div>
        <div><dt>Receipt</dt><dd>{receipt.id}</dd></div>
      </dl>
      <p>
        The rescuer is paid only because the adoption completed. The payout
        is held {PAYOUT_HOLD_DAYS} days as a return window, then released.
        Until that day the ledger shows it as held, not paid.
      </p>
      <div className="next-entry">
        {nextListing && receipt.nextWaiverId ? (
          <p>
            <strong>Next animal now covered: {shortName(nextListing.name)}.</strong>{' '}
            A waiver was issued from the donor pool when this adoption
            completed. Fee {formatMYR(nextListing.feeMYR)}, rescuer{' '}
            {nextListing.rescuerName}. If it expires unused, the money rolls
            again, for at most 3 cycles or 90 days.
          </p>
        ) : nextListing ? (
          <p>
            <strong>Next in the book: {shortName(nextListing.name)}.</strong>{' '}
            {nextListing.species}, fee {formatMYR(nextListing.feeMYR)},
            rescuer {nextListing.rescuerName}. No waiver has been issued for{' '}
            {shortName(nextListing.name)} yet. Cover starts when a gift or
            the pool reaches the fee.
          </p>
        ) : (
          <p>
            <strong>No next animal is waiting for cover.</strong> New cover
            is issued to the animal predicted to wait longest when funds are
            available.
          </p>
        )}
      </div>
      <p className="small muted">
        {PRODUCT_NAME} ranks which animals are predicted to wait longest and
        holds money against their fees. It does not claim a waiver caused
        this adoption.
      </p>
    </article>
  );
}
