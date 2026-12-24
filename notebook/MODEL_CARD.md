# Model card — long-stay risk score

## Current model: demo-logistic-v0 (not trained)

The score shipped in the app today is a logistic-regression-shaped
formula with **hand-set coefficients** chosen from domain intuition:
older, costlier, less healthy and less documented animals wait longer.
It has **not** been trained on PetFinder.my competition data, or on any
real data. Charles has no Kaggle account yet and no data has been
downloaded. Every prediction is labelled `demo: true` in code and must
be labelled as a demo score in the UI.

- Inputs: species, age (months), gender, fee (MYR), health,
  vaccinated, dewormed, sterilised, photo count, description length.
- Output: probability of long stay, a band (Lower / Raised / High /
  Highest), and plain-word reasons from the top contributing factors.
- Demo listings are synthetic and labelled; no real animal, rescuer or
  fee is represented.

## Intended model (after approvals)

Logistic regression (calibrated), trained on approved competition data
with GroupKFold by rescuer, target AdoptionSpeed >= 3. Baselines
(dummy, fee-only, age-only) and calibration are reported alongside.
Exported to ONNX for in-browser inference; parity vectors guard the
export. See `README.md` for the approvals required first.

## Limitations, stated plainly

- Demo coefficients are unvalidated. Band thresholds are illustrative.
- Even trained, the model predicts waiting time from listing attributes;
  it cannot see temperament, photos' quality, or local demand.
- Nothing here proves a fee waiver causes an adoption. Redemption
  probability under a waiver is unknown until a real pilot measures it.
- Historical data may encode rescuer and species biases; subgroup
  metrics in `validate.py` exist to surface, not hide, that.
- Fee distribution in the starter data is unknown; if many fees are
  RM0, the cap and tiers must be restated (see README approvals).

## Fairness guards in the product layer

Per-rescuer caps (max 3 active waivers, max 20% of a portfolio), one
active waiver per animal, RM350 fee cap with partial cover labelled,
30-day expiry with rollover, 3-cycle / 90-day tranche limit, append-only
ledger including expiries and failures. The optimiser ranks by
long-stay risk per ringgit inside those guards; it never overrides them.
