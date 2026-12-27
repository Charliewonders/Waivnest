import 'server-only';
import { beaconUrl, genuine, type Beacon } from './draw';
import { env } from './env';

/** The same numbers are given out at several addresses, so one that is down does not hold up a draw. */
const HOSTS = env.beaconHost ? [env.beaconHost] : ['https://api.drand.sh', 'https://api2.drand.sh', 'https://api3.drand.sh', 'https://drand.cloudflare.com'];

/** One public random number, or null while it is not out yet or cannot be reached. A number that does not match its signature is thrown away. */
export async function fetchBeacon(round: number): Promise<Beacon | null> {
  for (const host of HOSTS) {
    try {
      const answer = await fetch(beaconUrl(round, host), { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(3000) });
      if (!answer.ok) continue;
      const b = (await answer.json()) as Beacon;
      if (await genuine(b, round)) return { round, randomness: b.randomness, signature: b.signature };
      console.error(`beacon ${round}: the answer from ${host} is not genuine`);
    } catch { /* the next address */ }
  }
  return null;
}
