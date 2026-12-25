# Payments

The website has three modes. The key decides which.

| `STRIPE_SECRET_KEY` | What a donor sees | Money |
|---|---|---|
| empty | A test checkout on the site. No card is asked for. | None |
| starts `sk_test_` | Stripe's own payment page in test mode | None |
| starts `sk_live_` | Stripe's own payment page | Real |

A database that has held test gifts refuses real ones, and the other way round. Example pets never show in real mode.

## Who has to own the Stripe account

**The organisation that holds the fund and pays the fees**, such as PetFinder.my or a registered shelter. Money then goes straight from the donor to that organisation, and Waivnest never touches it.

An outside person cannot collect it for them. Stripe does not allow [accepting donations on behalf of someone else](https://support.stripe.com/questions/requirements-for-accepting-tips-or-donations), and Malaysian rules ask [social fundraising platforms to register](https://www.rajahtannasia.com/?p=179672).

## Turning on real payments

1. The fund holder opens a Stripe account in Malaysia and turns on cards, FPX and GrabPay under **Settings > Payment methods**.
2. Under **Developers > Webhooks**, add the endpoint `https://YOUR-SITE/api/stripe` with these events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`, `charge.dispute.funds_withdrawn`.
3. Create an empty database and run `npm run db:migrate`. Do not run `db:seed`.
4. Set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `FUND_HOLDER_NAME`, `FUND_HOLDER_REGISTRATION` and `SITE_URL` in the hosting settings. The site refuses to start real payments if one of the first three is missing.
5. Give RM 20, check the ledger, then refund it in Stripe and check the ledger again.

## Paying rescuers

The fund holder sends each fee by bank transfer and records the bank reference on the fund desk at `/admin`. Waivnest does not send transfers itself.

## Fees

Stripe Malaysia lists 3% + RM 1 for local cards and FPX, 1% more for foreign cards, and 3% for GrabPay (read 25 December 2026). The fund holder pays them. The ledger shows gifts before fees, so the fund holder has to add the fees back for the bank balance to match.
