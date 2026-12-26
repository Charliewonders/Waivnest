import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { LedgerTable } from '@/components/Ledger';
import { CheckLedger } from '@/components/Small';
import { env } from '@/lib/env';
import { rm } from '@/lib/money';
import { directState } from '@/lib/promises';
import { freshen } from '@/lib/service';
import { fundState, ledgerLines } from '@/lib/stats';

export const metadata: Metadata = { title: 'Ledger', description: 'Every gift, cover, promise, adoption and payout, in order. Download it or check it yourself.', alternates: { canonical: '/ledger' } };
const PAGE = 40;

export default async function Ledger({ searchParams }: PageProps<'/ledger'>) {
  const raw = Number((await searchParams).before);
  const before = Number.isInteger(raw) && raw > 1 ? raw : undefined;
  await freshen().catch(console.error);
  const [fund, direct, lines] = await Promise.all([fundState(), directState(), ledgerLines(PAGE + 1, before)]);
  const more = lines.length > PAGE;
  const shown = lines.slice(0, PAGE);
  return (
    <div className="page wrap stack-l">
      <header className="two start">
        <div className="stack"><h1>Ledger</h1><p className="lead">Every gift, cover, promise, adoption and payout, in order. Lines are only ever added.</p></div>
        <dl className="rows">
          <div className="row"><dt>The fund holds{!env.live && ', in test money'}</dt><dd className="end">{rm(fund.heldSen)}</dd></div>
          <div className="row"><dt>Promised in {fund.covers} open {fund.covers === 1 ? 'cover' : 'covers'}</dt><dd className="end">{rm(fund.promisedSen)}</dd></div>
          <div className="row"><dt>Paid by the fund for {fund.homes} {fund.homes === 1 ? 'adoption' : 'adoptions'}</dt><dd className="end">{rm(fund.paidSen)}</dd></div>
          <div className="row"><dt>Real fees paid straight to rescuers, for {direct.homes} {direct.homes === 1 ? 'adoption' : 'adoptions'}</dt><dd className="end">{rm(direct.sen)}</dd></div>
          {direct.missed > 0 && <div className="row"><dt>Real promises not paid in time</dt><dd className="end">{direct.missed}</dd></div>}
        </dl>
      </header>
      {shown.length ? <LedgerTable lines={shown} /> : <p className="empty">Nothing yet. The first gift will be the first line. <Link href="/give">Give</Link></p>}
      <div className="actions no-print">
        {before && <Link className="button plain compact" href="/ledger">Newest lines</Link>}
        {more && <Link className="button plain compact" href={`/ledger?before=${shown.at(-1)!.seq}`}>Older lines</Link>}
      </div>
      <section className="panel two start no-print">
        <div className="stack"><h2>Check it yourself</h2><p>Each line carries a fingerprint made from the line before it, so changing an old line would break every line after it. The check runs in your browser.</p></div>
        <div className="stack"><CheckLedger /><a className="link" href="/api/ledger?format=csv" download>Download the ledger <Icon name="download" size={20} /></a></div>
      </section>
    </div>
  );
}
