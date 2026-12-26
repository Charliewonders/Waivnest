# How it is built

One Next.js app and one Postgres database. No other service is needed for the test site.

```mermaid
flowchart LR
  D[Donor] --> S[Website]
  R[Rescuer] --> S
  A[Adopter] --> S
  S --> P[(Postgres)]
  D --> C[Stripe page of the fund holder]
  C -- signed message --> S
  D -. after the adoption .-> Y[Rescuer's own payment page]
  N[Kaggle notebook] -- model.json --> S
```

| Part | Where |
|---|---|
| Pages | `app/src/app` |
| Money, covers, adoptions, payouts | `app/src/lib/service.ts` |
| Fees paid straight to the rescuer | `app/src/lib/promises.ts` |
| How much the fund may promise | `app/src/lib/fund.ts` |
| Predictions | `app/src/lib/model.ts` with `model.json` from the notebook |
| Payments | `app/src/lib/payments.ts` |
| Public ledger | `app/src/lib/ledger.ts` |
| Database | `app/db/migrations` |

## The life of a gift

1. **Gift.** A gift counts only after Stripe's signed message, or in the test checkout after the button. The amount and currency must match what was asked for. The same message twice changes nothing.
2. **Cover.** The fund opens covers for the pets that donors chose, then for those most likely to still be waiting after 100 days. Money given for a pet by name backs that pet alone and is kept for it for 30 days while others give the rest. A pet whose whole fee is given by name always gets its cover. A cover lasts 30 days and is worth the fee, up to RM 350. One rescuer can have three from shared money at a time.
3. **Adoption.** The rescuer chooses a home. Then the rescuer and the adopter both confirm.
4. **Payout.** The fee is paid from the gifts, those for that pet first, then the oldest. With real money there is a 14-day wait first. The donor's receipt shows which adoption the gift paid for.
5. **No adoption.** The cover ends and the money covers another pet. If a home has been chosen but not confirmed, the cover gets 14 more days, once.

## The life of a promise

A pet whose rescuer has a checked payment page is left out of the fund. Its fee goes through these states: **open** (promised, nothing owed), **due** (both sides confirmed the adoption), **sent** (the donor says it is paid), **kept** (the rescuer says it arrived). It can also be **missed** (not paid in 7 days, still payable) or **ended** (no adoption, taken back, or the pet came back). Each change is a line in the ledger, marked live for real pets, and none of them changes what the fund holds.

Every change to money runs inside one database transaction with one lock, so two people can never spend the same ringgit.

## How much the fund may promise

Each cover has a chance of being used. The fund uses the chance with the fee already covered, which is higher than the one for the listing as it stands. From all of them the fund works out every total it might have to pay and how likely each one is. A cover from shared money opens only if that money would be enough 99 times in 100, after two safety margins: every chance is raised by a tenth, and one month in five is treated as unusually busy. It never promises more than twice what it holds.

With real payments on, the fund promises no more than it holds until the model has been trained on real PetFinder.my listings. The code enforces this in `app/src/lib/env.ts`.

## The public ledger

Each line holds a SHA-256 hash of itself and the line before it. The database refuses to change or delete a line. The [ledger page](https://waivnest.vercel.app/ledger) recalculates every line in the visitor's own browser. This shows that lines were not altered one by one. It does not stop somebody with full control of the database from replacing the whole ledger, so save the last hash if you want to check later.

## Where it runs

The site runs on Vercel and the database on Supabase, both on free plans in Singapore, close to Malaysia. A push to `main` puts a new version live.

To host your own copy:

1. Create a Supabase project and run `npm run db:migrate` against it, then `app/db/hosted-role.sql`. The second file makes the website's own database role.
2. In `app/db/functions/keys.ts`, set your Vercel team and project, and deploy it as an Edge Function named `keys` with its own sign-in check, so without Supabase's token check.
3. On Vercel, set the root folder to `app` and add `DATABASE_URL` (the transaction pooler address with the role `waivnest_app` and no password), `KEYS_URL` (the address of the function) and `SITE_URL`.

On any other host, leave `KEYS_URL` out and set `DATABASE_URL` with its password, `APP_SECRET` and `CRON_SECRET`.
