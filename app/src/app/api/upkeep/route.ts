import { timingSafeEqual } from 'node:crypto';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { sendMail } from '@/lib/mail';
import { upkeep } from '@/lib/service';
import { runDraws } from '@/lib/trial';

/** The daily job. With CRON_SECRET set, only a caller with it can run the job. Without it, the job runs at most once in 20 hours. */
export async function GET(request: Request) {
  if (env.cronSecret) {
    const given = Buffer.from(request.headers.get('authorization') ?? '');
    const want = Buffer.from(`Bearer ${env.cronSecret}`);
    if (given.length !== want.length || !timingSafeEqual(given, want)) return new Response('Not allowed', { status: 401 });
  } else {
    const turn = await db()`
      insert into waivnest.settings (key, value) values ('upkeep_at', now()::text)
      on conflict (key) do update set value = excluded.value where waivnest.settings.value::timestamptz < now() - interval '20 hours' returning key`;
    if (!turn.length) return Response.json({ done: false, reason: 'Already run today' });
  }
  await runDraws();
  await upkeep();
  await sendMail();
  return Response.json({ done: true });
}
