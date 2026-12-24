# Fee Cover Fund — Fee Underwriting Claims Register

Date: 24 December 2026. Product name: Waivnest, chosen by Charles 24 December 2026. Official logo supplied by Charles 24 December 2026 (top logo on his brand board); earlier Shared Stem direction superseded, do not use. TM kept as supplied, trademark not verified or registered. No legal clearance claimed; nothing bought or registered. Charles has no Kaggle account yet: synthetic labelled demo only until he creates an account and gives an explicit join yes.
Source register: `PLAN-demo-claims.md` section 4, updated for the local
build. This file is the single claims authority: product copy, README,
notebook, Writeup, and demo video must match it. If copy disagrees with
this register, the register wins and the copy is a bug.

Status key:

- **OPERATIONAL** = works now, with evidence, in the real world.
- **DEMO** = works in the sandbox/demo only. In this update,
  "DEMO (verified locally 24 Dec 2026: 27 unit tests, production build, browser walkthrough gift→adoption→receipt→rollover, screenshots 360/768/1280)" means the flow is
  being built locally and the coordinator has not yet verified it with
  evidence (tests, screenshots, walkthrough). It is not a verified claim.
- **PLANNED** = designed, not built.
- **UNKNOWN** = no evidence; do not claim.

Upgrade rule applied in this update: a claim is upgraded only where build
evidence will exist in the local build, and only to DEMO pending
coordinator verification. **Nothing involving real money or model
accuracy is OPERATIONAL, and nothing in this register is upgraded to
OPERATIONAL on code alone.** Every feature change updates this register;
an independent claims-to-code audit runs before submission
(see `AUDIT-CHECKLIST.md`).

