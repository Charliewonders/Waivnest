import { limit } from '@/lib/limits';
import { search } from '@/lib/search';
import { Problem } from '@/lib/service';

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 80);
  if (q.length < 2) return Response.json({ hits: [] });
  try {
    await limit('search', 120, 60);
    return Response.json({ hits: (await search(q)).slice(0, 10) }, { headers: { 'Cache-Control': 'private, max-age=30' } });
  } catch (e) {
    if (e instanceof Problem) return Response.json({ hits: [], problem: e.message }, { status: 429 });
    console.error(e);
    return Response.json({ hits: [] }, { status: 500 });
  }
}
