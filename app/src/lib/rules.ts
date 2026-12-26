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
  maxPhotos: 5,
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
