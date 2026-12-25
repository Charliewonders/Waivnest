import 'server-only';
import { PLACES, QUESTIONS } from './content';
import { ageOld } from './dates';
import { listPets } from './pets';

export interface Hit { href: string; title: string; note: string }

/** Searches pets, pages and questions together. */
export async function search(q: string, pets = 6): Promise<Hit[]> {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const all = (text: string) => words.every((w) => text.toLowerCase().includes(w));
  const found = await listPets({ q, limit: pets });
  return [
    ...found.map((p) => ({ href: `/pets/${p.slug}`, title: p.name, note: `${ageOld(p.age_months)} ${p.species}, ${p.area}` })),
    ...PLACES.filter((p) => all(`${p.title} ${p.note} ${p.words}`)).map(({ href, title, note }) => ({ href, title, note })),
    ...QUESTIONS.filter((x) => all(`${x.q} ${x.a}`)).map((x) => ({ href: '/help', title: x.q, note: 'Help' })),
  ];
}
