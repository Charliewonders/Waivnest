import type { LedgerEntry, Listing, Waiver } from '../domain/types';
import { formatMYR, shortName } from '../domain/format';

interface LedgerTableProps {
  entries: LedgerEntry[];
  listings: Listing[];
  waivers: Waiver[];
}

const KIND_WORDS: Record<string, string> = {
  gift: 'Gift received',
  pool: 'Pooled or held',
  issued: 'Waiver issued',
  redeemed: 'Adoption completed',
  expired: 'Waiver expired unused',
  rolled: 'Rolled to the next animal',
  'payout-held': 'Payout held',
  payout: 'Payout released',
};

const STATUS_WORDS: Record<string, string> = {
  issued: 'Issued, waiting for adoption',
  redeemed: 'Redeemed on completed adoption',
  expired: 'Expired unused',
  rolled: 'Expired and rolled on',
};

/**
 * The ledger as a real table. Each row carries its own waiver, so a
 * historical row never borrows the status of a later waiver. Expired
 * rows are written in rust. Money rows are written in green.
 */
export default function LedgerTable({ entries, listings, waivers }: LedgerTableProps) {
  const listingById = new Map(listings.map((l) => [l.id, l]));
  const waiverById = new Map(waivers.map((w) => [w.id, w]));
  const sorted = [...entries].sort((a, b) =>
    b.day - a.day || b.id.localeCompare(a.id, undefined, { numeric: true }));

  if (sorted.length === 0) {
    return (
      <p className="empty-note">
        No ledger entries yet. Confirm a sandbox gift and the first entries
        will be written here.
      </p>
    );
  }

  return (
    <>
      <div className="table-wrap">
        <table>
          <caption>
            Sandbox ledger, newest first. Amounts in Malaysian ringgit (MYR).
            Seeded demo history is labelled in the notes.
          </caption>
          <thead>
            <tr>
              <th scope="col">Demo day</th>
              <th scope="col">Animal</th>
              <th scope="col">What happened</th>
              <th scope="col" className="amount">Amount</th>
              <th scope="col">Waiver</th>
              <th scope="col">Note</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((entry) => {
              const listing = entry.listingId ? listingById.get(entry.listingId) : undefined;
              const waiver = entry.waiverId ? waiverById.get(entry.waiverId) : undefined;
              const expired = entry.kind === 'expired';
              const money = entry.kind === 'payout' || entry.kind === 'redeemed';
              return (
                <tr key={entry.id}>
                  <td data-label="Demo day">Day {entry.day}</td>
                  <td data-label="Animal">
                    {listing ? (
                      <span><span className="animal-name">{shortName(listing.name)}</span>
                      {' '}({listing.rescuerName})</span>
                    ) : 'Fund pool'}
                  </td>
                  <td data-label="What happened">
                    <span className={`status-word${expired ? ' status-word-expired' : ''}${money ? ' status-word-money' : ''}`}>
                      {KIND_WORDS[entry.kind] ?? entry.kind}
                    </span>
                  </td>
                  <td data-label="Amount" className="amount">{formatMYR(entry.amountMYR)}</td>
                  <td data-label="Waiver">
                    {waiver
                      ? `${STATUS_WORDS[waiver.status] ?? waiver.status}. Issued day ${waiver.issuedDay}, expires day ${waiver.expiryDay}.`
                      : 'Not a waiver entry'}
                  </td>
                  <td data-label="Note">{entry.note}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="small muted">
        Cover runs 30 days from issue. An unused waiver rolls to the next
        animal for at most 3 cycles or 90 days. Payouts are held 14 days
        after adoption and released only when the hold ends. A completion
        grace and a checkout choice are planned terms, not simulated here.
        Resetting the demo restarts this sandbox from its seeded history.
        In a live version, entries would not be deleted.
      </p>
    </>
  );
}
