# Security

## What is in place

| Risk | What stops it |
|---|---|
| Fake payments | Only Stripe's signed messages count. Amount, currency and session must match the gift. |
| Paying twice | One lock around every money change, and database rules for one open cover per pet and one payout per cover. |
| A false payment page | Donors see a rescuer's payment page only after a person has checked it. The approval counts only for the exact address that was on the checker's screen, any change hides it again, and the desk can take a page down at once. Only full https addresses are taken, and known short links are refused. |
| A donor who only says they paid | A promise counts as paid when the rescuer says the money arrived. Example pets never count as real. |
| Seeing other people's pets or requests | Every query on the rescuer desk is tied to the signed-in account. |
| Stolen passwords | Stored with scrypt. Sessions are stored as hashes, last 14 days, and end when the password is reset. |
| Guessing | Limits per visitor and per account. The visitor's address is stored only as a keyed hash. |
| Script injection | A strict content policy with a new one-time code for each page. No script from another site. |
| Harmful uploads | Only JPG, PNG and WebP, decoded and redrawn on the server. Location data is removed. |
| Forms sent from other sites | Next.js origin check and same-site cookies. |
| A stolen database password | None is stored with the website. Vercel signs a short-lived token that names the running project, and the database gives the password only to that project's live version. The website's database role cannot change tables or edit the ledger. |
| Public database access | Tables sit in their own schema with row level security on and no public rights. |

`npm run test:e2e` tries many of these from outside, in `app/e2e/security.mjs`.

## What is left

- There is no email yet, so a rescuer who loses both the password and the recovery code needs the fund holder's help. No email also means that new requests show only on the desk.
- A dishonest rescuer could confirm a false adoption with a friend. New listings are checked by a person. In the fund, payouts wait 14 days, covers stop at RM 350, and one rescuer can have three from shared money. Real money in the fund also needs an identity check of each rescuer before the first payout.
- For fees paid straight to the rescuer there is no waiting period and no RM 350 limit, because Waivnest holds no money. The donor chooses whether to pay and can ask for proof first. A rescuer can have three real promises that are not settled. The person at the desk has to check who the rescuer is before approving the payment page. The software cannot do that.
- A donor's phone number or email is not verified, so a promise can be a joke. The rescuer is asked to write to the donor at once and can close the promise. One contact can hold three.
- A rescuer could say that money never arrived. The donor has the reference and their own payment receipt.
- The sign-up form says when an email already has an account. It is limited to six tries an hour.
- Limits by visitor rely on the address given by Vercel. On other hosts, set the proxy so that visitors cannot send their own `x-forwarded-for`.

## Reporting a problem

Write through the [Help page](https://waivnest.vercel.app/help#message), which only the fund team can read. Please do not open a public issue.
