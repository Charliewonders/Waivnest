# Waivnest: adoption fees that are paid only when a pet goes home

## The problem

An adoption fee pays for the vaccine, the neutering and the food that a rescuer has already bought. SPCA Selangor lists RM 280 for a cat and RM 350 for a dog. When the fee is dropped, the rescuer loses that money.

A donor who pays it in advance pays whether or not the pet is ever adopted.

## The idea

Waivnest pays a fee only when the adoption happens.

A gift goes into a fund. The fund opens a **cover** for one pet: a promise to pay its fee, up to RM 350, if it is adopted in the next 30 days. The adopter and the rescuer both confirm the adoption, and then the rescuer is paid. If the pet is not adopted, the promise ends and the same ringgit covers another pet.

The donor's receipt names the pet that went home with their money. Every gift, cover and payout is a line in a public ledger that anyone can check in their own browser.

A shelter with its own donation page needs no fund. The donor promises today and pays the shelter 14 days after the adoption. That works with real money now.

**What we do not claim.** We looked for proof that a pet without a fee goes home sooner. The listings do not show it. So Waivnest promises two things that hold either way: a rescuer is paid back for care already given, and a donor's money is spent only when a pet goes home.

## Why it needs a model

Many covers are never used, because the pet is not adopted in time. So a fund can promise more than it holds. If it promises too much, a rescuer is not paid. The safe amount depends on one number for each pet: the chance of a home within 30 days.

The usual way to use `AdoptionSpeed` is to rank pets. We do that to choose who is covered first. But money depends on the chance itself: if the model says 40%, about 40 in 100 such pets should go home.

## The data work

**Two questions.** Adopted within 30 days, and still waiting after 100 days.

**Tested on new rescuers.** One rescuer's pets always stay on one side of every split.

**Facts a rescuer has on day one.** Kind, age, size, coat, health, vaccination, fee, photos and length of the story. Two rules hold: a higher fee may not raise the chance, and more photos may not lower it.

**A choice made by rule.** We compare the average, a logistic regression and boosted trees. The one with the lowest log loss on unseen rescuers runs on the website. On the 14,993 real listings, boosted trees won both questions. Given one pet adopted within 30 days and one that was not, the model picks the right one 67% of the time (95% range 66% to 69%). For still waiting after 100 days it is 72% (70% to 73%).

**Chances that can be trusted.** Scores are corrected on other rescuers' pets and checked in ten groups. The average gap between the chance given and what happened is 0.8 points.

**What a fee does.** We compare like with like (doubly robust). Among 14,988 comparable pets, those without a fee were adopted within 30 days 2.0 points more often, but the 95% range runs from 2.0 points less to 5.8 points more. Zero is inside it, so the site makes no claim and runs a trial.

**The fund, tested.** For any set of covers we work out the exact spread of what the fund may have to pay, and hold enough for 99 months in 100. The fund also plans for more adoptions than the listings suggest, with two safety margins. In 400 simulated months on listings the model had not trained on, the fund promised RM 1.26 of fees for each ringgit held and ran short in 2 of them, which is 0.5%. It spent RM 111 for each covered pet that went home. Paying every fee in advance spent RM 243. That is what a gift pays for, not the price of causing an adoption.

The website runs the trained model directly, and a test checks that it answers as the notebook does.

## The product

**For a donor:** choose a pet or let the fund choose, give all or part of the fee, or promise it, and get a private page that updates when the pet goes home.

**For a rescuer:** list a pet with up to five photos, see its chance and what goes with a better one, choose a home, confirm, and be paid the fee.

**For an adopter:** ask for a pet without an account. A private page says whether the fee is covered.

**For the fund holder:** a desk to check rescuers, listings and adoptions, settle payment disputes, and record payouts.

## A public trial

Does a promised fee bring an adoption sooner? The site can test it in public. A rescuer enters two similar pets. A donor promises one fee for the two. The ledger names a public random number that is not out yet, from the free service drand. Seconds later it comes out and picks the pet.

After 30 days we compare the two. The plan is fixed: the first 200 pairs count, whatever happens to them, and the answer is read once. That can find a large effect, about 14 points, or rule one out. An effect as small as the listings allow, 6 points at most, would need over 1,000 pairs. Any visitor can repeat every draw in the browser. No real pair has entered yet, and example pets never count.

## Real money

**Paid directly.** A rescuer adds their own payment page, and a person checks who they are. The donor promises and confirms from their own phone or email. The pet goes home, 14 days pass, the donor pays there, and the rescuer confirms. Waivnest never holds the money. A donor can break a promise, so the ledger also shows the promises that were not kept. No real rescuer has joined yet, and the pets on the site are examples.

**Through the fund.** The site has a working test checkout, so judges can try everything without a card. It is also connected to Stripe, with signed messages, refunds, and bank disputes. A live key turns on cards, FPX and GrabPay.

The key has to belong to the organisation that holds the fund, such as PetFinder.my or a registered shelter. We will not collect donations for somebody else. Stripe does not allow it, and Malaysia asks such platforms to register.

With real money, the fund promises no more than it holds until its holder has checked the estimates on recent adoptions, because the listings are years old.

## Cost per 1,000 active users

| | Cost |
|---|---|
| Predictions | RM 0. They run inside the website |
| Hosting and database, free plans | RM 0, for non-commercial use and small traffic |
| Hosting and database, paid plans | US$45 a month in total, or about US$4.50 per 1,000 at 10,000 users a month |
| Stripe, local card or FPX | 3% + RM 1 for each gift |

Waivnest takes no share of a donor's gift or a rescuer's fee. The paid plans start when charging does.

## How Waivnest would earn

Donors and rescuers never pay Waivnest. The plan is that pet brands do.

A brand promises the fees for a number of pets. When one goes home, the brand pays the rescuer the whole fee, then pays Waivnest 10% on top. If a pet does not go home, the brand pays nothing and Waivnest earns nothing.

Example: 100 pets go home at RM 180 each. Rescuers get RM 18,000, Waivnest gets RM 1,800, and the brand pays RM 19,800.

The brand gets a public page and a record anyone can check. It cannot choose adopters or see their details.

This is a plan. No brand has joined, and nothing is charged today. The PetFinder.my listings are for non-commercial use, so charging waits for permission or a model trained on other data.

## How PetFinder.my could use it

PetFinder.my has the listings, the rescuers and the adoption records. It could invite rescuers to enter pairs, and reach numbers we cannot.

## Limits

- The listings are old, and the model does not see temper or the photo itself.
- A rescuer and a friend could report a false adoption. A person checks each rescuer, their first paid adoption and every later one with a warning sign. Money waits 14 days and stops at RM 350 for one pet. A small loss is still possible.
- A low chance says nothing about how good a companion a pet would be.

**Site:** https://waivnest.vercel.app
**Code:** https://github.com/Charliewonders/Waivnest

Data credit: PetFinder.my. Text: CC BY 4.0.
