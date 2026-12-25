import type { MetadataRoute } from 'next';
import { PLACES, UPDATED } from '@/lib/content';
import { env } from '@/lib/env';
import { listPets } from '@/lib/pets';

export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pets = await listPets({ limit: 1000 });
  return [{ url: env.siteUrl, lastModified: UPDATED }, ...PLACES.map((p) => ({ url: env.siteUrl + p.href, lastModified: UPDATED })), ...pets.map((p) => ({ url: `${env.siteUrl}/pets/${p.slug}`, lastModified: p.listed_at }))];
}
