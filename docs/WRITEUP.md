# Waivnest: adoption fees that are paid only when a pet goes home

Draft for the Kaggle writeup. Lines marked **[real data]** wait for the notebook to be run on the competition data. Until then the numbers come from practice data and prove only that the code works.

## The problem

An adoption fee pays for the vaccine, the neutering and the food that a rescuer has already bought. It can also stop an adoption. SPCA Selangor lists RM 280 for a cat and RM 350 for a dog.

Dropping the fee helps. During fee-waived cat events studied by the ASPCA, adoptions rose by half, and the pets stayed in their homes as often as others did ([ASPCApro](https://www.aspcapro.org/resource/research-shows-why-shelters-should-offer-free-cat-adoptions)). But then the rescuer loses the money.

Donors could pay the fee instead. Today a donor who pays in advance pays whether or not the pet is ever adopted, and rarely hears what happened.

## The idea

Waivnest pays a fee only when the adoption happens.

A gift goes into a fund. The fund opens a **cover** for one pet: a promise to pay its fee, up to RM 350, if it is adopted in the next 30 days. The adopter and the rescuer both confirm the adoption, and then the rescuer is paid. If the pet is not adopted, the promise ends and the same ringgit covers another pet.

The donor's receipt names the pet that went home with their money. Every gift, cover and payout is a line in a public ledger that anyone can check in their own browser.

Some shelters already have a donation page. For their pets, a donor makes a promise instead: nothing is paid today, and once the pet has been home for 14 days the donor pays the shelter directly. This needs nobody to hold money, so it works with real money now.

## Why it needs a model

Many covers are never used, because the pet is not adopted in time. So a fund can promise more than it holds. If it promises too much, a rescuer is not paid. The safe amount depends on one number for each pet: the chance of a home within 30 days.

The usual way to use `AdoptionSpeed` is to rank pets by how long they may wait. We do that too, to choose who is covered first. The harder question is whether the chance itself is right, because money depends on it. If the model says 40%, about 40 in 100 such pets should go home.

## The data work

**Two questions.** Adopted within 30 days, and still waiting after 100 days. The edges match the classes in `AdoptionSpeed`.

**Tested on new rescuers.** One rescuer often posts many similar pets. Each rescuer is kept on one side of every split, so the score shows how the model does with rescuers it has never seen.

**Facts a rescuer has on day one.** Kind, age, size, coat, health, vaccination, fee, photos and length of the story. Two rules hold: a higher fee may not raise the chance, and more photos may not lower it.

**A choice made by rule.** We compare the average, a logistic regression and boosted trees. The one with the lowest log loss on unseen rescuers runs on the website. The notebook also checks whether the words of the story add anything. **[real data]**

**Chances that can be trusted.** Scores are corrected on other rescuers' pets and checked in ten groups. On practice data the average gap between the chance given and what happened is 1.5 points. **[real data]**

**What a fee does.** Pets with a fee differ from pets without one, so we compare like with like, with a doubly robust estimate and a test of how strong a hidden trait would have to be to undo it. This is a pattern in old listings, not proof. **[real data]**

**The fund, tested.** For any set of covers we work out the exact spread of what the fund may have to pay, and hold enough for 99 months in 100. A covered pet costs its adopter less, so the fund plans with the higher chance that comes with a covered fee. Two margins make it stricter: every chance is raised by a tenth, and one month in five counts as unusually busy. In 400 simulated months on practice data, the fund covered RM 1.23 of fees for each ringgit held and never ran short. With the effect of covering a fee doubled, it ran short in 1 month. **[real data]**

The trained model is a small file of numbers. The website runs it directly, and a test checks that the website and the notebook give the same answers.

## The product

**For a donor:** choose a pet or let the fund choose, give all or part of the fee, or promise it, and get a private page that updates when the pet goes home.

**For a rescuer:** list a pet with up to five photos, see its chance and what goes with a better one, choose a home, confirm, and be paid the fee.

**For an adopter:** ask for a pet without an account. A private page says whether the fee is covered.

**For the fund holder:** a desk to check rescuers, listings and adoptions, settle payment disputes, and record payouts.

The site works on a phone, in light and dark, from the keyboard and with a screen reader.

## Real money

**Paid directly.** A rescuer adds their own payment page, and a person checks who they are. The donor promises and confirms from their own phone or email. The pet goes home, 14 days pass, the donor pays there, and the rescuer confirms. Waivnest never holds the money. A donor can break a promise, so the ledger shows the promises that were not kept as well as those that were. No real rescuer has joined yet, and the pets on the site are examples.

**Through the fund.** The site has a working test checkout, so judges can try everything without a card. It is also connected to Stripe, with signed messages, refunds, and bank disputes. A live key turns on cards, FPX and GrabPay.

The key has to belong to the organisation that holds the fund, such as PetFinder.my or a registered shelter. We will not collect donations for somebody else. Stripe does not allow it, Malaysia asks such platforms to register, and donors should not have to trust us.

With real money in it, the fund promises no more than it holds until the model has been trained on real listings. The code enforces this.

## Cost per 1,000 active users

| | Cost |
|---|---|
| Predictions | RM 0. They run inside the website |
| Hosting and database, free plans | RM 0, for non-commercial use and small traffic |
| Hosting and database, paid plans | US$45 a month in total, or about US$4.50 per 1,000 at 10,000 users a month |
| Stripe, local card or FPX | 3% + RM 1 for each gift |

If 1% of 1,000 visitors give RM 100, the fund receives RM 1,000, of which RM 40 goes to Stripe. The 1% is an assumption.

Waivnest takes no share. If PetFinder.my ran it, a donor could choose to add a small tip for running costs, shown on its own line.

## How PetFinder.my could use it

PetFinder.my already has the listings, the rescuers and a record of adoptions. A first trial could be small: a RM 5,000 fund and one state for 90 days. Half of the eligible pets, chosen at random, get a cover. That would answer what old listings cannot: whether covering a fee causes more adoptions, and how many.

## Limits

- The records say when a pet was adopted, not why.
- The listings are years old and the model needs recent ones before real money depends on it.
- The model does not see temper or the photo itself.
- Nothing can force a donor to keep a promise.
- A rescuer and a friend could report a false adoption. A person checks each rescuer, their first paid adoption and every later one with a warning sign. Money waits 14 days and stops at RM 350 for one pet. This keeps a loss small but cannot rule it out.
- A low chance is a reason to help a pet first. It says nothing about how good a companion it would be.

**Site:** https://waivnest.vercel.app
**Code:** https://github.com/Charliewonders/Waivnest

Data credit: PetFinder.my. Text: CC BY 4.0.
