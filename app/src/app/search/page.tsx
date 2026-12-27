import type { Metadata } from 'next';
import Link from 'next/link';
import { search } from '@/lib/search';

export const metadata: Metadata = { title: 'Search', robots: { index: false } };
export default async function SearchPage({ searchParams }: PageProps<'/search'>) {
  const raw = (await searchParams).q;
  const q = (typeof raw === 'string' ? raw : '').trim().slice(0, 80);
  const hits = q.length > 1 ? await search(q, 30) : [];
  return (
    <div className="page wrap"><div className="narrow stack-l">
      <h1 className="calm">Search</h1>
      <form action="/search" role="search" className="search-line"><input name="q" type="search" defaultValue={q} aria-label="Search pets, places and questions" placeholder="Pets, places, questions" /><button className="button compact" type="submit">Search</button></form>
      {hits.length > 0 && <div className="rows">{hits.map((h) => <Link className="row" key={h.href + h.title} href={h.href}><span><span className="strong">{h.title}</span><br /><span className="muted small">{h.note}</span></span></Link>)}</div>}
      {q.length === 1 && <p className="empty">Type at least two letters.</p>}
      {q.length > 1 && !hits.length && <p className="empty">Nothing matches “{q}”. <Link href="/pets">See all pets</Link></p>}
    </div></div>
  );
}
