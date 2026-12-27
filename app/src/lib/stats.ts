import 'server-only';
import { db } from './db';
import type { LedgerLine } from './ledger';

export interface FundState { heldSen: number; promisedSen: number; covers: number; homes: number; paidSen: number }

export async function fundState(): Promise<FundState> {
  const [r] = await db()<{ held: string; promised: string; covers: number; homes: number; paid: string }[]>`
    select coalesce((select balance_sen from waivnest.ledger order by seq desc limit 1), 0) as held,
      (select coalesce(sum(amount_sen), 0) from waivnest.covers where status = 'open') as promised,
      (select count(*)::int from waivnest.covers where status = 'open') as covers,
      (select count(*)::int from waivnest.payouts where status = 'paid') as homes,
      (select coalesce(sum(amount_sen), 0) from waivnest.payouts where status = 'paid') as paid`;
  return { heldSen: Number(r!.held), promisedSen: Number(r!.promised), covers: r!.covers, homes: r!.homes, paidSen: Number(r!.paid) };
}

export type NamedLine = LedgerLine & { name: string | null; slug: string | null };

/** Pet names are joined in only for pets that have been checked. The ledger itself holds a code. */
export async function ledgerLines(limit: number, before?: number): Promise<NamedLine[]> {
  const rows = await db()<(Omit<NamedLine, 'at'> & { at: Date })[]>`
    select l.*, p.name, case when p.status <> 'withdrawn' then p.slug end as slug from waivnest.ledger l left join waivnest.pets p on p.code = l.pet and p.review = 'approved'
    ${before ? db()`where l.seq < ${before}` : db()``} order by l.seq desc limit ${limit}`;
  return rows.map((r) => ({ ...r, seq: Number(r.seq), balance_sen: Number(r.balance_sen), at: r.at.toISOString() }));
}
