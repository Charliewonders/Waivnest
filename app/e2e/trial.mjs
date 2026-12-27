/** Walks the public trial: two pets enter, one donor promises, a public random number picks, and everybody can check it. Needs e2e/beacon.mjs running and BEACON_TEST_HOST set for the site. */
import { createHash } from 'node:crypto';
import postgres from 'postgres';
import { base, finish, launch, ok, watch } from './lib.mjs';

const sql = postgres(process.env.DATABASE_URL, { prepare: false, onnotice: () => {} });
const b = await launch();
let direct = 0;
const person = async (name, size = { width: 1280, height: 900 }) => {
  const c = await b.newContext({ viewport: size, permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage(); p.setDefaultTimeout(9000); watch(p, name);
  // The visitor's browser asks drand itself. Here the stand-in answers in its place.
  await c.route('https://api.drand.sh/**', async (r) => { direct++; const a = await fetch(r.request().url().replace('https://api.drand.sh', 'http://localhost:3999')); await r.fulfill({ status: a.status, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: await a.text() }); });
  return p;
};
const shot = async (p, name) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }); };
const see = async (p, text) => { try { await p.getByText(text, { exact: false }).first().waitFor({ timeout: 9000 }); return true; } catch { return false; } };
const tag = Date.now().toString(36);

// Nothing real yet: the page says so, and a draw can be tried.
const donor = await person('donor');
await donor.goto(`${base}/trial`);
const empty = !(await sql`select 1 from waivnest.trial_pairs where status <> 'left'`).length;
if (empty) ok(await see(donor, 'examples never count here'), 'without real pairs the page says that examples never count');
await donor.getByRole('button', { name: 'Draw between them' }).click();
ok(await see(donor, 'decides.'), 'the number that decides is named before it is out');
const named = (await donor.locator('.draw-says').innerText()).match(/Number ([\d,]+)/)[1].replaceAll(',', '');
ok(await see(donor, 'gets the promise.'), 'a draw with two example pets ends with one of them');
const text = await donor.locator('.draw-says').innerText();
ok(text.replaceAll(',', '').includes(`number ${named}`), 'the number that was named is the one that is used');
const shown = text.replace(/\s/g, '').match(/[0-9a-f]{64}/)[0];
const first = createHash('sha256').update(`${shown}:EXAMPLE`).digest()[0];
ok(text.includes(`gave ${first}.`) && text.includes(`${first % 2 ? 'Puteri' : 'Raja'} gets the promise`), 'the pick follows from the number by the published rule');
ok(direct > 0, 'the browser asks for the number itself, not through our server');
ok((await donor.locator('.draw-says a').getAttribute('href')).endsWith(`/public/${named}`), 'the number is linked at its source');
await shot(donor, 'trial-try');

