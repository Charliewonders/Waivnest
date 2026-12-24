/**
 * Single source of truth for product naming and waiver terms.
 * The product name lives ONLY here; import it, never retype it.
 * Terms follow PLAN-waiver-terms.md (24 Dec 2026).
 */
/**
 * Official name and logo supplied by Charles on 24 Dec 2026. Evidence:
 * waivnest.com returned not found (RDAP 404) on two checks, and exact
 * name searches found no existing brand, product or app. Trademark
 * registers and social handles are unknown and not verified. Nothing
 * has been bought or registered, and no availability is claimed. The
 * TM in the supplied logo is kept as supplied. Change the name here only.
 */
export const PRODUCT_NAME = 'Waivnest';
export const TAGLINE = 'Cover the fee. Bring them home.';

/**
 * Waiver lifetime in days. 30 days is long enough for a household to meet
 * an animal and complete screening, short enough that an unused waiver
 * visibly rolls over instead of sitting idle; it also matches the
 * adoption-speed "first month" boundary the model targets.
 */
export const EXPIRY_DAYS = 30;

/** Extra completion days if a verified application started before expiry. */
export const GRACE_DAYS = 14;

/** Smallest gift the fund accepts, in Malaysian ringgit. */
export const MIN_GIFT_MYR = 20;

export const SUGGESTED_GIFTS_MYR = [50, 150, 450] as const;
/** RM150 approximates one typical full fee: the completion anchor. */
export const PRESELECTED_GIFT_MYR = 150;
export const CSR_TIERS_MYR = [1000, 5000, 25000] as const;

/**
 * Most the fund covers toward one adoption fee (highest standard shelter
 * fee found in Malaysia). Above-cap fees get a partial waiver, labelled
 * partial, never "fee covered" unqualified.
 */
export const FEE_CAP_MYR = 350;

/** A gift tranche rolls at most this many times / this many days. */
export const MAX_ROLLOVER_CYCLES = 3;
export const MAX_TRANCHE_DAYS = 90;

/** Waivers are issued against 95% of a gift; 5% is held as reserve. */
export const ISSUANCE_RATE = 0.95;
export const RESERVE_RATE = 0.05;

/** Payout is held this long after adoption completes (return window). */
export const PAYOUT_HOLD_DAYS = 14;

/** Indicative only; MYR is always the primary, charge currency. */
export const USD_RATE_MYR = 4.17; // MYR per USD, dated 24 Dec 2026
export const USD_RATE_DATE = '24 Dec 2026';

/** Anti-concentration caps, whichever binds first. */
export const MAX_ACTIVE_PER_RESCUER = 3;
export const MAX_PORTFOLIO_SHARE_PER_RESCUER = 0.2;

/** Shown wherever money appears until a real payment rail is approved. */
export const SANDBOX_LABEL = 'Sandbox, no real money moves';
