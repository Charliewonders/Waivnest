import 'server-only';
import postgres from 'postgres';
import { configProblem, env } from './env';
import { hostedKeys } from './keys';

type Client = ReturnType<typeof postgres>;
export type Tx = postgres.TransactionSql;

const holder = globalThis as unknown as { waivnestDb?: Client };

export function db(): Client {
  // Asked for here because the token that proves who we are belongs to the current request.
  if (env.keysUrl) hostedKeys().catch(() => {});
  if (!holder.waivnestDb) {
    const problem = configProblem();
    if (problem) throw new Error(`Waivnest is not configured: ${problem}`);
    holder.waivnestDb = postgres(env.databaseUrl, {
      max: 5,
      ...(env.keysUrl ? { password: async () => (await hostedKeys()).password } : {}),
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false,
      onnotice: () => {},
    });
  }
  return holder.waivnestDb;
}

/**
 * Runs money changes one at a time. The lock is released when the transaction
 * ends, so two gifts, or a gift and an adoption, can never read the same balance.
 */
export async function withFund<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  return (await db().begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(724061)`;
    return work(tx);
  })) as T;
}
