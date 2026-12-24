# Waivnest

> **Official logo supplied by Charles on 24 December 2026** (top logo on his brand board; assets in `../brand/official/`, website copies in `public/brand/`). The earlier Shared Stem direction is superseded and must not be used. Charles chose Waivnest on 24 December 2026. Evidence so far: waivnest.com returned not found (RDAP 404) on two registry checks, and exact name searches found no existing brand, product or app using it. Trademark registers and social handles are UNKNOWN and have not been verified. Nothing has been bought or registered, and no availability is claimed. The name lives in one config constant (`PRODUCT_NAME` in `src/domain/config.ts`) so it can change without a rebuild. The TM in the supplied logo is kept as supplied and does not mean the trademark is verified or registered.

## What this is

This is a Fee Underwriting fundraising system built for the PetFinder.my AI Fur Good hackathon (Main Track + Budget Deployment).

One-sentence completed task: **a donor pre-funds a portfolio of expiring adoption-fee waivers for the animals predicted to wait longest, each waiver is paid to the shelter or rescuer only when that animal's adoption completes, and any unredeemed money automatically rolls to the next animal.**

Donor flow: choose a budget, see the model-chosen portfolio of named animals with fees and expiry dates, confirm the gift, then follow every waiver in a public ledger. The final screen is an adoption receipt showing the animal, the fee covered by the named fund, the amount paid to the rescuer, the waiver status (redeemed / expired / rolled over), and the next animal in the book, called covered only when a waiver for it was actually issued. Expired waivers are published alongside redeemed ones; failures are not hidden.

Why: donations tend to follow the cutest photo. The animals predicted to wait longest get the least. This fixes where the money goes, and donor money is not spent on animals who would likely be adopted quickly anyway, or on waivers that are never redeemed.

## Honesty box: sandbox, synthetic, demo model

Read this before judging anything in this repo.

- **Sandbox money only.** Every payment, hold, payout, and receipt in this build is simulated and labelled sandbox. No real money moves, no real donor is charged, no real rescuer is paid. Real payments are planned, not built, and are never claimed as operational.
- **Synthetic listings only.** Demo animals are synthetic. We never scrape, crawl, query, send automated requests to, or copy live listing data from PetFinder.my. That is a competition disqualifier and we do not do it. The "fee covered until [date]" add-on badge is shown on our own test page only, with synthetic listings.
- **Demo model, honestly labelled.** Charles has **no Kaggle account yet**. Until he creates one, gives an explicit join yes, and starter-data access is approved (see Approvals below), this build is a synthetic, labelled demo only, and the model shipped in this local build is a **demo model**: it implements the planned feature schema, ranking, and portfolio allocation so judges can test fresh inputs, but it is **not** trained on the Adoption Prediction starter data and **no accuracy figure is claimed for it**. The planned real model is an ordinal long-stay model (see Feature schema) validated with rescuer-grouped folds against majority, fee-only, and age-only baselines, with calibration and error analysis in a public Kaggle Notebook. No validation result exists yet; none is invented here.
- **No causal claim.** The model predicts long stay. It does not prove waivers cause faster adoptions, and this product never claims that.
- **No invented demand.** Donor/CSR willingness to pre-fund portfolios is [UNKNOWN] until real tester evidence exists. No testimonials, conversion rates, or funds-raised figures are claimed anywhere.
- Claims are tracked claim-by-claim in `../CLAIMS-REGISTER.md`. If copy in this app ever disagrees with that register, the register wins and the copy is a bug.

## How to run, test, and build locally

Requirements: Node.js and npm. From this `app/` folder:

```bash
npm install     # install dependencies
npm run dev     # local dev server (Vite)
npm test        # test suite (Vitest, single run)
npm run build   # type-check (tsc -b) then production build (Vite) into dist/
npm run preview # preview the production build locally
```

The production build is a static single-page app: `dist/` can be served by any static host. `vercel.json` in this folder holds the intended Vercel static-SPA configuration (rewrites, security headers, image/asset caching). **Nothing is deployed.** Deployment needs Charles's explicit yes and a Vercel plan/terms check first.

