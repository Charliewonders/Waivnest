/** The fund's terms. Every page, email line and test reads them from here. */
export const RULES = {
  coverDays: 30,
  extensionDays: 14,
  payoutHoldDays: 14,
  minGiftSen: 2_000,
  maxGiftSen: 2_500_000,
  maxCoverSen: 35_000,
  maxOpenPerRescuer: 3,
  /** A gift for a pet by name waits this long for the rest of the fee. The database view named_money uses the same number. */
  keepDays: 30,
  /** Test site only: shared money covers this many pets at once, and example pets start again, so every visitor finds some to try. */
  testSharedCovers: 4,
  testRelistMinutes: 10,
  testCoverHours: 2,
  /** A donor who promised a fee has this long to pay the rescuer after the pet goes home. */
  promiseDueDays: 7,
  maxOpenPromises: 3,
  /** A promise counts only after the donor has answered a message sent to the contact they gave, within this long. */
  answerDays: 3,
  /** A rescuer has this long to say whether the money arrived. After that a person at the fund desk looks at it. */
  moneyDays: 7,
  /** A rescuer who is wrong this many times about money not arriving loses the payment page. */
  maxWrong: 2,
  maxPhotos: 5,
  /** The public trial. These numbers were fixed before the first draw and are not changed while it runs. */
  trialPairs: 200,
  /** Two pets can be a pair when their estimated chances of a home within 30 days are this close. */
  trialGap: 0.1,
  /** The random number that decides comes out at least this many seconds after the pair is written in the ledger. */
  drawWait: 12,
  /** A rescuer who has not said where a trial pet is gets a reminder this many days after the comparison date. */
  trialRemindDays: 9,
  /** Chance that the cash held is enough for every fee that falls due. */
  confidence: 0.99,
  /** Never promise more than this many times the cash held, whatever the maths says. */
  maxStretch: 2,
  /** Safety margin on the model: chances are raised by this much before use. */
  stress: 1.1,
  /** One month in five is treated as unusually busy for adoptions. */
  busyShare: 0.2,
  busyLift: 1.3,
} as const;
