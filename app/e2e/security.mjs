/** Tries the usual ways in from outside: missing headers, forged messages, other people's things, bad input. */
import { base, ok, problems } from './lib.mjs';

const get = (path, init) => fetch(base + path, { redirect: 'manual', ...init });
const home = await get('/');
const h = home.headers;
const csp = h.get('content-security-policy') ?? '';
ok(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/.test(csp) && !/script-src[^;]*unsafe/.test(csp), 'scripts need a one-time code');
ok(csp.includes("frame-ancestors 'none'") && csp.includes("object-src 'none'") && csp.includes("base-uri 'self'"), 'no framing, plugins or base changes');
ok((await get('/')).headers.get('content-security-policy') !== csp, 'the one-time code changes on every page');
ok(h.get('x-content-type-options') === 'nosniff' && h.get('strict-transport-security') && !h.get('x-powered-by'), 'safe headers, nothing about the server');
const privatePage = await get('/gift/not-a-real-gift');
ok(privatePage.status === 404 && privatePage.headers.get('referrer-policy') === 'no-referrer' && /noindex/.test(privatePage.headers.get('x-robots-tag') ?? ''), 'private links are never indexed or passed on');
for (const p of ['/desk', '/desk/new', '/admin', '/desk/00000000-0000-4000-8000-000000000000']) {
  const r = await get(p); const text = await r.text();
  ok((r.status >= 300 && r.status < 400 && r.headers.get('location')?.endsWith('/sign-in')) || (text.includes('/sign-in') && !/Payouts due|List this pet/.test(text)), `${p} needs a sign-in`);
}
const job = await get('/api/upkeep');
ok(job.status === 401 || (await (await get('/api/upkeep', { headers: { authorization: 'Bearer ' } })).json()).done === false, 'strangers cannot run the daily job again and again');
ok([400, 404].includes((await get('/api/stripe', { method: 'POST', body: '{"type":"checkout.session.completed"}' })).status), 'an unsigned payment message is refused');
const attacks = ["' or 1=1 --", '%00', '<script>alert(1)</script>', '../../../../etc/passwd', '%', 'no-such-pet', '_'.repeat(500), '{{7*7}}', '\\'];
for (const a of attacks) {
  const q = encodeURIComponent(a);
  const codes = await Promise.all([get(`/api/search?q=${q}`), get(`/search?q=${q}`), get(`/pets?kind=${q}&fee=${q}&sort=${q}`), get(`/pets/${q}`), get(`/give?pet=${q}`), get(`/photo/${q}`), get(`/gift/${q}`)]).then((all) => all.map((r) => r.status));
  ok(codes.every((c) => c < 500) && codes[3] === 404, `strange input is handled: ${a.slice(0, 28)} ${codes.join(' ')}`);
}
ok(!(await (await get(`/search?q=${encodeURIComponent('"><img src=x onerror=alert(1)>')}`)).text()).includes('<img src=x'), 'search text is never run as code');
const forged = await get('/give', { method: 'POST', headers: { origin: 'https://evil.example', 'next-action': 'a'.repeat(42), 'content-type': 'text/plain' }, body: '[]' });
ok(forged.status >= 400, `a form sent from another site is refused (${forged.status})`);
for (const p of ['/.env', '/.git/config', '/.env.local', '/package.json', '/api/ledger/../../.env']) ok((await get(p)).status === 404, `${p} is not served`);
const csv = await (await get('/api/ledger?format=csv')).text();
ok(!/"[=+@]/.test(csv), 'the download has no spreadsheet formulas');
let stopped = false;
for (let i = 0; i < 8 && !stopped; i++) stopped = (await Promise.all(Array.from({ length: 20 }, () => get('/api/search?q=cat')))).some((r) => r.status === 429);
ok(stopped, 'too many searches in a minute are stopped');
console.log(problems.length ? `\n${problems.length} problems` : '\nall good');
process.exit(problems.length ? 1 : 0);