Fresh-input test a judge can run: enter a new synthetic listing (species, age, health/readiness, fee), get a long-stay estimate with plain-words reasons, set a donor budget, and watch the optimiser build a portfolio that respects the budget and per-rescuer caps. Edge cases that must behave sensibly: zero fee (nothing to cover, route to next animal), budget too small for any full fee, missing health fields (disclosed defaults or a clear validation error, never a silent invented value), expired waiver (rollover), and fee above the sanity bound (capped/flagged, never silently paid in full).

## Architecture

- **Static SPA, browser inference.** No backend, no paid APIs in the core path, no LLM in the core path. The model and the portfolio optimiser run in the browser, so server inference cost is zero by design.
- **Three ML jobs, all real in the mechanism:** (1) rank/predict long stay for a fresh listing with a calibrated probability and plain-words reasons; (2) allocate a donor budget across candidate animals under caps, expiry, and fairness constraints; (3) size and reserve the fund honestly (expected redemption, expiry, rollover) so the cost story is arithmetic, not adjectives. Remove the model and the targeting collapses.
- **Allocation objective (planned, frozen before backtest):** maximise expected long-stay coverage per unit budget, `sum(p_i * u_i)` subject to `sum(w_i) <= B`, per-rescuer caps, fairness floors/caps, and the expiry policy, where `p_i` is calibrated P(long stay), `w_i = min(fee_i, cap)`, and `u_i = 1` unless a weighting is justified and ablated.
- **Ledger state machine:** gift confirmed, held in fund, waiver issued with expiry, then either adoption completed (simulated rescuer confirmation) and sandbox payout released with a receipt, or expiry and rollover to the next ranked animal. Every state change is a ledger entry, including expiries.
- **Abuse safeguards (designed; demo-simulated where shown):** payout identity must differ from adopter identity; one active waiver per animal with duplicate-listing checks; fee sanity bound from the starter-data fee distribution; adoption confirmation plus a hold before payout; per-rescuer and per-animal caps; append-only ledger design. Production identity/verification workflow is [UNKNOWN] and depends on the sponsor/rescuer process; the demo labels its simulation.
- **Notebook parity (planned):** one feature schema and preprocessing definition shared by notebook training and app inference, published parity test vectors (zero fee, missing health, rare breed, senior, extreme age), and the exported model artifact hash recorded in the notebook, repo, and app. No parity claim is made until that check is published.
- **No chain.** There is no blockchain, token, or wallet requirement in this hackathon. Forcing one in would not represent the sponsor and would hurt the operating-cost score.

## Feature schema

Planned schema for the real model; exact starter-data column names, types, and missingness are [UNKNOWN] until approved data access and a data-dictionary check. The app input form maps 1:1 to model features; any feature a judge cannot supply on a fresh listing is dropped, defaulted with a disclosed default, or derived in-browser by the same code as the notebook.

| Block | Features | Notes |
|---|---|---|
| Animal | species/type, breed (primary/secondary if present), age, gender, size/maturity, fur length, colour(s), quantity/litter size if present | High-cardinality breed needs grouped-safe encoding |
| Health/readiness | health status, vaccination, deworming, sterilisation | Readiness gaps also shown to donor/rescuer |
| Fee | adoption fee (raw + log1p + fee band), fee = 0 flag | Predictor, waiver size, and fraud surface; ablate with/without fee |
| Text | description length, sentiment if provided, simple text statistics | No LLM in core path |
| Photo metadata | photo count, image metadata if provided | No raw-image vision in the core model |
| Rescuer | rescuer ID as grouping key only; aggregate features out-of-fold if used at all | Highest leakage risk; GroupKFold by rescuer |
| Location | state/region if present | Fairness/shelter-size checks; never country-representing framing |

