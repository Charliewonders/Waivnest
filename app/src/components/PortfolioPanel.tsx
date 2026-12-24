import type { GiftPlan } from '../domain/gift';
import {
  CSR_TIERS_MYR, EXPIRY_DAYS, FEE_CAP_MYR, MAX_ROLLOVER_CYCLES,
  MAX_TRANCHE_DAYS, MIN_GIFT_MYR, PRESELECTED_GIFT_MYR, RESERVE_RATE,
  SUGGESTED_GIFTS_MYR, USD_RATE_MYR,
} from '../domain/config';
import { formatMYR, formatUSDApprox, shortName } from '../domain/format';
import { bandLabel } from './ListingCard';

interface PortfolioPanelProps {
  budget: number;
  setBudget: (amount: number) => void;
  /** Preview from the same code path that confirmation runs. */
  plan: GiftPlan;
  preferredName?: string;
  onClearPreferred: () => void;
  onConfirm: () => void;
  error?: string;
  coverFees: boolean;
  setCoverFees: (value: boolean) => void;
}

const usd = (myr: number) => `approx. US$${Math.round(myr / USD_RATE_MYR).toLocaleString('en-US')}`;

/**
 * Cover flow as a form beside a running receipt. The receipt is the
 * preview, and confirmation runs the identical allocation, so the two
 * cannot disagree. Lines reconcile to the gift exactly.
 */
