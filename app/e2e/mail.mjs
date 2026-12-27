/**
 * Email, seen from a browser: confirm an address, then set a new password by link.
 * It opens a small local mailbox itself. Start the site with
 * MAIL_USER=waivnest@example.com MAIL_PASSWORD=local MAIL_HOST=127.0.0.1 MAIL_PORT=2525 npm start
 */
import { createServer } from 'node:net';
import { base, finish, launch, ok, watch } from './lib.mjs';
let inbox = '';
createServer((c) => {
  let data = false;
  c.write('220 box\r\n');
  c.on('error', () => {});
  c.on('data', (b) => {
    for (const l of b.toString().split('\r\n')) {
      if (data) { if (l === '.') { data = false; c.write('250 ok\r\n'); } else inbox += `${l}\n`; continue; }
      if (/^EHLO/.test(l)) c.write('250-box\r\n250 AUTH PLAIN\r\n');
      else if (/^AUTH/.test(l)) c.write('235 ok\r\n');
      else if (/^DATA/.test(l)) { data = true; c.write('354 go\r\n'); }
      else if (/^QUIT/.test(l)) c.end('221 bye\r\n');
      else if (l) c.write('250 ok\r\n');
    }
  });
}).listen(2525, '127.0.0.1');

const b = await launch();
const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
p.setDefaultTimeout(8000); watch(p, 'mail');
const see = async (text) => { try { await p.getByText(text).first().waitFor(); return true; } catch { return false; } };
const last = async (kind) => { await p.waitForTimeout(1000); return base + [...inbox.replace(/=\r?\n/g, '').replace(/=3D/g, '=').matchAll(new RegExp(`/${kind}/[\\w-]+`, 'g'))].at(-1)[0]; };
const email = `mail-${Date.now()}@example.com`;
await p.goto(`${base}/join`);
await p.getByLabel('Your name or shelter').fill('Mail Paws'); await p.getByLabel('Town or state').fill('Ipoh');
await p.getByLabel('Email').fill(email); await p.getByLabel('Password', { exact: true }).fill('a long password 9');
await p.getByRole('button', { name: 'Create account' }).click(); await see('Your account is ready');
await p.goto(`${base}/desk`);
ok(await see('Confirm your email'), 'the desk asks for the email to be confirmed');
const confirm = await last('confirm-email');
await p.goto(confirm); await p.getByRole('button', { name: 'Confirm my email' }).click();
ok(await see('Your email is confirmed'), 'the link confirms the email');
await p.goto(confirm); ok(await see('This link no longer works'), 'the link works once');
await p.goto(`${base}/desk`); ok(!(await p.getByText('Confirm your email').count()), 'the desk stops asking');
await p.getByRole('button', { name: 'Sign out' }).click(); await p.waitForURL(`${base}/`);
for (const who of ['nobody@example.com', email]) {
  await p.goto(`${base}/recover`); await p.getByLabel('Email').first().fill(who); await p.getByRole('button', { name: 'Email me a link' }).click();
  ok(await see('If this email has an account'), `the answer is the same for ${who === email ? 'a known' : 'an unknown'} email`);
}
await p.goto(await last('recover')); await p.getByLabel('New password').fill('a newer password 9'); await p.getByRole('button', { name: 'Set new password' }).click();
ok(await see('Your password is changed') && /^[A-Z2-9-]{24}$/.test((await p.locator('.panel.big').textContent()).trim()), 'the link sets a new password and shows the new recovery code');
ok(!inbox.includes('nobody@example.com'), 'an email without an account gets nothing');
await finish(b);
