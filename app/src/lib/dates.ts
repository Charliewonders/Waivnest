export const DAY = 86_400_000;
const ZONE = 'Asia/Kuala_Lumpur';

export function day(date: Date | string): string {
  return new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONE }).replaceAll(' ', '\u00a0'); // a date never breaks over two lines
}

export function dayTime(date: Date | string): string {
  return new Date(date).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONE,
  });
}

export function daysBetween(from: Date | string, to: Date | string): number {
  return Math.max(0, Math.floor((new Date(to).getTime() - new Date(from).getTime()) / DAY));
}

export function age(months: number): string {
  if (months < 12) return `${months} ${months === 1 ? 'month' : 'months'}`;
  const years = Math.floor(months / 12);
  return `${years} ${years === 1 ? 'year' : 'years'}`;
}

/** "8-year-old", for use before a noun. */
export const ageOld = (months: number): string => (months < 12 ? `${months}-month-old` : `${Math.floor(months / 12)}-year-old`);