export default function PortfolioPanel(props: PortfolioPanelProps) {
  const { budget, setBudget, plan, onConfirm, error, coverFees, setCoverFees } = props;
  const belowMin = budget < MIN_GIFT_MYR;
  const pooledOnly = plan.selected.length === 0 && !plan.earmarkIssued && budget >= MIN_GIFT_MYR;
  // Illustrative only. No payment provider has been chosen yet.
  const feeEstimate = Math.round((budget * 0.03 + 1) * 100) / 100;
  const totalToPay = coverFees ? budget + feeEstimate : budget;
  const reachesFund = coverFees ? budget : Math.max(0, budget - feeEstimate);

  const amountButtons = (amounts: readonly number[], prefix = '') =>
    amounts.map((amount) => (
      <button key={amount} type="button" className="preset"
        aria-pressed={budget === amount} onClick={() => setBudget(amount)}>
        {prefix}{formatMYR(amount)}
        <span className="visually-hidden">, {usd(amount)}</span>
      </button>
    ));

  return (
    <div className="split split-receipt">
      <div>
        {props.preferredName ? (
          <div className="note-rule" role="note">
            <p>
              This gift is aimed at <strong>{props.preferredName}</strong> first.
              If the gift cannot reach the full fee yet, the issuable part is
              held toward that animal until it can.{' '}
              <button type="button" className="link-button" onClick={props.onClearPreferred}>
                Aim at the ranking instead
              </button>
            </p>
          </div>
        ) : null}
        <p className="muted">
          Gifts are in Malaysian ringgit (MYR). US dollar figures are
          approximations at RM {USD_RATE_MYR} to US$1, 24 December 2026.
        </p>
        <div className="preset-row" role="group" aria-label="Suggested gift amounts">
          {amountButtons(SUGGESTED_GIFTS_MYR)}
        </div>
        <p className="small muted">
          {formatMYR(PRESELECTED_GIFT_MYR)} is preselected. It is enough to issue
          one waiver at the lower end of the fee range here. {formatMYR(50)} joins
          the pool and is issued when the pool reaches a full fee.
        </p>
        <div className="field">
          <label htmlFor="budget-input">Your gift (MYR)</label>
          <input id="budget-input" type="number" inputMode="decimal"
            min={MIN_GIFT_MYR} step="1"
            value={Number.isFinite(budget) ? budget : ''}
            aria-invalid={belowMin || undefined} aria-describedby="budget-hint"
            onChange={(e) => setBudget(Number(e.target.value))} />
          <p className="hint" id="budget-hint">
            Minimum {formatMYR(MIN_GIFT_MYR)} ({usd(MIN_GIFT_MYR)}). Your gift
            is {formatMYR(budget || 0)}, {usd(budget || 0)}.
          </p>
          {belowMin ? (
            <p className="field-error" role="alert">
              Please give at least {formatMYR(MIN_GIFT_MYR)} so payment fees
              do not eat the gift.
            </p>
          ) : null}
        </div>
        <h4>Company giving</h4>
        <div className="preset-row" role="group" aria-label="CSR sponsor tiers">
          {amountButtons(CSR_TIERS_MYR, 'CSR ')}
        </div>
        <p className="small muted">
          Company gifts follow the same caps and the same public ledger. No
          tier buys a place ahead of the ranking.
        </p>
        {plan.preferredNote ? <p className="alert" role="alert">{plan.preferredNote}</p> : null}
        {error ? <p className="alert" role="alert">{error}</p> : null}
        <h4>Terms of the cover</h4>
        <p className="small muted">
          Waivers are issued against {Math.round((1 - RESERVE_RATE) * 100)}% of the
          gift. The remaining {Math.round(RESERVE_RATE * 100)}% is held as an
          operating reserve. Cover runs {EXPIRY_DAYS} days from issue. An unused
          waiver rolls to the next animal for at most {MAX_ROLLOVER_CYCLES} cycles
          or {MAX_TRANCHE_DAYS} days. A completion grace and a checkout choice at
          the end of a tranche are planned terms, not simulated here.
        </p>
        <div className="check-row">
          <label htmlFor="cover-fees">
            <input id="cover-fees" type="checkbox" checked={coverFees}
              onChange={(e) => setCoverFees(e.target.checked)} />
            I will cover the payment fee ({formatMYR(feeEstimate)} estimated)
            so the full gift reaches the fund
          </label>
        </div>
        <p className="small muted">
          The fee estimate is illustrative, 3% plus RM 1. No payment provider
          has been chosen. In this sandbox no card is charged.
        </p>
      </div>

      <aside className="receipt-column" aria-labelledby="receipt-heading">
        <p className="label">Running receipt, sandbox</p>
        <h3 id="receipt-heading">What this gift would do</h3>
        {plan.selected.length === 0 && !plan.earmarkIssued ? (
          <p className="muted">
            {plan.earmarkedMYR > 0
              ? `No waiver can issue yet. ${formatMYR(plan.earmarkedMYR)} is held toward ${props.preferredName ?? 'the chosen animal'}, with ${formatMYR(plan.earmarkNeededMYR)} still needed. Nothing is lost and the held amount is written in the ledger.`
              : `No waiver can issue from this gift alone. ${formatMYR(plan.pooledMYR)} joins the donor pool, which issues a waiver when it reaches a full fee.`}
          </p>
        ) : (
          <ul className="receipt-lines-list">
            {plan.selected.map(({ listing, waiverMYR }) => (
              <li key={listing.id}>
                <span>
                  <span className="who">{shortName(listing.name)}</span>
                  <span className="why">
                    {bandLabel('', listing.pLongStay)}. {listing.rescuerName}.{' '}
                    {EXPIRY_DAYS} day cover.
                    {waiverMYR < listing.feeMYR
                      ? ` Partial cover. Fee ${formatMYR(listing.feeMYR)}, cap ${formatMYR(FEE_CAP_MYR)}, adopter remainder ${formatMYR(listing.feeMYR - waiverMYR)}.`
                      : ' Full fee covered.'}
                  </span>
                </span>
                <span className="amount">{formatMYR(waiverMYR)}</span>
              </li>
            ))}
            {plan.earmarkIssued ? (
              <li>
                <span>
                  <span className="who">{shortName(plan.earmarkIssued.listing.name)}</span>
                  <span className="why">
                    Issued from money held toward this animal,{' '}
                    {formatMYR(plan.earmarkTotalMYR)} held in total.
                  </span>
                </span>
                <span className="amount">{formatMYR(plan.earmarkIssued.waiverMYR)}</span>
              </li>
            ) : null}
          </ul>
        )}
        {plan.poolIssued.length > 0 ? (
          <p className="small muted">
            The pool also reaches a full fee with this gift, so it issues{' '}
            {plan.poolIssued.map((s) => `${formatMYR(s.waiverMYR)} for ${shortName(s.listing.name)}`).join(' and ')}
            {plan.poolSharePct !== undefined ? `. Your pooled share of that pool was about ${plan.poolSharePct}%.` : '.'}{' '}
            Pool after this gift: {formatMYR(plan.poolAfterMYR)}.
          </p>
        ) : plan.pooledMYR > 0 ? (
          <p className="small muted">Pool after this gift: {formatMYR(plan.poolAfterMYR)}. It issues a waiver when it reaches a full fee.</p>
        ) : null}
        {plan.skipped.length > 0 ? (
          <p className="small muted">
            Not covered this time: {[...new Set(plan.skipped.map((s) => s.reason))].join('. ')}.
          </p>
        ) : null}
        <dl className="totals">
          <div><dt>Waivers from this gift</dt><dd>{formatMYR(plan.selectedTotalMYR)}</dd></div>
          <div><dt>Pooled for the next animal</dt><dd>{formatMYR(plan.pooledMYR)}</dd></div>
          <div><dt>Held toward a named animal</dt><dd>{formatMYR(plan.earmarkedMYR)}</dd></div>
          <div><dt>Operating reserve ({Math.round(RESERVE_RATE * 100)}%)</dt><dd>{formatMYR(plan.reserveMYR)}</dd></div>
          <div className="grand"><dt>Your gift</dt><dd>{formatMYR(plan.giftMYR)}</dd></div>
          <div><dt>Reaches the fund</dt><dd>{formatMYR(reachesFund)} ({formatUSDApprox(reachesFund)})</dd></div>
          <div><dt>Total in a real checkout</dt><dd>{formatMYR(totalToPay)}</dd></div>
        </dl>
        <button type="button" className="btn" disabled={belowMin} onClick={onConfirm}>
          {pooledOnly
            ? `Join the pool with ${formatMYR(budget)} (sandbox)`
            : `Confirm ${formatMYR(budget)} sandbox gift`}
        </button>
      </aside>
    </div>
  );
}
