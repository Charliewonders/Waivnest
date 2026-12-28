import 'server-only';
import { createTransport } from 'nodemailer';
import { db, type Tx } from './db';
import { env } from './env';
import { appSecret } from './keys';
import { limit, visitor, within } from './limits';
import { keyed } from './tokens';

/**
 * Plain-text email through any mailbox that takes SMTP. Without MAIL_USER and
 * MAIL_PASSWORD nothing is written or sent, and every page works without it.
 */
export const mailOn = (): boolean => !!(env.mailUser && env.mailPassword);

const DAY = 86_400;
/**
 * Free mailboxes stop at about 500 a day, so the site stops at 400. Each kind of email has its own
 * share: links for a new password, emails somebody asked for by typing an address, and news.
 */
const A_DAY = { password: 100, asked: 150, news: 150 } as const;
type Kind = keyof typeof A_DAY;
const NEWS_TO_ONE = 10;

/**
 * Counts an email that somebody asks for by typing an address. It counts against whoever asks, never
 * against the address: otherwise a stranger could type yours until your own request was refused.
 */
export async function mayAsk(to: string): Promise<void> {
  const from = await visitor();
  await limit('ask-mail', 20, DAY, from);
  await limit('ask-mail-to', 6, DAY, `${from}:${keyed(to, await appSecret()).slice(0, 24)}`);
}

type Sql = Tx | ReturnType<typeof db>;

/** Puts an email in the queue. One line each, with an empty line between them. */
export async function queueMail(sql: Sql, to: string | null | undefined, subject: string, lines: string[], kind: Kind = 'news'): Promise<void> {
  if (!mailOn() || !to?.includes('@') || to.endsWith('.invalid')) return;
  await sql`insert into waivnest.mails (to_email, subject, body, kind) values (${to}, ${subject.replace(/[\r\n]+/g, ' ').slice(0, 150)}, ${[...lines, `Waivnest, ${env.siteUrl}`].join('\n\n')}, ${kind})`;
}

/** Writes to a rescuer, or to everyone at the fund desk, but only at an address its owner has confirmed. */
export async function tell(sql: Sql, who: { user: string } | 'desk', subject: string, lines: string[]): Promise<void> {
  if (!mailOn()) return;
  const people = await sql<{ email: string }[]>`select email from waivnest.users where email_checked_at is not null and ${who === 'desk' ? sql`role = 'admin'` : sql`id = ${who.user}`}`;
  for (const p of people) await queueMail(sql, p.email, subject, lines);
}

let sender: ReturnType<typeof createTransport> | undefined;

/**
 * Sends what is waiting. Runs after the answer has gone to the visitor, and again with the daily job.
 * Each email is claimed first and sent afterwards, so no database connection waits for the mailbox and
 * two runs never take the same one. If a run stops halfway, the email is tried again later.
 */
export async function sendMail(): Promise<void> {
  if (!mailOn()) return;
  const sql = db(), secret = await appSecret();
  for (let i = 0; i < 20; i++) {
    const [m] = await sql<{ id: string; to_email: string; subject: string; body: string; kind: Kind }[]>`
      update waivnest.mails set tries = tries + 1, try_after = now() + make_interval(mins => 10 * (tries + 1) * (tries + 1))
      where id = (select id from waivnest.mails where tries < 5 and try_after <= now() order by kind = 'password' desc, id limit 1 for update skip locked) returning id, to_email, subject, body, kind`;
    if (!m) return;
    let send = m.kind !== 'news' || (await within('mail-to', NEWS_TO_ONE, DAY, keyed(m.to_email, secret).slice(0, 24)));
    if (send && !(await within('mail', A_DAY[m.kind], DAY, m.kind))) {
      if (m.kind !== 'password') { // it goes out tomorrow instead of being lost
        await sql`update waivnest.mails set tries = tries - 1, try_after = to_timestamp(${(Math.floor(Date.now() / 1000 / DAY) + 1) * DAY}) where id = ${m.id}`;
        continue;
      }
      send = false; // its link would be dead by tomorrow
    }
    if (send) {
      try {
        sender ??= createTransport({
          host: env.mailHost, port: env.mailPort, secure: env.mailPort === 465, requireTLS: env.mailPort !== 465 && env.mailHost !== '127.0.0.1',
          auth: { user: env.mailUser, pass: env.mailPassword }, connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12_000,
        });
        await sender.sendMail({ from: { name: 'Waivnest', address: env.mailFrom }, to: m.to_email, subject: m.subject, text: m.body });
      } catch (e) {
        console.error('email not sent:', e instanceof Error ? e.message : e);
        return;
      }
    }
    await sql`delete from waivnest.mails where id = ${m.id}`;
  }
}
