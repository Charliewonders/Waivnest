# Security

## What is in place

| Risk | What stops it |
|---|---|
| Fake payments | Only Stripe's signed messages count. Amount, currency and session must match the gift. |
| Paying twice | One lock around every money change, and database rules for one open cover per pet and one payout per cover. |
| A rescuer who is not who they say | Before a payment page is approved, or the fund pays anyone, a person at the desk has to write down what shows who the rescuer is, what they looked at and how they reached them. The site refuses both without it. These notes can only be added to. |
| A false payment page | Donors see a rescuer's payment page only after a person has checked it. The approval counts only for the exact address that was on the checker's screen, any change hides it again, and the desk can take a page down at once. Only full https addresses are taken, and known short links are refused. |
| A false adoption | The adopter and the rescuer both confirm it. The money waits 14 days, in the fund and for fees paid straight to the rescuer. A person at the desk has to accept each rescuer's first paid adoption, and every one with a warning sign: the adopter's contact matches the rescuer's or the donor's, the same person has adopted there before, or both sides used the same internet address. Until the money has moved, the adopter can say that the pet is not there, and that alone stops it. |
| A large loss | One fee is RM 350 at most, by gift or by promise. One rescuer can have three real promises running. |
| A promise made as a joke | A promise for a real pet counts only after the donor has opened a link sent to the phone or email they gave. Until then it holds no pet, stops no other donor and is not in the ledger. It is dropped after 3 days, and one visitor can have only one waiting for each pet. |
| A donor who only says they paid | A real payment needs the number on the donor's receipt, and counts when the rescuer says it arrived. Example pets never count as real. |
| A rescuer who says the money never arrived | The donor can ask the desk to look, and a rescuer who stays silent for 7 days is sent there too. New promises to that rescuer stop until a person has compared the receipt with the account. A rescuer who is wrong twice loses the payment page, also when they give in only after the desk was asked. |
| Finding out who has an account | The sign-up form, the sign-in form and the password email answer the same for an email that is in use and one that is not, and take the same time. Two accounts may share an email, and only the one that opens the link in its mailbox is confirmed. |
| Seeing other people's pets or requests | Every query on the rescuer desk is tied to the signed-in account. |
| Stolen passwords | Stored with scrypt. Sessions are stored as hashes, last 14 days, and end when the password is reset. |
| Guessing | Limits per visitor and per account. The visitor's address is stored only as a keyed hash. |
| A made-up visitor address | On Vercel only Vercel's own header is read. On another host `x-forwarded-for` is ignored until `TRUSTED_PROXIES` says how many of your own proxies stand in front, and then only the part they wrote is read. |
| A lost password and recovery code | With a mailbox set up, a link by email sets a new password. It works once, for one hour. |
| Keeping somebody from their own emails | An email that is asked for by typing an address counts against the visitor who asks, 6 a day for one address and 20 in all, and never against the address. So a stranger who types yours cannot use up your links. A second password link within 5 minutes is not sent, because the first is already in the mailbox and works. Password links, emails people ask for and news each have their own share of the day. |
| Wearing the site out with photo requests | A photo is kept by the content network for ten minutes. One visitor can ask our server for 300 a minute, far above what a person browsing needs. Made-up additions to a photo's address are refused before the database is asked. |
| Script injection | A strict content policy with a new one-time code for each page. No script from another site. |
| Harmful uploads | Only JPG, PNG and WebP, decoded and redrawn on the server. Location data is removed. |
| Forms sent from other sites | Next.js origin check and same-site cookies. |
| A stolen database password | None is stored with the website. Vercel signs a short-lived token that names the running project, and the database gives the password only to that project's live version. The website's database role cannot change tables or edit the ledger. |
| A trial draw that is steered | The ledger names the deciding random number at least 12 seconds before it comes out. The number is made by drand, a public service run by independent organisations, and the server refuses one that does not match its signature's fingerprint. After that the database refuses to change or delete the pair. The trial page repeats every draw in the visitor's browser with numbers fetched from drand itself. |
| A trial result that is bent | A pair cannot leave once its draw is fixed, and it counts whatever happens to it. Neither listing can change for 30 days. A person at the desk checks every adoption in the trial, of the picked pet and the other one alike. A rescuer gives one answer about each pet, which goes into the ledger and cannot be changed. Example pets cannot enter. The number of pairs and the test were fixed before the first draw. |
| Public database access | Tables sit in their own schema with row level security on and no public rights. |

`app/tests/safety.test.ts` has a test for each of these. `npm run test:e2e` tries many of them from outside, in `app/e2e/security.mjs`.

## What is left

- **Email needs a mailbox.** The site can send new requests, promises and password links by email, but only after the owner has put in the address and app password of a mailbox, as [How it is built](HOW-IT-IS-BUILT.md#email) describes. Until then a rescuer who loses both the password and the recovery code has to write to the desk, and new requests show only on the desk.
- **Somebody with many internet addresses can still be a nuisance.** They could fill a mailbox with emails nobody asked for, or use up a day's share of password links for everyone. The recovery code works without email. People behind one shared connection also share its limits.
- **Two people who lie together can still get past us.** A rescuer and a friend with different phones, addresses and contacts can confirm a false adoption, and after the first one a careful pair may show no warning sign. The wait, the limit of RM 350, the three open promises and the person at the desk keep the loss small. They do not make it impossible.
- **A person decides a payment dispute.** A donor who pays again after a "not received" may have paid twice. The site warns against it and keeps every receipt number, but cannot return money. The software collects the receipt number and both answers. It cannot see a bank account, so the decision is as good as the check.
- **An answered link shows that a contact works, not who the person is.** It also cannot make a donor pay.
- **If the rescuer sends the link, the rescuer has seen it.** That is so for every phone number, and for emails while no mailbox is set up. A dishonest rescuer could press it for the donor and hold up their own pet. They gain nothing by it, because the money still needs the donor.
- **A rescuer can report a home for a trial pet that was not adopted here.** It moves no money, but it could bend the result. We ask about both pets in one message, and show for each group how many homes rest on the rescuer's word and how many pets we did not hear about. The answers are in the ledger and the download.
- **The time on a ledger line is ours.** A donor sees the number's name before it comes out, so they can tell if we changed it. Somebody who looks later has to trust the time, or an older copy of the ledger. The server checks the number's fingerprint and not the full signature of drand. The browser check covers that by asking drand itself.
- **No outside company has tested the site yet.** The checks above are our own.

## Reporting a problem

Write through the [Help page](https://waivnest.vercel.app/help#message), which only the fund team can read. Please do not open a public issue.
