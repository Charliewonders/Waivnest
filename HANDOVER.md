# Waivnest Handover

Charles asked for this project on GitHub so he can fix it with another model. This package is the current state, 24 December 2026.

## Product
Waivnest, PetFinder.my AI Fur Good hackathon entry. Donors pre-fund adoption-fee waivers for animals predicted to wait longest. Rescuer paid only on completed adoption. Unused money rolls to the next animal. Public ledger publishes expiries too. Sandbox only, synthetic demo listings, never scrape PetFinder.my.

## Run
App is in `app/`, Vite + React + TypeScript.
1. `cd app`
2. `npm install`
3. `npm run dev`
Tests: `npm test`. Build: `npm run build`.

## Brand, do not change
Official logo supplied by Charles, top wordmark on his board, assets in `brand/official/`, board at `brand/waivnest-official-board-charles.png`.
Palette: Primary #183D35, Secondary #547C68, Accent #C6A77B, Neutral #E9E4D8, Background #F8F6F0.
Tagline: RESCUE • ADOPT • BELONG.

## Known visual fault to fix first
Animal image presentation. Hero dog photo is generic stock feel, awkward crop, distracting orange background, artificial white fade. CSS mask gradients fade animal images into background in three places. Full instruction: `WAIVNEST-VISUAL-OVERHAUL.md`. Clean defined containers, no fade, professional rescue portraits, consistent thumbnails, correct species mapping, licensed photos with register.

## Rules
Anti-slop override in the standards docs. No pills, no three-column feature grid, no oversized generic hero, no em or en dashes in website copy, no generic AI aesthetics. Preserve functionality, calculations, ranking. Honest claims only, see `CLAIMS-REGISTER.md`. Demo model only until Kaggle data approved. Charles has no Kaggle account yet. Nothing deployed, registered, or submitted. Deploy on Vercel free plan only with Charles explicit yes. Trademark and handles for Waivnest unknown, nothing registered.

## Status
35 tests pass, build passes. Honest score 64/100, idea potential 84, Data Science blocked on real Kaggle data.
