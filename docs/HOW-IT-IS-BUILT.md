# How it is built

One Next.js app and one Postgres database. No other service is needed for the test site. The trial reads public random numbers from drand, which is free and needs no account.

```mermaid
flowchart LR
  D[Donor] --> S[Website]
  R[Rescuer] --> S
  A[Adopter] --> S
  S --> P[(Postgres)]
  D --> C[Stripe page of the fund holder]
  C -- signed message --> S
  D -. after the adoption .-> Y[Rescuer's own payment page]
  B[drand random numbers] --> S
  N[Kaggle notebook] -- model.json --> S
```

| Part | Where |
|---|---|
| Pages | `app/src/app` |
| Money, covers, adoptions, payouts | `app/src/lib/service.ts` |
| Fees paid straight to the rescuer | `app/src/lib/promises.ts` |
| The public trial | `trial.ts`, `draw.ts`, `beacon.ts` and `trial-sum.ts` in `app/src/lib`, `app/src/app/trial` |
| Limits, email, accounts | `limits.ts`, `mail.ts` and `auth.ts` in `app/src/lib` |
| How much the fund may promise | `app/src/lib/fund.ts` |
| Predictions | `app/src/lib/model.ts` with `model.json` from the notebook |
| Payments | `app/src/lib/payments.ts` |
| Public ledger | `app/src/lib/ledger.ts` |
| Database | `app/db/migrations` |

## The life of a gift

1. **Gift.** A gift counts only after Stripe's signed message, or in the test checkout after the button. The amount and currency must match what was asked for. The same message twice changes nothing.
2. **Cover.** The fund opens covers for the pets that donors chose, then for those most likely to still be waiting after 100 days. Money given for a pet by name backs that pet alone and is kept for it for 30 days while others give the rest. A pet whose whole fee is given by name always gets its cover. A cover lasts 30 days and is worth the fee, up to RM 350. One rescuer can have three from shared money at a time.
3. **Adoption.** The rescuer chooses a home. Then the rescuer and the adopter both confirm.
4. **Payout.** The fee is paid from the gifts, those for that pet first, then the oldest. With real money there is a 14-day wait first, the desk has to know who the rescuer is, and an adoption that was held has to be accepted. The donor's receipt shows which adoption the gift paid for.
5. **No adoption.** The cover ends and the money covers another pet. If a home has been chosen but not confirmed, the cover gets 14 more days, once.

## The life of a promise

A pet whose rescuer has a checked payment page is left out of the fund. Its fee goes through these states: **new** (waiting for the donor to open the link sent to their contact), **open** (promised, nothing owed), **home** (both sides confirmed the adoption, 14 days of waiting), **due** (7 days to pay), **sent** (the donor gave the number of a receipt), **kept** (the rescuer says it arrived). It can also be **asked** (the two sides disagree or the rescuer is silent, and the desk decides), **missed** (not paid in 7 days, still payable) or **ended** (no adoption, a false one, taken back, or the pet came back). Example pets skip the message and the wait. The ledger has a line when a promise starts, is kept, is missed or ends, marked live for real pets. None of them changes what the fund holds.

## The life of a trial pair

1. **Open.** A rescuer with a checked payment page enters two pets of the same kind whose chances of a home within 30 days are at most 10 points apart. While the pair waits for a donor, neither pet takes another promise, and the rescuer can take the two out.
2. **Sealed.** A donor promises one fee for the two and answers the message. The ledger then names the drand number that will decide, at least 12 seconds before it comes out. From here on the pair cannot leave.
3. **Drawn.** The server fetches the number, checks it, and mixes it with the name of the pair using SHA-256. An even first byte picks the pet whose code comes first in the alphabet, an odd one the other. The promise goes to that pet. The other pet takes no promise for 30 days and can be adopted as usual. If drand cannot be reached, the draw waits and pages still open quickly.
4. **Done.** Both pets are looked at 44 days after the draw. A pet counts as home if it was adopted here within 30 days, a person at the desk has checked the adoption, and it is still there. It also counts if the rescuer says it found a home another way. A pet that is no longer available, or that we hear nothing about, counts as not home. With a mailbox set up, the rescuer is asked about both pets in one message after 30 days and once more 9 days later. Without one, the question shows on the desk only.

The first 200 drawn pairs decide, and the answer is read once. The range is the usual one for matched pairs. `app/src/lib/rules.ts` holds the fixed numbers. The notebook works out what 200 pairs can show. Every pair can be downloaded from `/api/trial`.

Every change to money runs inside one database transaction with one lock, so two people can never spend the same ringgit.

## How much the fund may promise

Each cover has a chance of being used. Past listings do not show that covering a fee brings an adoption sooner. In case it does, the fund counts with the higher of two chances: the one for the listing as it stands, and the one for the same pet with no fee to pay. From all of them the fund works out every total it might have to pay and how likely each one is. A cover from shared money opens only if that money would be enough 99 times in 100, after two safety margins: every chance is raised by a tenth, and one month in five is treated as unusually busy. It never promises more than twice what it holds.

With real money the fund promises no more than it holds. The organisation that holds the fund can turn the stretch on with `FUND_STRETCH=on`, and should do that only once the estimates have been checked on recent adoptions, because the listings behind the model are years old. The code is in `app/src/lib/env.ts`.

## The public ledger

Each line holds a SHA-256 hash of itself and the line before it. The database refuses to change or delete a line. The [ledger page](https://waivnest.vercel.app/ledger) recalculates every line in the visitor's own browser. This shows that lines were not altered one by one. It does not stop somebody with full control of the database from replacing the whole ledger, so save the last hash if you want to check later.

## Email

Without a mailbox the site sends no email, and everything else works. To turn it on, set `MAIL_USER` and `MAIL_PASSWORD`. Any mailbox that takes SMTP will do. For a free Gmail address made for the site:

1. In the Google account, turn on 2-Step Verification.
2. Open https://myaccount.google.com/apppasswords and make an app password.
3. On Vercel, under **Settings > Environment Variables**, add `MAIL_USER` (the address) and `MAIL_PASSWORD` (the app password), then deploy again.

The site then writes to rescuers about requests, promises and payments, to donors about their own promise, and to anyone who asks for a new password. It writes to a rescuer or the desk only after they have confirmed their address. It stops at 400 emails a day, below Gmail's limit of 500: 100 links for a new password, 150 emails that somebody asked for by typing an address, and 150 with news, of which 10 at most to one person. When a share is used up, the rest goes out tomorrow, except a password link, which lasts only an hour. Emails wait in the database, go out after the page has answered, and are deleted once sent.

## Where it runs

The site runs on Vercel and the database on Supabase, both on free plans in Singapore, close to Malaysia. A push to `main` puts a new version live.

To host your own copy:

1. Create a Supabase project and run `npm run db:migrate` against it, then `app/db/hosted-role.sql`. The second file makes the website's own database role.
2. In `app/db/functions/keys.ts`, set your Vercel team and project, and deploy it as an Edge Function named `keys` with its own sign-in check, so without Supabase's token check.
3. On Vercel, set the root folder to `app` and add `DATABASE_URL` (the transaction pooler address with the role `waivnest_app` and no password), `KEYS_URL` (the address of the function) and `SITE_URL`.

On any other host, leave `KEYS_URL` out and set `DATABASE_URL` with its password, `APP_SECRET` and `CRON_SECRET`. Set `TRUSTED_PROXIES` to the number of your own proxies in front of the site, or all visitors share one limit.
