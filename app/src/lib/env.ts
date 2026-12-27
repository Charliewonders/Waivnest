import 'server-only';

/** Settings come from the environment only. Nothing secret is ever sent to the browser. */
function read(name: string): string {
  return process.env[name]?.trim() ?? '';
}

const stripeKey = read('STRIPE_SECRET_KEY');

export const env = {
  databaseUrl: read('DATABASE_URL'),
  secret: read('APP_SECRET'),
  /** Hosted site only: where the database password comes from, instead of being stored here. */
  keysUrl: read('KEYS_URL'),
  siteUrl: (read('SITE_URL') || (read('VERCEL_PROJECT_PRODUCTION_URL') && `https://${read('VERCEL_PROJECT_PRODUCTION_URL')}`) || 'http://localhost:3000').replace(/\/$/, ''),
  stripeKey,
  stripeWebhookSecret: read('STRIPE_WEBHOOK_SECRET'),
  stripeHost: read('STRIPE_TEST_HOST'),
  /** For tests only: a stand-in for the public random numbers of the trial. Never used on the hosted site. */
  beaconHost: read('VERCEL') === '1' ? '' : read('BEACON_TEST_HOST'),
  /** Real charges happen only with a live key, a webhook secret and a named fund holder. */
  live: /^(sk|rk)_live_/.test(stripeKey),
  fundHolder: read('FUND_HOLDER_NAME'),
  fundHolderNote: read('FUND_HOLDER_REGISTRATION'),
  cronSecret: read('CRON_SECRET'),
  /** Email is off until both are set. Any mailbox that takes SMTP works. */
  mailUser: read('MAIL_USER'),
  mailPassword: read('MAIL_PASSWORD').replace(/\s+/g, ''),
  mailHost: read('MAIL_HOST') || 'smtp.gmail.com',
  mailPort: Number(read('MAIL_PORT') || 465),
  mailFrom: read('MAIL_FROM') || read('MAIL_USER'),
  /** Vercel writes the visitor's address itself. Elsewhere, say how many proxies of your own stand in front. */
  onVercel: read('VERCEL') === '1',
  proxies: Math.max(0, Math.floor(Number(read('TRUSTED_PROXIES')) || 0)),
};

export function configProblem(): string | null {
  if (!env.databaseUrl) return 'DATABASE_URL is missing';
  if (!env.keysUrl && env.secret.length < 32) return 'APP_SECRET must be at least 32 characters';
  if (stripeKey && !/^(sk|rk|rkcs)_(test|live)_/.test(stripeKey)) return 'STRIPE_SECRET_KEY is not a Stripe secret key';
  if (stripeKey && !env.stripeWebhookSecret) return 'STRIPE_WEBHOOK_SECRET is missing';
  if (env.live && !env.fundHolder) return 'FUND_HOLDER_NAME is required before taking real money';
  if (env.live && !env.siteUrl.startsWith('https://')) return 'SITE_URL must use https before taking real money';
  return null;
}

/** With real money, the fund never promises more than it holds unless its holder turns that on. The listings behind the model are years old. */
export const stretchAllowed = !env.live || read('FUND_STRETCH') === 'on';
