import type { Metadata } from 'next';
import Link from 'next/link';
import { PetGrid } from '@/components/Pet';
import { listPets, type Filter } from '@/lib/pets';
import { freshen } from '@/lib/service';

export const metadata: Metadata = { title: 'Pets', description: 'Dogs and cats waiting for a home, longest expected wait first.', alternates: { canonical: '/pets' } };

const one = <T extends string>(v: string | string[] | undefined, of: readonly T[]): T | undefined => of.find((o) => o === v);

export default async function Pets({ searchParams }: PageProps<'/pets'>) {
  const s = await searchParams;
  const filter: Filter = { species: one(s.species, ['dog', 'cat']), cover: one(s.cover, ['open', 'needed']), sort: one(s.sort, ['wait', 'fee', 'new']) };
  await freshen().catch(console.error);
  const pets = await listPets(filter);
  const list = (name: string, label: string, value: string | undefined, options: [string, string][]) => (
    <div className="control"><label htmlFor={name}>{label}</label><select id={name} name={name} className="input" defaultValue={value ?? ''}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
  );
  return (
    <div className="page wrap">
      <h1>Pets</h1>
      <form className="filters" action="/pets">
        {list('species', 'Kind', filter.species, [['', 'Dogs and cats'], ['dog', 'Dogs'], ['cat', 'Cats']])}
        {list('cover', 'Fee', filter.cover, [['', 'Any'], ['needed', 'Needs a cover'], ['open', 'Covered']])}
        {list('sort', 'Order', filter.sort, [['', 'Longest expected wait'], ['fee', 'Lowest fee'], ['new', 'Newest']])}
        <button className="button plain" type="submit">Show pets</button>
      </form>
      <p className="muted" style={{ marginBottom: 20 }} role="status">{pets.length} {pets.length === 1 ? 'pet' : 'pets'}</p>
      {pets.length ? <PetGrid pets={pets} level="h2" /> : <p className="empty">No pets match these choices. <Link href="/pets">Show all pets</Link></p>}
    </div>
  );
}
