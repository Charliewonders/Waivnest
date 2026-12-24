# Waivnest anti-slop audit, 24 Dec 2026

Name: Waivnest. Official logo supplied by Charles on 24 December 2026 and applied to header, footer, favicon and OG image. Earlier Shared Stem direction superseded, do not use. waivnest.com RDAP returned 404 twice, no exact brand, product or app found. Trademark and social handles are unknown. Nothing bought or registered, no availability claimed. The name lives in one config constant. TM kept as supplied in the logo; trademark not verified or registered.

Palette, exact and complete: Primary #183D35, Secondary #547C68, Accent #C6A77B, Neutral #E9E4D8, Background #F8F6F0, Dark Text #183D35, Light Text #F8F6F0. CSS contains exactly these five hex values and no additions.

Contrast, verified by calculation: Primary on Background 11.05, Primary on Neutral 9.42, Background on Primary 11.05, Accent on Primary 5.24, Secondary on Background 4.36, Secondary on Neutral 3.71, Accent on Background 2.11, Accent on Neutral 1.80, Primary on Secondary 2.54, Background on Neutral 1.17. Body text is Primary on Background or Neutral. Button text is Background on Primary. Accent text appears only on Primary. Secondary text is large only, because 4.36 fails normal text AA. Accent on light is non-text only. Expiry states use accent borders with Primary text labels, never colour alone. Detail in proof-anti-slop/CONTRAST-AUDIT.md.

## Generic patterns removed

Before: pill nav, pill buttons, sandbox pills, three-column feature trio, identical animal cards, card-on-card proof and claims panels, uppercase eyebrow on every view, oversized hero heading with two pill calls to action, translucent blurred sticky header, repeated disclaimers, em dash in the sandbox label and page title, precise percentage from an unvalidated demo model, photos contradicting listing species, Proof and Claims text touching screen edges, a pool that could not be joined, cover buttons ignoring the named animal, preview totals that did not reconcile, a receipt claiming the next animal was covered without issuing a waiver.

After: home opens as a ledger entry for Kopi beside his portrait. The money rule is three dated ledger lines. Animals are one large entry, then denser rows. Cover is a form beside a running receipt whose totals reconcile exactly. Ledger is a plain table. Proof is a contained document. Claims is a numbered register. Radius is at most 8px. Labels are sentence case. Headings are restrained serif, body is sans, money and dates use tabular figures. One sandbox stamp sits in the header. Model output is a band with reasons, never a precise percentage.

## P0 honesty and function fixes

1. Photos match listings. Six dogs and four cats, alt text describes the photograph, image register updated, unmatched hero image removed.
2. Proof and Claims are contained at every width.
3. The pool works. RM50 joins the pool, and the pool issues a waiver at a full fee with the donor share stated. Tested.
4. Cover a named animal wires that animal into the gift, with earmark holding for smaller gifts. Tested.
5. Preview and confirmation share one allocation path. Totals reconcile with no reserve double count. Tested from RM20 to RM5,000.
6. The receipt calls the next animal covered only when a waiver was issued. Payout is held for 14 days in the ledger before release. Tested.
7. Zero em dashes and zero en dashes in src and index.html, verified by grep. One consistent sandbox label.

## Final quality test

1. Could this belong to 500 unrelated SaaS startups? No. The first screen is a named animal, a fee, a hold period and a payee in ledger lines. A SaaS template has no use for any of that.
2. Does the identity communicate this product? Yes. Receipt paper, ruled entries, dates, amounts, expiry labels and a public ledger are the product mechanism made visible.
3. Unnecessary gradients, cards, icons, animations or decorations? No gradients except photo to background blending. No decorative icons. No identical card grid. Motion is transform and opacity only, reduced motion respected.
4. Does copy sound like generic AI marketing? No banned startup words, verified by grep. Sentences name amounts, days, caps and limits. Planned terms are labelled planned.
5. Em dashes or prohibited punctuation? Zero em dashes and zero en dashes in website copy, verified by grep.
6. Does every section have a reason to exist? Home states the rule and ranks entries. Animals is the book. Cover takes a gift and shows the receipt before confirmation. Ledger publishes outcomes. Proof states evidence and limits. Claims registers every claim with its status.
7. Is hierarchy deliberate? One large entry, then rows. Form beside receipt. Document measure for Proof and Claims. Size, weight and space carry hierarchy, not uppercase or colour volume.
8. Cohesive across pages? Same header, wordmark slot, palette, type system, ledger lines and receipt sheet across all six views.
9. Mobile intentional? Portrait leads on home, navigation wraps without blur, ledger and forms recompose, 44px targets, zero horizontal overflow at 360, 768 and 1280 in walkthrough.
10. Does every interactive element work? Predictor, presets, custom gift, fee checkbox, confirm, adoption simulation, expiry advance, rollover, reset and navigation were walked through with zero console or page errors. Thirty-five unit tests pass. Production build passes.
11. Design, content and functionality consistent? Preview equals confirmation, receipt wording matches issued state, payout timing matches the hold, photo species matches listing text, sandbox and synthetic labels match the claims register.
12. Senior designer ready for a serious commercial product? Ready as a hackathon sandbox proof. Not ready for real money: trademark and handles unknown, grace and checkout choice planned not simulated, ledger state in memory, demo model unvalidated, real model blocked on Kaggle account and join decision.

## Honest score against judging weights

Current build: 64/100. Idea potential remains 84. The gap is evidence.
Data Science and Modeling 12/30. Demo model only, bands only, no trained model or grouped validation until Kaggle data is approved.
Impact and Viability 22/30. Mechanism, pool, earmark, caps, ledger and abuse limits work in sandbox. Donor willingness is unproven.
Functionality and UX 17/20. Full flows work at all widths. No unaided tester evidence yet.
Operating Cost and Margin 8/10. Static hosting and browser inference, cost scenarios published with limits stated.
Writeup and Demo 5/10. Proof and Claims pages exist. No Kaggle Writeup or demo video yet.

## Evidence

Tests: 35 passed in 5 files. Build: tsc and Vite pass. Greps: zero dashes, zero banned words, zero 999px radius, zero uppercase transforms, palette hexes exactly the five set colours, no source file over 200 lines. Walkthrough: pool gift, named animal cover, adoption receipt with hold, 31 day advance with expiry and rollover and payout release, predictor band. Zero errors, zero overflow.
Screenshots: proof-anti-slop, six views at 360, 768 and 1280, plus receipt-1280 and CONTRAST-AUDIT.md.
Before audit: ANTI-SLOP-AUDIT-BEFORE.md.

Nothing deployed, registered, submitted or spent. No Kaggle join. Deployment needs Charles explicit yes after proof.