Target (planned): ordinal adoption-speed distribution with derived P(long stay), threshold pre-registered in the notebook before modelling. Validation: rescuer-grouped folds, preprocessing fitted inside each fold, QWK, log-loss/Brier, calibration, error slices by species/age/health, and a historical backtest of portfolio allocation versus random, cheapest-fee-first, longest-wait, and highest-fee-first baselines. Backtest coverage is descriptive targeting efficiency on history, never proof that waivers change outcomes. Pawpularity photo data is optional, secondary, and never the allocation driver.

## Cost model summary

Full model: `../PLAN-ml-data.md` section 9. Summary, with honesty labels:

- Inference: browser-side, $0 server inference per prediction by design; cost shifts to bundle download and device compute. Model bundle size is [UNKNOWN until trained]; target is a small classical model well under 1 MB, lazy-loaded. - Hosting: static hosting. Research notes Vercel Hobby $0 with allowances and Pro from $20/month, with Hobby commercial-use restrictions; a real-money production path must be costed honestly (for example Pro amortised), not claimed $0 forever. Current plan limits/terms are [UNKNOWN] and must be re-verified before deployment and before quoting. - Backend/functions: planned $0 (static plus sandbox ledger). Any added backend, database, or paid API must be costed and justified. - Payment fees (production scenario only): commonly about 2.9% plus a fixed fee per transaction (indicative research figure; actual provider, rate, and payout rails [UNKNOWN]). Small gifts are pooled and a donor-covers-fees option is modelled; fee drag at small gift sizes is shown explicitly. - Required writeup figures are scenario-based, never one invented number: cost per 1,000 active users = (monthly hosting + functions + bandwidth overage) / (MAU / 1,000); funds raised per 1,000 active users = 1,000 x conversion x average gift, with conversion and gift size labelled assumptions ([UNKNOWN] real values); net program share = 1 - (platform costs + payment fees) / gross funds. Low/base/high sensitivity ranges are published with their assumptions.

## Sponsor representation

Sponsor: PetFinder.my (sole named sponsor). Kaggle is host only; there is no Kaggle tech inside the product. Representation is functional, not a logo: allocation needs sponsor-domain data (listing attributes, adoption fee, rescuer identity, adoption outcome), beneficiaries are PetFinder.my, shelters, and individual rescuers, and money ends in fee reimbursement that frees rescuer funds for food, rescue, and vet care. We never imply sponsor endorsement or partnership. Sponsor statistics, if quoted, are attributed as "PetFinder.my reports..." and are not independently audited. Competition data is non-commercial/competition use only, is never redistributed, and raw competition data never ships in this repo; the repo ships code, model, and synthetic listings only.

## Approvals still needed (nothing below has happened)

Each item needs Charles's explicit yes; approval of one is not approval of the next. This README authorises none of them.

1. Charles creates a Kaggle account in his own name (he has none yet) and confirms eligibility facts: 18+/age of majority, one account only. Age/majority [UNKNOWN, not checked.]
2. Join PetFinder.my AI Fur Good on Kaggle and accept the rules (entry deadline 22 Feb 2027, 00:59 WAT). **Not joined.**
3. Download/access starter data under competition terms, stored outside any public repo. **Not downloaded.** No model is trained on it yet.
4. Trademark, social handle, GitHub and app-store checks for Waivnest (no purchases or registrations without a separate yes).
5. Deploy to Vercel (after plan/terms vendor check) and keep the live link online through judging (winners around 30 Apr 2027, possibly May). **Not deployed.**
6. Publish the public GitHub repo and Kaggle Notebook; submit the Kaggle Writeup (1,500 words max), demo video (3 minutes max), and media gallery before 1 Mar 2027, 00:59 WAT. **Not submitted.** Charles submits.
7. Any spend (for example Vercel Pro or a domain), by amount, in advance. Default plan spends $0.
8. Contacting organisers or anyone else. Default: no contact.

## Licence

MIT. See `LICENSE` in this folder. Copyright (c) 2026 Charles / Alisa Charles (name conditional, see the name-status note at the top). Winners must open-source ML and web/app code under an OSI licence such as MIT with documentation under CC BY 4.0; that documentation licence step is still to be applied at submission preparation and is not claimed as done here.