// A rescuer with a checked payment page enters two similar pets.
const rescuer = await person('rescuer');
await rescuer.goto(`${base}/join`);
await rescuer.getByLabel('Your name or shelter').fill('Quiet Paws'); await rescuer.getByLabel('Town or state').fill('Klang'); await rescuer.getByLabel('Email').fill(`trial-${tag}@example.com`); await rescuer.getByLabel('Password', { exact: true }).fill('a long password 1');
await rescuer.getByRole('button', { name: 'Create account' }).click(); await see(rescuer, 'Your account is ready');
const [u] = await sql`update waivnest.users set pay_url = 'https://shelter.example.org/pay', pay_name = 'Quiet Paws Society', pay_checked_at = now() where email = ${`trial-${tag}@example.com`} returning id`;
const code = () => [...Array(6)].map(() => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
const add = async (name, photo, p30) => { const c = code(); return (await sql`insert into waivnest.pets ${sql({ code: c, slug: `${name.toLowerCase()}-${c.toLowerCase()}`, owner_id: u.id, name, species: 'cat', age_months: 40, sex: 'female', size: 'medium', coat: 'short', health: 'healthy', area: 'Klang', story: 'Calm and clean.', fee_sen: 20000, p30, p30_covered: p30 + 0.02, p100: 0.6, model_version: 'x', review: 'approved', photo_path: photo, photo_alt: `${name}, a cat`, photo_count: 1 })} returning id, slug`)[0]; };
const a = await add('Bina', '/pets/animal-10.webp', 0.31), c = await add('Tika', '/pets/animal-07.webp', 0.33);
await rescuer.goto(`${base}/desk#trial`);
ok(await see(rescuer, 'Bina and Tika') || await see(rescuer, 'Tika and Bina'), 'the desk finds two similar pets');
await shot(rescuer, 'trial-desk-offer');
await rescuer.getByRole('button', { name: 'Enter the two' }).first().click();
await rescuer.locator('dialog[open]').getByRole('button', { name: 'Enter the two' }).click();
ok(await see(rescuer, 'Waiting for a donor.'), 'the pair is in');
await rescuer.getByRole('button', { name: 'Take out' }).click();
ok(await rescuer.getByRole('button', { name: 'Enter the two' }).first().waitFor({ timeout: 9000 }).then(() => true, () => false), 'and can leave while no donor has promised');
await rescuer.getByRole('button', { name: 'Enter the two' }).first().click(); await rescuer.locator('dialog[open]').getByRole('button', { name: 'Enter the two' }).click(); await see(rescuer, 'Waiting for a donor.');
await shot(rescuer, 'trial-desk-in');
await rescuer.goto(`${base}/desk/${a.id}`);
ok(await see(rescuer, 'is in the trial with') && !(await rescuer.getByRole('button', { name: 'Remove listing' }).count()), 'a pet in the trial shows its pair and cannot be changed');

// A donor promises for the two without choosing.
await donor.goto(`${base}/pets/${a.slug}`);
ok(!(await donor.getByRole('link', { name: 'Promise Bina’s fee' }).count()), 'nobody can promise the fee of one of them');
await shot(donor, 'trial-pet');
await donor.goto(`${base}/promise?pet=${a.slug}`); ok(donor.url().includes('/pets/'), 'not by typing the address either');
await donor.goto(`${base}/trial`);
await donor.locator('a.row', { hasText: 'Quiet Paws' }).first().click(); await donor.waitForURL(/promise\?pair=/);
const pairCode = new URL(donor.url()).searchParams.get('pair');
await shot(donor, 'trial-promise');
await donor.getByLabel('Your name').fill('Sam Lee'); await donor.getByLabel('WhatsApp number or email').fill('+60123456789');
await donor.getByRole('button', { name: /^Promise up to RM/ }).click();
ok(await see(donor, 'Answer one message to start your promise'), 'the promise waits until the donor has answered');
await rescuer.goto(`${base}/desk/${c.id}`);
ok(await see(rescuer, 'Sam Lee wants to promise up to'), 'the rescuer sees the donor on both pets’ pages');
const wa = await rescuer.getByRole('link', { name: 'Write to Sam Lee' }).getAttribute('href');
await donor.goto(new URL(wa).searchParams.get('text').match(/https?:\S+confirm\/\S+/)[0]);
ok(await see(donor, 'a public random number picks one of the two'), 'the donor is told that a draw decides');
await donor.getByRole('button', { name: 'Confirm my promise' }).click();
ok(await see(donor, 'The draw is running'), 'the draw starts');
const before = (await donor.locator('.lead').first().innerText()).match(/number ([\d,]+)/)[1];
await shot(donor, 'trial-drawing');
ok(await donor.getByRole('heading', { name: /^The draw picked/ }).waitFor({ timeout: 40000 }).then(() => true, () => false), 'the page shows the picked pet by itself');
ok((await donor.locator('main').innerText()).includes(`number ${before}`), 'by the number that was named before');
const won = (await donor.locator('h1').innerText()).includes('Bina') ? a : c, lost = won === a ? c : a;
await shot(donor, 'trial-picked');
await donor.goto(`${base}/pets/${lost.slug}`); ok(await see(donor, `Ask to adopt ${lost === a ? 'Bina' : 'Tika'}`) && !(await donor.getByRole('link', { name: /^Promise/ }).count()), 'the other pet stays listed and takes no promise for now');
await donor.goto(`${base}/pets/${won.slug}`); ok(await see(donor, 'A donor has promised to pay Quiet Paws'), 'the picked pet shows its promise');

// Anybody can repeat the draw.
direct = 0;
await donor.goto(`${base}/trial#draws`);
await donor.getByRole('button', { name: 'Check every draw' }).click();
ok(await see(donor, 'draws match'), 'every draw can be repeated in the browser');
ok(direct > 0 && await see(donor, 'from drand itself'), 'with numbers fetched from the source');
await shot(donor, 'trial-drawn');
await donor.context().route('**/api/trial', async (r) => { const j = await (await r.fetch()).json(); const p = j.pairs.find((x) => x.code === pairCode); p.picked_pet = p.picked_pet === p.first_pet ? p.second_pet : p.first_pet; await r.fulfill({ json: j }); });
await donor.reload(); await donor.getByRole('button', { name: 'Check every draw' }).click();
ok(await see(donor, 'does not match its public random number'), 'and a changed pick is found out');
const csv = await (await donor.request.get(`${base}/api/trial?format=csv`)).text();
ok(csv.includes(pairCode) && !/Quiet Paws|Sam Lee|60123456789/.test(csv), 'the download has every pair and nobody’s name');
await donor.goto(`${base}/ledger`); ok(await see(donor, `Draw set for pair ${pairCode}`), 'the ledger names the number before the draw');

// The 30 days are over, and the rescuer is asked about both pets alike.
await sql.unsafe(`alter table waivnest.trial_pairs disable trigger trial_fixed; update waivnest.trial_pairs set closes_at = now() - interval '1 day' where code = '${pairCode}'; alter table waivnest.trial_pairs enable trigger trial_fixed`);
await rescuer.goto(`${base}/desk`);
ok(await rescuer.getByRole('link', { name: 'Tell us about Bina' }).isVisible() && await rescuer.getByRole('link', { name: 'Tell us about Tika' }).isVisible(), 'the rescuer is asked about both pets');
await rescuer.goto(`${base}/desk/${lost.id}`);
await shot(rescuer, 'trial-desk-ask');
await rescuer.getByRole('button', { name: 'Was still waiting' }).click(); await rescuer.locator('dialog[open]').getByRole('button', { name: 'Yes, still waiting' }).click();
ok(await see(rescuer, 'was still waiting.'), 'the answer is noted');
await rescuer.goto(`${base}/desk/${won.id}`);
await rescuer.getByRole('button', { name: /^Went home by/ }).click(); await rescuer.locator('dialog[open]').getByRole('button', { name: 'Yes, take it off the list' }).click(); await rescuer.waitForURL(/\/desk$/);
await sql.unsafe(`alter table waivnest.trial_pairs disable trigger trial_fixed; update waivnest.trial_pairs set final_at = now() where code = '${pairCode}'; alter table waivnest.trial_pairs enable trigger trial_fixed`);
await sql`delete from waivnest.settings where key = 'synced_at'`;
await donor.goto(`${base}/trial`);
ok(await see(donor, `of 200`) && await see(donor, 'Too early to say') && (await donor.locator('tr', { hasText: pairCode }).innerText()).includes('Not home'), 'the result is shown, with a warning that it is too early');
await shot(donor, 'trial-result');
ok((await donor.request.get(`${base}/api/beacon/99999999999`)).status() === 404 && (await donor.request.get(`${base}/api/beacon/abc`)).status() === 404, 'a number that is not out is not given');
await sql.end();
await finish(b);
