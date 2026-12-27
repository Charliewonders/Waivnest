import { fetchBeacon } from '@/lib/beacon';
import { roundAt } from '@/lib/draw';
import { limit } from '@/lib/limits';
import { Problem } from '@/lib/problem';

/** A copy of one public random number, for visitors whose network does not let them reach drand. */
export async function GET(_: Request, { params }: { params: Promise<{ round: string }> }) {
  const text = (await params).round, round = Number(text);
  if (!/^[1-9]\d{0,9}$/.test(text) || round > roundAt(Date.now())) return new Response('This number is not out yet.', { status: 404 });
  try {
    await limit('beacon', 40, 60);
  } catch (e) {
    if (e instanceof Problem) return new Response(e.message, { status: 429 });
    throw e;
  }
  const b = await fetchBeacon(round);
  return b ? Response.json(b, { headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } }) : new Response('The public random numbers cannot be reached.', { status: 502 });
}
