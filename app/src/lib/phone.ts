/**
 * Reads a phone number however it was typed and returns it as +60123456789, or null when the country is unclear.
 * A mobile number that starts with 01 is read as Malaysian, because the pets are there.
 */
export function cleanPhone(text: string): string | null {
  const n = text.replace(/[\s().\-/\u2010-\u2015]/g, '').replace(/^00/, '+');
  if (/^01\d{8,9}$/.test(n)) return `+6${n}`;
  if (/^601\d{8,9}$/.test(n)) return `+${n}`;
  const fixed = n.replace(/^\+600/, '+60');
  return /^\+[1-9]\d{7,14}$/.test(fixed) ? fixed : null;
}

/** Splits a Malaysian mobile number so that it can be read out: +60 12 345 6789. Everything else is shown as it is. */
export const showPhone = (text: string): string => text.replace(/^(\+60)(1\d)(\d{3,4})(\d{4})$/, '$1 $2 $3 $4');
