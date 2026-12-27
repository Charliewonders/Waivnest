import 'server-only';
import { beaconUrl, genuine, type Beacon } from './draw';
import { env } from './env';

/** The same numbers are given out at several addresses, so one that is down does not hold up a draw. */
const HOSTS = env.beaconHost ? [env.beaconHost] : ['https://api.drand.sh', 'https://api2.drand.sh', 'https://api3.drand.sh', 'https://drand.cloudflare.com'];

/** One public random number, or null while it is not out yet or cannot be reached. All addresses are asked at once and the first genuine answer counts, so this never takes longer than the limit. */
export async function fetchBeacon(round: number, limit = 2500): Promise<Beacon | null> {
  const ask = async (host: string): Promise<Beacon> => {
    const answer = await fetch(beaconUrl(round, host), { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(limit) });
    if (!answer.ok) throw new Error(`no answer from ${host}`);
    const b = (await answer.json()) as Beacon;
    if (await genuine(b, round)) return { round, randomness: b.randomness, signature: b.signature };
    console.error(`beacon ${round}: the answer from ${host} is not genuine`);
    throw new Error(`a wrong answer from ${host}`);
  };
  return Promise.any(HOSTS.map(ask)).catch(() => null);
}
