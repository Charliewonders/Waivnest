// A leading = + - or @ would run as a formula in a spreadsheet, so it is made plain text.
const cell = (v: unknown) => { const s = v === null || v === undefined ? '' : v instanceof Date ? v.toISOString() : String(v); return `"${(/^[=+\-@\t]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`; };

/** A file that every spreadsheet can open. */
export function csv<T extends object>(name: string, keys: readonly (keyof T & string)[], rows: readonly T[]): Response {
  const text = [keys.join(','), ...rows.map((r) => keys.map((k) => cell(r[k])).join(','))].join('\r\n');
  return new Response(text, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"` } });
}
