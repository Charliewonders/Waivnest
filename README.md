<p><img src="app/public/brand/waivnest-wordmark.svg" alt="Waivnest" width="220"></p>

**Waivnest pays a shelter pet's adoption fee, and only when the pet goes home.**

[Open the site](https://waivnest.vercel.app) · [Watch the 3-minute film](https://youtu.be/q9hs42TnyC0) · [How it is built](docs/HOW-IT-IS-BUILT.md) · [Notebook](notebook/waivnest.ipynb) · [Payments](docs/PAYMENTS.md) · [Security](docs/SECURITY.md)

![The home page: a ginger cat beside the words Pay a shelter pet's adoption fee, with a price tag hanging in front](docs/screenshots/1-home.png)

A donor gives to a fund. The fund promises to pay the fee of a pet that is likely to be left waiting. When the pet is adopted, the rescuer is paid. If nobody adopts it in 30 days, the promise ends and the same money covers another pet.

A rescuer who has a payment page of their own can be paid without the fund. A donor promises the fee, pays nothing until the pet has been home for 14 days, and then pays the rescuer directly. Waivnest never holds that money.

Some promises are never called on, so a fund can safely cover more pets than it has cash for. How many more depends on each pet's chance of a home within 30 days. That is what the model predicts, from 14,993 past PetFinder.my listings.

We do not claim that covering a fee gets a pet adopted sooner. We looked for that in the listings and [did not find it](#what-the-data-shows). Waivnest pays a rescuer back for care already given, and spends a donor's money only when a pet goes home.

To test it, the site has a [public trial](https://waivnest.vercel.app/trial). One donor promises one fee for two similar pets, and a public random number that nobody controls picks which pet gets it. Anyone can repeat every draw in their own browser. It has no real pair yet.

Made for the [PetFinder.my - AI Fur Good](https://www.kaggle.com/competitions/petfinder-ai-fur-good) competition. It is not run by PetFinder.my.

## Try it in two minutes

1. Open [the pets](https://waivnest.vercel.app/pets), pick one with a fee on its tag, and press the button that covers its fee.
2. Press **Continue to payment**, then pay in test money. No card is asked for.
3. On the receipt, play an ending. The pet is adopted and the rescuer is paid, or 30 days pass and the money moves on.
4. Do the same with [Luna](https://waivnest.vercel.app/pets/luna). Her example rescuer is paid directly, so you make a promise and pay only after she is home. A real pet adds two steps that an example skips: the donor answers a message first, and the payment waits 14 days.
5. Open the [trial](https://waivnest.vercel.app/trial) and press **Draw between them**.
6. Open the [ledger](https://waivnest.vercel.app/ledger) and press **Check every line**.
7. Enter a pet of your own on [Estimate a pet's wait](https://waivnest.vercel.app/estimate).

The example pets are shared by everyone. An adopted one comes back after 10 minutes, and a cover left open ends after 2 hours, so there is always one to try.

| | |
|---|---|
| ![Pet page](docs/screenshots/2-pet.png) | ![Receipt after the adoption](docs/screenshots/3-receipt.png) |
| ![How far the fund can stretch](docs/screenshots/4-fund.png) | ![Ledger with every line checked](docs/screenshots/5-ledger.png) |
| ![Two example pets on the trial page, with one price tag hanging between them](docs/screenshots/8-trial.png) | ![A promise that is due now that the pet is home](docs/screenshots/7-promise.png) |

## What is real today

| | |
|---|---|
| Working | Gifts, promises, covers, adoptions confirmed by both sides, payouts, refunds, receipts, ledger, rescuer accounts, listings with photos, fund desk with checks of rescuers, adoptions and payments, estimates from a model trained on the competition's real listings |
| Real money, needs a rescuer | A donor pays a real pet's fee on the rescuer's own payment page. It works for any rescuer whose page has been checked. No real rescuer has joined yet |
| Works, needs two real pets | The trial. The draw, the records and the comparison are built and tested. The page shows no result until a real rescuer enters a pair. Example pets never count in it |
| Test only | The pets on the site are made-up examples, and the fund holds test money |
| Ready, not switched on | Real money in the fund, through Stripe. It needs a Stripe account owned by the organisation that holds the fund. See [Payments](docs/PAYMENTS.md) |
| Ready, needs a mailbox | Emails about new requests and promises, and a link for a lost password. They start when the owner adds a mailbox. See [How it is built](docs/HOW-IT-IS-BUILT.md#email) |
| Planned, not built | Pet brands that cover fees and pay Waivnest for it. No brand has joined. See [How Waivnest would earn](#how-waivnest-would-earn) |
| Not included | Text messages sent by the site, automatic bank transfers to rescuers, any way to make a donor keep a promise |

## What the data shows

Trained on 14,993 PetFinder.my listings on 27 Dec 2026, and tested on rescuers the model had never seen.

| Question | Result |
|---|---|
| Tells apart a pet adopted within 30 days and one that was not | Right 67% of the time (95% range 66% to 69%). A coin toss is 50% |
| Same, for still waiting after 100 days | Right 72% of the time (70% to 73%) |
| Gap between the chance given and what happened | 0.8 points on average |
| Fees the fund could promise for each ringgit it held | RM 1.26, in a test of 400 months |
| Months in that test when the money ran short | 2, or 0.5%. The limit we set is 1% |
| Spent for each pet that went home | RM 111 when fees are paid after the adoption, RM 243 when every fee is paid in advance |
| **Do pets without a fee go home sooner?** | **Not shown.** The gap is 2 points, and the true value could be anywhere from 2 points worse to 6 points better |

The last line matters most. It means nobody should give because they think it speeds up an adoption. Only a trial that covers some pets and not others, picked at random, could show that. The site has [one](https://waivnest.vercel.app/trial), with its plan fixed in advance: 200 pairs, one answer. That is enough to find a large effect, about 14 points, or to rule one out. An effect as small as the listings allow would need more than 1,000 pairs. The charts and the notebook are in [notebook](notebook/README.md).

## How Waivnest would earn

Donors and rescuers never pay Waivnest. The plan is that pet brands do: a brand promises the fees for a number of pets, and when one goes home it pays the rescuer the whole fee, then pays Waivnest 10% on top. If a pet does not go home, the brand pays nothing.

For 100 pets at RM 180 each, rescuers would get RM 18,000 and Waivnest RM 1,800.

This is a plan. No brand has joined, nothing is built and nothing is charged. The competition's listings are for non-commercial use, so charging waits for permission or a model trained on other data. The [writeup](docs/WRITEUP.md#how-waivnest-would-earn) has the details.

## Run it on your computer

You need Node.js 22 or later and Postgres 15 or later.

```bash
git clone https://github.com/Charliewonders/Waivnest.git
cd Waivnest/app
npm ci
cp .env.example .env.local
createdb waivnest
```

Open `.env.local`, set `DATABASE_URL` to your database and `APP_SECRET` to the output of `openssl rand -base64 32`. Then:

```bash
export $(grep -E '^DATABASE_URL=' .env.local)
npm run db:migrate
npm run db:seed
npm run build
npm start
```

`db:seed` adds the example pets. Leave it out on a site that will take real money.

Open http://localhost:3000. To open the fund desk, create an account on the site, then run `npm run admin -- you@example.com` and go to `/admin`.

## Check it

| Command, in `app` | What it does |
|---|---|
| `npm test` | Money rules, payments, the trial and its draw, the safety checks, email, and the match between the notebook and the website, on a real Postgres |
| `npm run test:e2e` | Opens the running site in a browser: every page in light and dark for accessibility, layout from 320 to 1440 pixels, dead links, then a donor, a rescuer, an adopter and the fund desk, then attacks from outside, then the trial from two pets to the result |
| `node e2e/mail.mjs` | Confirms an email and sets a new password by link, with a small mailbox on your own computer. The file says how to start the site for it |
| `node scripts/pictures.mjs` | Takes the pictures on this page again from a fresh local copy. `node scripts/blur.mjs` makes the small blurred copies after a photo is added |
| `npm run lint` and `npm run typecheck` | Code checks |

`npm test` clears the tables of the database it uses, so give it one of its own, such as `DATABASE_URL=postgres://localhost/waivnest_test`. It refuses a database without "test" in its name. The browser checks need the address of a Chromium program in `CHROMIUM`. For the trial they use a stand-in for the public random numbers: run `node e2e/beacon.mjs` and start the site with `BEACON_TEST_HOST=http://localhost:3999`.

## What is in here

```
app/        the website: pages, fund, payments, database, tests
notebook/   the model, from raw listings to the file the website reads
docs/       how it is built, design, payments, security, writeup, film script, photos
```

## Licence and credit

Code: [MIT](LICENSE). Documents: [CC BY 4.0](docs/LICENSE.md). Photos: [Pexels](docs/PHOTOS.md). Typeface: Schibsted Grotesk, SIL Open Font License, with a two-character copy in `app/public/fonts`. The model was trained on competition data from PetFinder.my. No listing, photo or rescuer from it is in this repository.
