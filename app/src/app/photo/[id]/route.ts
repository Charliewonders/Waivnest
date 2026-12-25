import { z } from 'zod';
import { db } from '@/lib/db';

export async function GET(_: Request, { params }: RouteContext<'/photo/[id]'>) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response('Not found', { status: 404 });
  const [photo] = await db()<{ bytes: Buffer }[]>`
    select f.bytes from waivnest.photos f join waivnest.pets p on f.id = any(p.photo_ids) where f.id = ${id.data} and p.review <> 'rejected' and p.status <> 'withdrawn' limit 1`;
  if (!photo) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(photo.bytes), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=86400', 'Content-Security-Policy': "default-src 'none'" } });
}
