export interface CostScenario {
  label: string;
  users: number;
  /** Share of users who give in a month, as a fraction (0..1). */
  conversion: number;
  avgGiftMYR: number;
  /** Monthly hosting cost in MYR. */
  hostingMYR: number;
  /** Monthly server inference cost in MYR. Zero: scoring runs in-browser. */
  inferenceMYR: number;
  costPer1000MYR: number;
  fundsPer1000MYR: number;
  assumptions: string;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

function scenario(
  label: string,
  users: number,
  conversion: number,
  avgGiftMYR: number,
  hostingMYR: number,
  assumptions: string,
): CostScenario {
  // Inference is $0 on the server in every scenario: the logistic model
  // is a handful of coefficients scored in the visitor's browser.
  const inferenceMYR = 0;
  return {
    label,
    users,
    conversion,
    avgGiftMYR,
    hostingMYR,
    inferenceMYR,
    costPer1000MYR: round2(((hostingMYR + inferenceMYR) / users) * 1000),
    fundsPer1000MYR: round2(1000 * conversion * avgGiftMYR),
    assumptions,
  };
}

/**
 * Monthly unit economics under labelled assumptions. These are planning
 * scenarios, not measurements: no real traffic or payments exist yet.
 */
export function costScenarios(): CostScenario[] {
  return [
    scenario(
      'Low',
      1_000,
      0.01,
      30,
      25,
      'Assumption: 1,000 monthly users, 1% give RM 30 on average. ' +
        'Static hosting only; browser inference costs RM 0 on the server.',
    ),
    scenario(
      'Base',
      10_000,
      0.02,
      50,
      60,
      'Assumption: 10,000 monthly users, 2% give RM 50 on average. ' +
        'Static hosting plus a small database; browser inference costs RM 0 on the server.',
    ),
    scenario(
      'High',
      100_000,
      0.03,
      75,
      250,
      'Assumption: 100,000 monthly users, 3% give RM 75 on average. ' +
        'Hosting covers CDN bandwidth and support tooling; browser inference still costs RM 0 on the server.',
    ),
  ];
}
