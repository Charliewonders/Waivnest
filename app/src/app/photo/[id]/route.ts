import { z } from 'zod';
import sharp from 'sharp';
import { db } from '@/lib/db';
import { visitorOrNone, within } from '@/lib/limits';

const missing = () => new Response('Not found', { status: 404 });

/**
 * With ?small, a tiny copy that is shown blurred until the photo has loaded.
 *
 * The content network keeps each answer for ten minutes, so a photo that many people look at reaches
 * this code once. Anything else after the question mark would get past that copy, so it is refused
 * before the database is asked. What does get here is counted per visitor. The limit is far above
 * a person paging through the pet list, and higher still when the visitor's address is not known, since
 * then everybody shares one count.
 */
export async function GET(request: Request, { params }: RouteContext<'/photo/[id]'>) {
  const id = z.uuid().safeParse((await params).id), { search } = new URL(request.url);
  if (!id.success || !['', '?small'].includes(search)) return missing();
  const from = await visitorOrNone();
  if (!(await within('photo', from ? 300 : 3000, 60, from || 'all'))) return new Response('Too many requests. Wait a minute, then try again.', { status: 429, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } });
  const [photo] = await db()<{ bytes: Buffer }[]>`
    select f.bytes from waivnest.photos f join waivnest.pets p on f.id = any(p.photo_ids) where f.id = ${id.data} and p.review <> 'rejected' and p.status <> 'withdrawn' limit 1`;
  if (!photo) return missing();
  const bytes = search ? await sharp(photo.bytes).resize(20, 20, { fit: 'inside' }).webp({ quality: 40 }).toBuffer() : photo.bytes;
  return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=86400, s-maxage=600', 'Content-Security-Policy': "default-src 'none'" } });
}
