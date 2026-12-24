import { USD_RATE_DATE, USD_RATE_MYR } from './config';

/** Format an MYR amount as e.g. "RM 1,250" or "RM 49.50". */
export function formatMYR(n: number): string {
  const safe = Number.isFinite(n) ? n : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const body = Number.isInteger(abs)
    ? abs.toLocaleString('en-MY')
    : abs.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${sign}RM ${body}`;
}

/** Format an age in months as words, e.g. 132 -> "11 years old". */
export function formatAge(months: number): string {
  const safe = Number.isFinite(months) && months > 0 ? Math.round(months) : 0;
  if (safe < 12) return `${safe} month${safe === 1 ? '' : 's'} old`;
  const years = Math.floor(safe / 12);
  const rest = safe % 12;
  const yearPart = `${years} year${years === 1 ? '' : 's'}`;
  return rest ? `${yearPart}, ${rest} month${rest === 1 ? '' : 's'} old` : `${yearPart} old`;
}

/** Demo listings carry "(demo)" in the name. Headings use the short form. */
export function shortName(name: string): string {
  return name.replace(/\s*\(demo\)\s*$/i, '');
}

/** Format a probability (0..1) as a whole percent, e.g. 0.423 -> "42%". */
export function formatPct(p: number): string {
  const safe = Number.isFinite(p) ? Math.min(1, Math.max(0, p)) : 0;
  return `${Math.round(safe * 100)}%`;
}

/**
 * Secondary, indicative USD equivalent, always dated. MYR stays primary;
 * this is never the charge currency. E.g. RM 150 -> "≈US$36 at 24 Dec 2026 rate".
 */
export function formatUSDApprox(myr: number): string {
  const safe = Number.isFinite(myr) ? myr : 0;
  const usd = safe / USD_RATE_MYR;
  const body = Math.abs(usd) < 10 ? usd.toFixed(2) : Math.round(usd).toLocaleString('en-US');
  return `≈US$${body} at ${USD_RATE_DATE} rate`;
}
