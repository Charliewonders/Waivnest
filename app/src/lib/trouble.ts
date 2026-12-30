/** What failed, as far as we know it, and what to do next. The form keeps every word that was typed. */
export function trouble(e: unknown): string {
  const { code = '', type = '' } = (e ?? {}) as { code?: unknown; type?: unknown };
  if (/^Stripe/.test(String(type))) return 'The card payment page did not open, so nothing was charged. Press the button again in a minute.';
  // No route to the database, or a Postgres that is shutting down (57P) or full (53).
  if (/^(ECONN|ENOTFOUND|ETIMEDOUT|EAI_|CONNECT|57P|53)/.test(String(code))) return 'Waivnest cannot reach its records just now, so this did not go through. Press the button again in a minute.';
  return 'A fault on our side stopped this, so it did not go through. Press the button again. If it stops twice, write to us from the Help page.';
}
