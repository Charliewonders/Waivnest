import { db } from '@/lib/db';

export async function GET() {
  try {
    await db()`select 1 from waivnest.settings limit 1`;
    return Response.json({ ok: true });
  } catch (e) {
    console.error('health', e);
    return Response.json({ ok: false }, { status: 503 });
  }
}
