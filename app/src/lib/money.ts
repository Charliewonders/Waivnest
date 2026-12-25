/** All money is whole sen (RM 1 = 100 sen), so sums never drift. */
export function rm(sen: number): string {
  const whole = sen % 100 === 0;
  return `RM\u00a0${(sen / 100).toLocaleString('en-MY', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Reads "150", "RM 150" or "1,250.50" into sen. Returns null when it is not an amount. */
export function parseRinggit(text: string): number | null {
  const clean = text.replace(/rm/i, '').replace(/[\s,]/g, '');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}
