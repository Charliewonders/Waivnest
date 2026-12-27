# Payments

A pet's fee can be paid in two ways. The rescuer decides which.

| | Promise for one pet | Gift to the fund |
|---|---|---|
| Donor pays | 14 to 21 days after the pet goes home | On the day |
| Most for one pet | RM 350 | RM 350 |
| Paid to | The rescuer, on the rescuer's own payment page | The organisation that holds the fund |
| Real money | Yes, as soon as a real rescuer joins and the page is checked | Test money until an organisation holds the fund |
| Account needed | The rescuer's own | The fund holder's Stripe account |
| Main weakness | A donor may not keep the promise | Somebody has to hold the money |

## Paid straight to the rescuer

1. The rescuer opens **Your pets > Payment page** and enters the address of their own donation page or payment link, and the name a donor will see on it.
2. The fund desk checks it at `/admin`. Ask the rescuer through a contact you found yourself, such as the number on their official site, and compare the name with their registration. The desk asks what you looked at and how you reached them, and does not approve a page without it. Donors never see an unchecked page, and a changed page is hidden until it is checked again. The approval counts only for the exact address and name on your screen. **Take down** removes a page at any time, and everyone who has not paid yet owes nothing.
3. A donor promises the fee of one pet, up to RM 350, and gets a private page. The rescuer's desk has a button that writes a message to the donor, by WhatsApp or email, with a link. The promise starts when the donor opens the link and confirms. If a mailbox is set up and the donor gave an email, the site sends the link itself. Nothing is paid.
4. The rescuer and the adopter both confirm the adoption. Then nobody pays for 14 days. If the pet comes back, the promise ends. The desk has to accept the rescuer's first paid adoption, and every later one with a warning sign, under **Adoptions to check**.
5. After the wait the donor's page shows the payment page, the amount and the reference. The donor pays there and enters the number on the receipt.
6. The rescuer marks the money as received, and the public ledger shows it as real money. If it is not paid in 7 days, the ledger says that too.
7. If the rescuer says it did not arrive, the donor can ask for a check. If the rescuer says nothing for 7 days, it goes to the desk by itself. Under **Payments to decide**, ask the donor for the receipt and the rescuer for the account page of that day, compare them and decide.

If the pet is not adopted in 30 days, the promise ends and nobody owes anything. If a home has been chosen but not confirmed, it gets 14 more days, once.

Nobody is charged automatically: the donor decides to pay. One rescuer can have three real promises running, and none can be added while a payment is being looked into. A rescuer who was wrong twice about money not arriving loses the payment page. [Security](SECURITY.md) lists what these checks cannot stop.

Waivnest does not collect, hold or pass on this money, and it cannot refund it. In Malaysia, a site that only links to a charity's own page is [a grey zone](https://www.rajahtannasia.com/?p=179672) under the guidelines for social fundraising platforms, so ask a lawyer there before promoting it widely. A rescuer who asks the public for donations also needs to be allowed to.

A rescuer without a page can make one with a payment company that serves Malaysia, such as HitPay, Billplz, toyyibPay or Stripe. Each has its own checks and fees.

## The fund

The key decides how a gift to the fund is paid.

| `STRIPE_SECRET_KEY` | What a donor sees | Money |
|---|---|---|
| empty | A test checkout on the site. No card is asked for. | None |
| starts `sk_test_` | Stripe's own payment page in test mode | None |
| starts `sk_live_` | Stripe's own payment page | Real |

A database that has held test gifts refuses real ones, and the other way round. Example pets never show in real mode. The fund never covers a pet whose rescuer is paid directly, and test money never covers a real listing that is open to everyone.

### Who has to own the Stripe account

**The organisation that holds the fund and pays the fees**, such as PetFinder.my or a registered shelter. Money then goes straight from the donor to that organisation, and Waivnest never touches it.

An outside person cannot collect it for them. Stripe does not allow [accepting donations on behalf of someone else](https://support.stripe.com/questions/requirements-for-accepting-tips-or-donations), and Malaysian rules ask [social fundraising platforms to register](https://www.rajahtannasia.com/?p=179672).

### Turning on real money

1. The fund holder opens a Stripe account in Malaysia and turns on cards, FPX and GrabPay under **Settings > Payment methods**.
2. Under **Developers > Webhooks**, add the endpoint `https://YOUR-SITE/api/stripe` with these events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`, `charge.dispute.funds_withdrawn`.
3. Create an empty database and run `npm run db:migrate`. Do not run `db:seed`. Rescuers, real promises and the ledger stay behind in the old database, so let the open promises settle first.
4. Set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `FUND_HOLDER_NAME`, `FUND_HOLDER_REGISTRATION` and `SITE_URL` in the hosting settings. The site refuses to start real payments if one of the first three is missing.
5. Give RM 20, check the ledger, then refund it in Stripe and check the ledger again.

### Paying rescuers from the fund

Before the fund covers a rescuer's pets, record who the rescuer is under **Rescuers to check**. A payout can be recorded after 14 days, and only if the adoption is not waiting under **Adoptions to check**.

The fund holder sends each fee by bank transfer and records the bank reference on the fund desk at `/admin`. Waivnest does not send transfers itself.

### Fees

Stripe Malaysia lists 3% + RM 1 for local cards and FPX, 1% more for foreign cards, and 3% for GrabPay (read 25 December 2026). The fund holder pays them. The ledger shows gifts before fees, so the fund holder has to add the fees back for the bank balance to match.
