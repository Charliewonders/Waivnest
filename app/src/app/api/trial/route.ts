import { csv } from '@/lib/csv';
import { limit } from '@/lib/limits';
import { Problem } from '@/lib/problem';
import { trialRecords } from '@/lib/trial';

/** Every pair that ever entered the trial, for anyone. It holds pet codes and random numbers, and no names of people. */
export async function GET(request: Request) {
  try {
    await limit('ledger', 30, 60);
  } catch (e) {
    if (e instanceof Problem) return new Response(e.message, { status: 429 });
    throw e;
  }
  const pairs = await trialRecords();
  if (new URL(request.url).searchParams.get('format') === 'csv') {
    return csv('waivnest-trial.csv', ['code', 'status', 'first_pet', 'second_pet', 'first_chance', 'second_chance', 'joined_at', 'round', 'draw_at', 'randomness', 'signature', 'picked_pet', 'drawn_at', 'closes_at', 'final_at', 'first_said', 'second_said', 'first_home', 'second_home'], pairs);
  }
  return Response.json({ pairs }, { headers: { 'Cache-Control': 'no-store' } });
}
