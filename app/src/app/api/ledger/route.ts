import { db } from '@/lib/db';
import { limit } from '@/lib/limits';
import { Problem } from '@/lib/service';

/** The whole ledger, for anyone. It holds amounts, pet codes and references, and no names of people. */
export async function GET(request: Request) {
  try {
    await limit('ledger', 30, 60);
  } catch (e) {
    if (e instanceof Problem) return new Response(e.message, { status: 429 });
    throw e;
  }
  const rows = await db()<{ at: Date; seq: string; balance_sen: string; kind: string; amount_sen: number; pet: string; ref: string; live: boolean; prev_hash: string; hash: string }[]>`
    select seq, at, kind, amount_sen, balance_sen, pet, ref, live, prev_hash, hash from waivnest.ledger order by seq limit 100000`;
  const lines = rows.map((r) => ({ ...r, seq: Number(r.seq), balance_sen: Number(r.balance_sen), at: r.at.toISOString() }));
  if (new URL(request.url).searchParams.get('format') === 'csv') {
    const keys = ['seq', 'at', 'kind', 'amount_sen', 'balance_sen', 'pet', 'ref', 'live', 'prev_hash', 'hash'] as const;
    // A leading = + - or @ would run as a formula in a spreadsheet, so it is made plain text.
    const cell = (v: unknown) => { const s = String(v); return `"${(/^[=+\-@\t]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`; };
    const csv = [keys.join(','), ...lines.map((l) => keys.map((k) => cell(l[k])).join(','))].join('\r\n');
    return new Response(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="waivnest-ledger.csv"' } });
  }
  return Response.json({ lines }, { headers: { 'Cache-Control': 'no-store' } });
}
