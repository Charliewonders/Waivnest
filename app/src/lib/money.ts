/** All money is whole sen (RM 1 = 100 sen), so sums never drift. */
export function rm(sen: number): string {
  const whole = sen % 100 === 0;
  return `RM\u00a0${(sen / 100).toLocaleString('en-MY', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Reads an amount however it was typed: "150", "RM 150", "1,250.50" or, with a decimal comma, "50,00". Returns sen, or null when it is not an amount. */
export function parseRinggit(text: string): number | null {
  let n = text.replace(/\s/g, '').replace(/^(rm|myr)/i, '').replace(/(rm|myr|ringgit)$/i, '');
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(n)) n = n.replaceAll(',', '');
  else if (/^\d+,\d{1,2}$/.test(n)) n = n.replace(',', '.');
  return /^\d{1,6}(\.\d{1,2})?$/.test(n) ? Math.round(Number(n) * 100) : null;
}

/** How an amount is put back into its box: 50 or 50.50. */
export const boxed = (sen: number): string => (sen % 100 ? (sen / 100).toFixed(2) : String(sen / 100));
