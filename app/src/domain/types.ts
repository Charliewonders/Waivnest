export type Species = 'Dog' | 'Cat';
export type Health = 'Healthy' | 'Minor' | 'Serious';

export interface Listing {
  id: string;
  name: string;
  species: Species;
  ageMonths: number;
  gender: 'Female' | 'Male';
  /** Adoption fee in MYR. Zero means the fee is already covered/free. */
  feeMYR: number;
  health: Health;
  vaccinated: boolean;
  dewormed: boolean;
  sterilised: boolean;
  photoCount: number;
  descriptionLength: number;
  rescuerId: string;
  rescuerName: string;
  location: string;
  image: string;
  alt: string;
  /** Demo-only "days waiting" figure for display; never a model input. */
  waitDaysDemo: number;
}

/**
 * Exactly the fields the long-stay model may see. Identity, rescuer,
 * location, image and demo wait time are excluded so the score cannot
 * lean on who listed the animal or how the demo data was arranged.
 */
export type ListingInput = Omit<
  Listing,
  'id' | 'name' | 'rescuerId' | 'rescuerName' | 'location' | 'image' | 'alt' | 'waitDaysDemo'
>;

export type ScoredListing = Listing & { pLongStay: number };

export type WaiverStatus = 'issued' | 'redeemed' | 'expired' | 'rolled';

export interface Waiver {
  id: string;
  listingId: string;
  amountMYR: number;
  status: WaiverStatus;
  issuedDay: number;
  expiryDay: number;
  donorLabel: string;
  /** Rollover cycle within the gift tranche, starting at 1. */
  cycle: number;
  rolledToListingId?: string;
  /** Day the payout may be released, set when the waiver is redeemed. */
  payoutDueDay?: number;
  /** True once the held payout has actually been released. */
  payoutReleased?: boolean;
}

export type LedgerKind =
  | 'gift' | 'pool' | 'issued' | 'redeemed' | 'expired' | 'rolled'
  | 'payout-held' | 'payout';

export interface LedgerEntry {
  id: string;
  day: number;
  kind: LedgerKind;
  listingId?: string;
  /** The waiver this entry belongs to, so status is never guessed. */
  waiverId?: string;
  amountMYR: number;
  note: string;
}

export interface Receipt {
  id: string;
  listingId: string;
  amountMYR: number;
  day: number;
  donorLabel: string;
  /** Next uncovered animal in the book. Covered only if nextWaiverId is set. */
  nextListingId?: string;
  /** Set only when a waiver for the next animal was actually issued. */
  nextWaiverId?: string;
  /** Day the held payout may be released to the rescuer. */
  payoutDueDay?: number;
  /** Payout-hold and sandbox wording shown on the receipt. */
  note?: string;
}

export interface FundState {
  /** Demo clock, in whole days since the fund opened (day 0). */
  day: number;
  /**
   * Money still in the fund: unspent pool plus amounts held for issued
   * waivers. Only a payout on adoption reduces it; gifts increase it.
   * Invariant: balanceMYR = total gifts - total payouts.
   */
  balanceMYR: number;
  /** Issuable money pooled by donors, waiting to reach a full fee. */
  poolMYR: number;
  /** Issuable money held toward one named animal's fee. */
  earmarks: { listingId: string; amountMYR: number }[];
  waivers: Waiver[];
  ledger: LedgerEntry[];
  receipts: Receipt[];
}
