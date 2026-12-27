import 'server-only';
import { createTransport } from 'nodemailer';
import { db, type Tx } from './db';
import { env } from './env';
import { appSecret } from './keys';
import { within } from './limits';
import { keyed } from './tokens';

/**
 * Plain-text email through any mailbox that takes SMTP. Without MAIL_USER and
 * MAIL_PASSWORD nothing is written or sent, and every page works without it.
 */
export const mailOn = (): boolean => !!(env.mailUser && env.mailPassword);

/** Free mailboxes stop at about 500 a day, so the site stops a little earlier. */
const A_DAY = 400;
const TO_ONE_PERSON = 10;

type Sql = Tx | ReturnType<typeof db>;

/** Puts an email in the queue. One line each, with an empty line between them. */
export async function queueMail(sql: Sql, to: string | null | undefined, subject: string, lines: string[]): Promise<void> {
  if (!mailOn() || !to?.includes('@') || to.endsWith('.invalid')) return;
  await sql`insert into waivnest.mails (to_email, subject, body) values (${to}, ${subject.replace(/[\r\n]+/g, ' ').slice(0, 150)}, ${[...lines, `Waivnest, ${env.siteUrl}`].join('\n\n')})`;
}

/** Writes to a rescuer, or to everyone at the fund desk, but only at an address its owner has confirmed. */
export async function tell(sql: Sql, who: { user: string } | 'desk', subject: string, lines: string[]): Promise<void> {
  if (!mailOn()) return;
  const people = await sql<{ email: string }[]>`select email from waivnest.users where email_checked_at is not null and ${who === 'desk' ? sql`role = 'admin'` : sql`id = ${who.user}`}`;
  for (const p of people) await queueMail(sql, p.email, subject, lines);
}

let sender: ReturnType<typeof createTransport> | undefined;

/** Sends what is waiting. Runs after the answer has gone to the visitor, and again with the daily job. */
export async function sendMail(): Promise<void> {
  if (!mailOn()) return;
  const secret = await appSecret();
  for (let i = 0; i < 20; i++) {
    const again = await db().begin(async (tx) => {
      const [m] = await tx<{ id: string; to_email: string; subject: string; body: string }[]>`
        select id, to_email, subject, body from waivnest.mails where tries < 5 and (tries = 0 or created_at < now() - make_interval(mins => tries * tries * 10)) order by id limit 1 for update skip locked`;
      if (!m) return false;
      if (!(await within('mail-to', TO_ONE_PERSON, 86_400, keyed(m.to_email, secret).slice(0, 24))) || !(await within('mail', A_DAY, 86_400, 'all'))) {
        await tx`delete from waivnest.mails where id = ${m.id}`;
        return true;
      }
      try {
        sender ??= createTransport({
          host: env.mailHost, port: env.mailPort, secure: env.mailPort === 465, requireTLS: env.mailPort !== 465 && env.mailHost !== '127.0.0.1',
          auth: { user: env.mailUser, pass: env.mailPassword }, connectionTimeout: 8000, socketTimeout: 12_000,
        });
        await sender.sendMail({ from: { name: 'Waivnest', address: env.mailFrom }, to: m.to_email, subject: m.subject, text: m.body });
        await tx`delete from waivnest.mails where id = ${m.id}`;
      } catch (e) {
        console.error('email not sent:', e instanceof Error ? e.message : e);
        await tx`update waivnest.mails set tries = tries + 1 where id = ${m.id}`;
        return false;
      }
      return true;
    });
    if (!again) return;
  }
}
