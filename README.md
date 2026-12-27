<p><img src="app/public/brand/waivnest-wordmark.svg" alt="Waivnest" width="220"></p>

**Waivnest pays a shelter pet's adoption fee, and only when the pet goes home.**

[Open the site](https://waivnest.vercel.app) · [How it is built](docs/HOW-IT-IS-BUILT.md) · [Notebook](notebook/waivnest.ipynb) · [Payments](docs/PAYMENTS.md) · [Security](docs/SECURITY.md)

![The home page: a ginger cat beside the words Pay a shelter pet's adoption fee, with a price tag hanging in front](docs/screenshots/1-home.png)

A donor gives to a fund. The fund promises to pay the fee of a pet that is likely to be left waiting. When the pet is adopted, the rescuer is paid. If nobody adopts it in 30 days, the promise ends and the same money covers another pet.

A rescuer who has a payment page of their own can be paid without the fund. A donor promises the fee, pays nothing until the pet has been home for 14 days, and then pays the rescuer directly. Waivnest never holds that money.

Some promises are never called on, so a fund can safely cover more pets than it has cash for. How many more depends on each pet's chance of a home within 30 days. That is what the model predicts.

Made for the [PetFinder.my - AI Fur Good](https://www.kaggle.com/competitions/petfinder-ai-fur-good) competition. It is not run by PetFinder.my.

## Try it in two minutes

1. Open [the pets](https://waivnest.vercel.app/pets), pick one with a fee on its tag, and press the button that covers its fee.
2. Press **Continue to payment**, then pay in test money. No card is asked for.
3. On the receipt, play an ending. The pet is adopted and the rescuer is paid, or 30 days pass and the money moves on.
4. Do the same with [Luna](https://waivnest.vercel.app/pets/luna). Her example rescuer is paid directly, so you make a promise and pay only after she is home. A real pet adds two steps that an example skips: the donor answers a message first, and the payment waits 14 days.
5. Open the [ledger](https://waivnest.vercel.app/ledger) and press **Check every line**.
6. Enter a pet of your own on [Estimate a pet's wait](https://waivnest.vercel.app/estimate).

The example pets are shared by everyone. An adopted one comes back after 10 minutes, and a cover left open ends after 2 hours, so there is always one to try.

| | |
|---|---|
| ![Pet page](docs/screenshots/2-pet.png) | ![Receipt after the adoption](docs/screenshots/3-receipt.png) |
| ![How far the fund can stretch](docs/screenshots/4-fund.png) | ![Ledger with every line checked](docs/screenshots/5-ledger.png) |

## What is real today

| | |
|---|---|
| Working | Gifts, promises, covers, adoptions confirmed by both sides, payouts, refunds, receipts, ledger, rescuer accounts, listings with photos, fund desk with checks of rescuers, adoptions and payments, estimates |
| Real money, needs a rescuer | A donor pays a real pet's fee on the rescuer's own payment page. It works for any rescuer whose page has been checked. No real rescuer has joined yet |
| Test only | The pets on the site are made-up examples, and the fund holds test money |
| Ready, not switched on | Real money in the fund, through Stripe. It needs a Stripe account owned by the organisation that holds the fund. See [Payments](docs/PAYMENTS.md) |
| Ready, needs a mailbox | Emails about new requests and promises, and a link for a lost password. They start when the owner adds a mailbox. See [How it is built](docs/HOW-IT-IS-BUILT.md#email) |
| Not done yet | The model is trained on practice data that we generated, so its scores say nothing about real pets. Running the [notebook](notebook/README.md) on Kaggle with the competition data replaces it |
| Not included | Text messages sent by the site, automatic bank transfers to rescuers, any way to make a donor keep a promise |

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
| `npm test` | Money rules, payments, the safety checks, email, and the match between the notebook and the website, on a real Postgres |
| `npm run test:e2e` | Opens the running site in a browser: every page in light and dark for accessibility, layout from 320 to 1440 pixels, dead links, then a donor, a rescuer, an adopter and the fund desk, then attacks from outside |
| `node e2e/mail.mjs` | Confirms an email and sets a new password by link, with a small mailbox on your own computer. The file says how to start the site for it |
| `npm run lint` and `npm run typecheck` | Code checks |

`npm test` clears the tables of the database it uses, so give it one of its own, such as `DATABASE_URL=postgres://localhost/waivnest_test`. It refuses a database without "test" in its name. The browser checks need the address of a Chromium program in `CHROMIUM`.

## What is in here

```
app/        the website: pages, fund, payments, database, tests
notebook/   the model, from raw listings to the file the website reads
docs/       how it is built, design, payments, security, writeup, demo script, photos
```

## Licence and credit

Code: [MIT](LICENSE). Documents: [CC BY 4.0](docs/LICENSE.md). Photos: [Pexels](docs/PHOTOS.md). Typeface: Schibsted Grotesk, SIL Open Font License. Competition data: PetFinder.my. None of it is in this repository.
