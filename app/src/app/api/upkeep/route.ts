import { timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/env';
import { upkeep } from '@/lib/service';

/** The daily job. Only a caller with the secret can run it. */
export async function GET(request: Request) {
  const given = Buffer.from(request.headers.get('authorization') ?? '');
  const want = Buffer.from(`Bearer ${env.cronSecret}`);
  if (!env.cronSecret || given.length !== want.length || !timingSafeEqual(given, want)) return new Response('Not allowed', { status: 401 });
  await upkeep();
  return Response.json({ done: true });
}
