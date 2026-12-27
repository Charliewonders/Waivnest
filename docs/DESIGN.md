# Design notes

**The idea.** A price tag that turns into a name tag. It hangs in the hero, swings with the pointer and turns over from "RM 280 to adopt" to "Oyen goes home". With reduced motion it hangs still. Without WebGL a flat tag takes its place.

**The same tag draws.** On the trial page one tag hangs between two pets. It swings while a random number is on its way, and comes to rest on the pet that is picked.

**Colour has a job.** Rose means a fee is still needed. Green means it is covered. Red means an error or a shortfall. The main button takes the strongest colour of the theme. Charts, steps and everything else are neutral.

**One typeface, five sizes.** Schibsted Grotesk at 14, 17 and 22 pixels, and two heading sizes that grow with the screen.

**Icons.** Drawn for this site on one 24-pixel grid with one line weight. The drop in the logo appears in the search, contact, dog and cat icons.

**Studied before designing.** Kiva's loan list (kiva.org) for how one person's need sits beside an amount, and Battersea's dog gallery (battersea.org.uk) for how much a pet card can leave out.

## Rules every page follows

- No gradients, glows, emoji, magic-star icons, live dots, small headings above headings, coloured side borders or pop-ups inside pop-ups.
- Real photos only. Each one starts as a blurred copy of itself in its own space, so the page never jumps.
- One main button on a screen. Everything else is quieter.
- One left edge and one width for every page. `npm run test:e2e` measures the edge.
- Dates read 27 Dec 2026. Money reads RM 1,250.50, and amounts in lists and tables stand on the right.
- A row that opens something lights up across its full width.
- Floating parts have a soft neutral shadow and no border.
- Contact and back to top float beside the page on a wide screen. Below 1200 pixels they become a bar under it, so they never cover words.
- Numbers come from the database, the notebook or a linked source.

## How it behaves

- **Buttons** shrink a little when pressed. They show the work and the result in place, "Saving" and then "Saved", without changing size.
- **Fields** are checked when somebody leaves them, with the same rules as the server. A tick shows when one is right. A line is kept free below each field, so a message moves nothing.
- **Any format works.** 012-345 6789 becomes +60 12 345 6789, and RM 50,00 becomes 50. Recovery codes work with or without dashes. Long codes are split into groups of four.
- **Undo or ask.** Removing a listing and marking a message as answered happen at once and can be undone. Anything that moves money, writes to the ledger or tells somebody else asks first.
- **Motion** starts fast and ends slowly. Choosing, paying and the receipt slide forward, and going back slides the other way. With reduced motion nothing slides.
- **Corner buttons** can be pressed at the very edge of the screen. The end of the search results fades to show that there is more.

Not used, because nothing here is dragged and no screen is crowded: snapping into place, and a cursor that grows when shaken.
