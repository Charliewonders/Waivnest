import { env } from './env';
import { rm } from './money';
import { RULES } from './rules';

export const UPDATED = '2026-12-30';
export const FILM = 'https://youtu.be/q9hs42TnyC0';

export const QUESTIONS = [
  { q: 'Is this real money?', a: `${env.live ? `Yes. Gifts go to ${env.fundHolder}, which holds the fund.` : 'Not in the fund yet. It takes test money until an organisation such as PetFinder.my or a registered shelter holds it.'} A promise for a pet that is not an example is real: you pay the rescuer on the rescuer’s own page. Every page says which it is before you give.` },
  { q: 'What is the difference between a gift and a promise?', a: `You pay a gift today, and the fund spends it when a covered pet goes home. You pay a promise ${RULES.payoutHoldDays} days after the pet has gone home, straight to the rescuer. A rescuer whose payment page we have checked takes promises. Every other pet is covered by the fund.` },
  { q: 'What if a donor does not keep a promise?', a: `The rescuer has the donor’s contact and can ask. After ${RULES.promiseDueDays} days the public ledger says that the fee was not paid. A promise counts only after the donor has answered a message, so jokes are rare, but Waivnest cannot make a donor pay. That is why the rescuer and the adopter should agree what happens then.` },
  { q: 'What if the rescuer says that my payment never arrived?', a: `Your promise page has a button to have it looked into. A person compares your receipt number with the rescuer’s account. A rescuer who does not answer within ${RULES.moneyDays} days is asked by us, and one who is wrong ${RULES.maxWrong} times loses the payment page.` },
  { q: 'When is my gift spent?', a: `When a pet with a cover is adopted. Until then it stays in the fund. If the pet is not adopted within ${RULES.coverDays} days, the cover ends and the money can stand behind another pet.` },
  { q: 'Who gets paid?', a: `The rescuer or shelter that cared for the pet. A gift or a promise pays the adoption fee, up to ${rm(RULES.maxCoverSen)}. The adopter pays only what is left of the fee, if anything.` },
  { q: 'How do you know the adoption happened?', a: `Both sides confirm it: the rescuer from their account and the adopter from their private link. When the money is real there is also a wait of ${RULES.payoutHoldDays} days, in case the pet comes back. A person looks at each rescuer’s first paid adoption, and at every one with a warning sign, before anybody pays.` },
  { q: 'Can I choose the pet?', a: `Yes. Your money is kept for that pet for ${RULES.keepDays} days while others give the rest of the fee. If the pet has a cover already, is adopted first or does not reach its fee in time, your gift helps the next pet.` },
  { q: 'How are the other pets chosen?', a: 'By the estimated chance of still waiting after 100 days. Pets likely to wait longest come first. One rescuer can have three covers from shared money at a time. A pet whose whole fee is given by name always gets its cover.' },
  { q: 'Can the fund promise more than it holds?', a: 'A little more, because not every covered pet is adopted within the 30 days. The fund works out the sum that would be enough 99 times in 100 and never promises past that. With real money it promises no more than it holds, unless the organisation that holds the fund turns that on.' },
  { q: 'Does covering the fee help a pet go home sooner?', a: 'We do not know, so we do not promise it. In past PetFinder.my listings, pets without a fee were not clearly adopted sooner than similar pets with one. We built a public trial to find out. What a gift does for certain is pay back a rescuer for care already given, and only once the pet has a home.' },
  { q: 'What happens in the one month in a hundred?', a: 'No fee is lost. A fee the fund cannot pay that day is first in line for the next gift, and no new cover opens until it is paid.' },
  { q: 'Do you keep a share of my gift?', a: 'No, never. Card companies take their fee from whoever receives the money. Our plan is that pet brands that cover fees will one day pay Waivnest a service fee on top. No brand has joined yet, and that fee would never come out of a gift or a rescuer’s fee.' },
  { q: 'Can I get my gift back?', a: 'Write to us within 14 days. Money that has not paid an adoption fee yet can be returned.' },
] as const;

export const PLACES = [
  { href: '/pets', title: 'Pets', note: 'Every pet on Waivnest', words: 'dogs cats list adopt' },
  { href: '/give', title: 'Give', note: 'Cover an adoption fee', words: 'donate donation gift pay money card' },
  { href: '/ledger', title: 'Ledger', note: 'Every gift, cover, promise and payout', words: 'records proof transparency download' },
  { href: '/how-it-works', title: 'How it works', note: 'Covers, the fund and the estimates', words: 'model accuracy reserve explain' },
  { href: '/trial', title: 'The trial', note: 'Does a promised fee help? A draw anybody can check', words: 'experiment random draw test proof evidence result' },
  { href: '/estimate', title: 'Estimate a pet’s wait', note: 'Enter a pet and see its chances', words: 'predict prediction model listing photos' },
  { href: '/rescuers', title: 'For rescuers', note: 'List a pet and be paid the fee', words: 'shelter list signup join' },
  { href: '/help', title: 'Help', note: 'Questions and contact', words: 'contact faq support message' },
  { href: '/privacy', title: 'Privacy', note: 'What is stored and for how long', words: 'cookies data' },
  { href: '/terms', title: 'Terms', note: 'The rules for giving and listing', words: 'conditions refund' },
] as const;
