# Waivnest official logo — extraction notes

Date: 2026-12-24. Source: `../waivnest-official-board-charles.png` (1237×825),
the brand board Charles supplied. The top logo is the official one, per his ruling.
Nothing here is redesigned or re-typed in a font; every shape is traced from the board.

## What was extracted

- **Wordmark** "Waivnest™" from the top panel. Measured foreground bounding box
  x225–1016, y108–225 on the board (792×118 px). The v–n wave ligature with the
  droplet/leaf in its counter, the i dot, letter spacing and the ™ superscript
  are all preserved as drawn.
- **Tagline** "RESCUE • ADOPT • BELONG" from the top panel (x382–858, y266–280),
  keeping its original position and tracking relative to the wordmark.
- **Symbol** (vn wave + droplet leaf below + leaf top-right) from the app icon,
  left-middle of the board. Measured foreground x88–217, y438–497 (130×60 px).
  Note the symbol has two leaves; the wordmark's vn carries only the droplet.

## Method

1. **Alpha mask.** The board's foreground is ivory (luminance ≈238) on very dark
   green (luminance ≈15–40), so alpha = clamp((luminance − 65) / 135). This keeps
   the board's own anti-aliased edges instead of a hard threshold. The two gold
   tagline dots were separated by colour (high red-minus-blue) so the ivory lockup
   can keep them gold `#C6A77B`, exactly as on the board. In the primary lockup the
   dots are forest green, matching the board's cream-panel version.
2. **Vectorize.** Each mask was upscaled 5×, lightly Gaussian-smoothed
   (0.6–1.2 source px depending on asset, more for the small symbol), then traced
   with marching-squares contours (matplotlib) at the 50% level and simplified with
   Douglas–Peucker (epsilon 0.24–0.30 source px). Counters (a, e) are holes via
   `fill-rule="evenodd"`. Tiny specks under 3–6 px² were dropped; nothing visible
   was removed — TM, tagline letters and dots all survive.
3. **Colourways** are the same traced geometry filled with palette colours:
   primary `#183D35`, ivory `#F8F6F0`, black `#000000`, gold dots `#C6A77B`.
   (Palette also includes sage `#547C68` and stone `#E9E4D8`; no asset needed them.)
4. **PNGs are rendered from the vector paths** (supersampled 4×, downscaled), so
   PNG and SVG always match. Wordmark/lockup PNGs are 1600 px wide, with `-800`
   versions at 800 px. Transparent backgrounds except reversed, avatar, favicons
   and the OG image. The reversed version adds breathing room around the wordmark
   on its green field; avatar/favicon centre the symbol (76% / 82% of width) on a
   true square with 22% corner radius — the board's icon tile is slightly
   rectangular, so vertical whitespace is a little larger than on the board.
5. `reference-extraction.png` shows the **raster alpha masks themselves**
   (primary on cream, ivory on green, lockup on checkerboard, symbol on green)
   as proof of what was traced, before any vector smoothing.

## Verification done

- Every SVG parses as XML; every path bounding box sits inside its viewBox
  (no clipping). Wordmark viewBox 799.55×125.78, lockup 799.71×180.28,
  symbol 134.10×64.74, avatar/favicon 100×100.
- Trace fidelity vs the source mask (intersection-over-union at source size):
  wordmark 0.97, symbol 0.90 (lower because the symbol source is only 130×60 px,
  so a sub-pixel edge shift weighs more; visually it matches the icon).
- All PNGs inspected visually at full size and in contact sheets: no clipping,
  no edge artefacts, TM and tagline legible, counters open, favicon-16 still
  reads as the vn mark (fine detail is inherently lost at 16 px).

## Honest limits

- **Paths are polygons, not Bézier curves.** Straight segments at the traced
  density look smooth at normal sizes, but at very large display sizes
  (roughly above 1600 px wide for the wordmark, above ~600 px for the symbol)
  slight faceting on curves — most visible on the droplet tip and symbol leaves —
  can be seen on close inspection. A designer redrawing with Bézier handles, or a
  higher-resolution source board, would remove this.
- **Source resolution is the ceiling.** The wordmark was traced from 792 px of
  width and the symbol from 130 px. Any wobble or asymmetry in the board render
  itself is preserved, not corrected — that is deliberate, per "extract faithfully,
  do not redesign". If Charles later wants optical cleanup (perfectly round i dot,
  even stroke widths), that is a separate, approved redraw.
- **Tagline and TM are thin** (≈2 px strokes on the board). They trace cleanly but
  will soften first if the lockup is printed very small; use the plain wordmark
  below ~120 px wide.
- **™ is reproduced as supplied. Trademark status has not been verified** — no
  search or registration was done. Do not treat its presence as a legal claim
  until Charles confirms registration/filing.
- Colours are the palette hex values Charles specified, not sampled board pixels
  (the board's greens are darker/gradient). Ivory assets on a white background
  will be near-invisible by design; use primary or black there.

## Files

`brand/official/` — master set:
wordmark ivory/primary/black/reversed/header (SVG + PNG 1600 + PNG 800),
lockup-with-tagline primary and ivory (SVG + PNG 1600 + PNG 800),
symbol primary and ivory (SVG + PNG 800), avatar 512 PNG (+SVG),
favicon SVG + 16/32/64 PNG, `reference-extraction.png`, this file.

`app/public/brand/` — website-ready copies:
`waivnest-wordmark.svg` (primary), `waivnest-wordmark-ivory.svg`,
`waivnest-symbol.svg` (primary), `favicon.svg`, `favicon-32.png`,
`og-image.png` (1200×630, ivory lockup with gold dots centred on `#183D35`).
No app source code was edited; wiring these into the site is a separate step.