| # | Claim we might make | Status now | Evidence required for stronger claim | Wording allowed now |
|---|---|---|---|---|
| C1 | Model predicts long-stay probability better than baselines | UNKNOWN | Notebook rescuer-grouped validation (QWK, Brier/log-loss, calibration) vs majority/fee-only/age-only baselines, on approved starter data | "Designed to predict long stay; validation results in the notebook" — no accuracy figure until measured. The local demo model claims no accuracy |
| C2 | Portfolio covers more eventual long-stay animals per budget than random/cheapest/longest-wait (historical backtest) | UNKNOWN | Backtest in notebook on out-of-fold predictions, descriptive only, all baselines reported win or lose | No coverage claim until the backtest runs; backtest numbers always carry "descriptive, not causal" in the same paragraph |
| C3 | Waivers shorten time to adoption | UNKNOWN — **do not claim** | Real controlled deployment data (does not exist) | Never claim causation. Allowed: "removes the fee barrier for animals predicted to wait longest" |
| C4 | Money paid only on completed adoption; expiry rollover works | DEMO (verified locally 24 Dec 2026: 27 unit tests, production build, browser walkthrough gift→adoption→receipt→rollover, screenshots 360/768/1280) for sandbox flows; PLANNED for production payout | Coordinator-verified ledger tests for redeem/expire/rollover; production payout needs regulated provider, verification workflow, real deployment | "In the sandbox demo, payout releases only on completed adoption and unredeemed money rolls to the next animal." Never real-money language |
| C5 | Near-zero inference/hosting cost; cost per 1,000 users = [figure] | PLANNED; browser-inference/static design is DEMO (verified locally 24 Dec 2026: 27 unit tests, production build, browser walkthrough gift→adoption→receipt→rollover, screenshots 360/768/1280) | Measured bundle size, hosting/inference costs, production pricing check, sensitivity ranges | No figure until measured. Allowed as design only: "browser inference, static hosting, no paid APIs in the core path" |
| C6 | Donors/CSR will pre-fund waiver portfolios | UNKNOWN (assumption) | Real tester/donor evidence; informal feedback labelled informal, accurate tester counts | "Built for donors and CSR sponsors" — never invented demand, conversion, testimonials, or funds raised |
| C7 | Works as a PetFinder.my add-on | DEMO (verified locally 24 Dec 2026: 27 unit tests, production build, browser walkthrough gift→adoption→receipt→rollover, screenshots 360/768/1280) on our own test page with synthetic listings; PLANNED as a real sponsor integration | Sponsor integration (not authorised, not available) | "Add-on demonstrated on our own test page with synthetic listings." Never imply live integration or endorsement |
| C8 | Fraud safeguards stop abuse (self-adoption, duplicates, fee inflation, fake adoptions) | DEMO (verified locally 24 Dec 2026: 27 unit tests, production build, browser walkthrough gift→adoption→receipt→rollover, screenshots 360/768/1280) for simulated checks/caps/bounds shown in the sandbox; PLANNED for production identity/hold enforcement | Implemented caps/holds/identity/duplicate checks plus passing abuse tests; production needs verified payout identity and adoption workflow | "Safeguards designed and simulated in the sandbox for..." until implemented and abuse-tested. Never "stops fraud" |
| C9 | Notebook model = web model (parity) | PLANNED | Published parity check on identical fresh inputs, shared feature schema, model artifact hash in notebook/repo/app | No parity claim until the check is published. Local build model is a demo model, not the notebook model |
| C10 | First-time donor completes the task unaided | UNKNOWN | Unaided user tests with accurate tester counts | No usability claim until tested. Task completion is a design target, not a result |
| C11 | Represents PetFinder.my/shelters/rescuers; no chain | OPERATIONAL as a design fact only (sponsor verified in official rules; no chain in rules; beneficiaries functionally core) | Product visibly serves beneficiaries with synthetic data only; audit confirms no logo-only representation | "Built for PetFinder.my, shelters and rescuers" — never imply sponsor endorsement, partnership, or live integration |
| C12 | Vercel deployment live through judging | PLANNED (config prepared in `app/vercel.json`; **not deployed**) | Deployed URL verified in a fresh session/private window, uptime through judging, Charles's deploy yes, Vercel terms check | No live claim until deployed with Charles's explicit yes |
| C13 | Product name available / legally clear | UNKNOWN — placeholder only | Fresh naming round, then preliminary domain/social/GitHub/app-store/trademark checks; no legal clearance claimed even after checks | Neutral placeholder "Fee Cover Fund" only; never brand with a failed/unclear candidate name; Charles chooses finally |
| C14 | Expected funds raised vs costs (margin) | UNKNOWN | Cost model with stated assumptions and low/base/high sensitivity; no invented conversion | Ranges with assumptions labelled; never a single invented figure, never a margin percentage without its assumptions |
| C15 | Fee size vs care cost in Malaysia; waiver expiry length optimal | UNKNOWN | Starter-data fee distribution analysis; expiry justified in notebook with sensitivity over expiry window | State chosen expiry as a design parameter, not an optimum; partial coverage labelled partial |
| C16 | Originality: no early entry ships this exact mechanism | UNKNOWN (search exhaustiveness) | Fresh crowding recheck of Kaggle gallery/GitHub before freeze (27 Feb 2027, 00:59 WAT) | "Not found in early entries searched" — never "first", "only", or "unique" |
| C17 | Sponsor statistics (listed animals, rescuer counts, etc.) | Sponsor claims, not independently audited | Cite as the sponsor's own figures with source and date | "PetFinder.my reports..." with attribution, never as audited fact |
| C18 | Local build model is the trained competition model | **False — do not claim.** DEMO model only | Approved Kaggle join + starter-data access, training, grouped validation, export, parity check | "Demo model implementing the planned schema and allocation; not trained on starter data; no accuracy claimed" |
| C19 | Demo listings are real animals / live sponsor data | **False — do not claim.** Synthetic only | Nothing upgrades this in the demo; production data route needs sponsor authorisation | "Synthetic demo listings." Never scrape, crawl, query, or copy live PetFinder.my data (disqualifier) |
| C20 | Sandbox gift, hold, payout, and receipt flows work end to end | DEMO (verified locally 24 Dec 2026: 27 unit tests, production build, browser walkthrough gift→adoption→receipt→rollover, screenshots 360/768/1280) | Coordinator walkthrough plus tests: gift, waiver issue, badge, simulated adoption, payout, receipt, expiry, rollover, ledger entries incl. expiries | "Sandbox demo flow" with the sandbox label on every money screen, receipt, ledger entry, video frame, and Writeup mention |
| C21 | Fresh-input prediction works in the browser with plain-words reasons | DEMO (verified locally 24 Dec 2026: 27 unit tests, production build, browser walkthrough gift→adoption→receipt→rollover, screenshots 360/768/1280), demo model only | Coordinator test on unseen inputs incl. edge cases (zero fee, missing fields, extreme age); real-model version needs C1/C9 evidence | "Try a fresh synthetic listing in the demo" — no accuracy, calibration, or exact-days claim |
| C22 | Accessible, fast, responsive at 360/768/1280px | UNKNOWN until measured | Screenshot evidence at 360/768/1280, contrast checks, keyboard/focus pass, performance measurement on a mid-range phone (see `AUDIT-CHECKLIST.md`) | No accessibility or performance claim until measured; targets are not results |
| C23 | Open-source licence applied (MIT code; CC BY 4.0 docs) | MIT licence file prepared in `app/LICENSE` (copyright name conditional); docs CC BY 4.0 PLANNED for submission preparation | Public repo with licence files, no secrets, no raw Competition Data; methodology/reproduction steps | "Code prepared under MIT" locally; no public-repo claim until published with Charles's yes |
| C24 | Entry registered / submitted; live link, notebook, video public | PLANNED — none has happened | Charles's explicit yes per step; entry by 22 Feb 2027 00:59 WAT; submission by 1 Mar 2027 00:59 WAT | Never claim registered, submitted, live, or public until each is verified independently |

## Forbidden everywhere

Fake testimonials, statistics, or activity; invented demand, conversion,
funds raised, or uniqueness; planned/demo/partial presented as
operational; real-money language for sandbox flows; sponsor endorsement
or live-integration implication; causal adoption-lift claims; exact
days-to-adoption claims; simulated redemption rates presented as measured;
photo-attention gains presented as adoption gains; accuracy figures for
the demo model; "first/only/unique" originality claims; sponsor figures
without attribution.

## Approvals that gate stronger claims

Charles has no Kaggle account yet. His explicit yes is needed, separately, for: creating a Kaggle account, joining and accepting the rules
acceptance; starter-data access; final name; Vercel deployment (after
terms check); public repo/notebook publication; submission; any spend;
contacting organisers or anyone else. Until then C1, C2, C9, C12, and C24
cannot strengthen, and the demo model (C18) must stay labelled as a demo
model. Coordinator verification can move DEMO-pending items to verified
DEMO only; it can never create an OPERATIONAL real-money or accuracy
claim.
