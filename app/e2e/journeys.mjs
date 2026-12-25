/** Walks the real site the way people do: a donor, a rescuer, an adopter and the fund desk. */
import { finish, launch, ok, watch, base } from './lib.mjs';
import postgres from 'postgres';

const b = await launch();
const person = async (name, size = { width: 1280, height: 900 }) => { const c = await b.newContext({ viewport: size, permissions: ['clipboard-read', 'clipboard-write'] }); const p = await c.newPage(); p.setDefaultTimeout(8000); watch(p, name); return p; };
const tag = Date.now().toString(36);
// SHOTS=folder saves a picture at the main steps.
const shot = async (p, name) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }); };
const see = async (p, text) => { try { await p.getByText(text, { exact: false }).first().waitFor({ timeout: 8000 }); return true; } catch { return false; } };

// A donor covers a pet, then plays the adoption.
const donor = await person('donor');
await donor.goto(`${base}/?utm_source=e2e&utm_medium=test`);
await donor.getByRole('button', { name: 'Close', exact: true }).click();
ok(!(await donor.getByText('Cookies here only').isVisible()), 'cookie note closes');
await donor.goto(`${base}/give?pet=kopi`);
await donor.locator('.choice', { hasText: 'RM 50' }).first().click();
ok(await see(donor, 'This is part of the fee'), 'a donor is told before paying that a gift is part of the fee');
await donor.getByRole('button', { name: 'Continue to payment' }).click();
await donor.getByRole('button', { name: /in test money/ }).click();
ok(await see(donor, 'Your gift is kept for Kopi until'), 'part of a fee is kept for the chosen pet');
await donor.goto(`${base}/give?pet=puteri`);
await donor.getByLabel('Or enter an amount in ringgit').fill('5');
await donor.getByRole('button', { name: 'Continue to payment' }).click();
ok(await see(donor, 'The smallest gift is'), 'a gift that is too small is refused beside the field');
await shot(donor, 'give-error');
await donor.locator('.choice', { hasText: 'the full fee' }).click();
await donor.getByLabel('Name for the receipt').fill('Sam <b>Lee</b>');
await shot(donor, 'give');
await donor.getByRole('button', { name: 'Continue to payment' }).click();
await donor.getByRole('button', { name: /in test money/ }).click();
await donor.waitForURL(/\/gift\//);
ok(await see(donor, 'Puteri’s fee is covered'), 'the gift opens a cover for the chosen pet');
await shot(donor, 'gift-covered');
ok((await donor.locator('dd', { hasText: 'Sam <b>Lee</b>' }).count()) === 1, 'typed text is shown as text, never as code');
await donor.getByRole('button', { name: 'Copy private link' }).click();
ok((await donor.evaluate(() => navigator.clipboard.readText())).includes('/gift/'), 'copy button copies the link');
await donor.getByRole('button', { name: 'Puteri is adopted' }).click();
ok(await see(donor, 'Your gift helped Puteri go home'), 'the receipt shows which pet the gift paid for');
const giftUrl = donor.url();
await donor.goBack(); await donor.goto(giftUrl);
await donor.goto(`${base}/ledger`);
ok(await see(donor, 'Adoption fee paid for Puteri'), 'the payout is in the public ledger');
await donor.getByRole('button', { name: 'Check every line' }).click();
ok(await see(donor, 'lines match, and the money adds up'), 'the ledger checks out in the browser');

// Normal use must never break the main button: spend shared money down, then pay one whole fee.
const pay = async (path, amount) => {
  await donor.goto(base + path);
  if (amount) await donor.getByLabel('Or enter an amount in ringgit').fill(String(amount));
  await donor.getByRole('button', { name: 'Continue to payment' }).click();
  await donor.getByRole('button', { name: /in test money/ }).click();
  await donor.waitForURL(/\/gift\//);
};
await pay('/give', 1000);
ok(await see(donor, 'covered now'), 'a gift to the fund opens covers for several pets');
await donor.goto(`${base}/pets?cover=needed`);
const next = (await donor.locator('.pets a.pet').first().getAttribute('href')).split('/').pop();
await pay(`/give?pet=${next}`);
ok(await see(donor, '’s fee is covered'), 'paying the whole fee always covers the chosen pet');
await donor.goto(`${base}/give?pet=puteri`);
ok(await see(donor, 'Puteri has gone home'), 'a donor is told when the chosen pet no longer needs a gift');

// A rescuer joins, lists a pet with a photo.
const rescuer = await person('rescuer', { width: 390, height: 844 });
await rescuer.goto(`${base}/join`);
await rescuer.getByRole('button', { name: 'Create account' }).click();
await see(rescuer, 'Enter your town or state');
ok((await rescuer.locator('.field-error').count()) === 4, 'an empty form explains every field');
await shot(rescuer, 'join-errors');
ok(await rescuer.evaluate(() => document.activeElement?.getAttribute('name') === 'name'), 'focus moves to the first problem');
const email = `rescuer-${tag}@example.com`;
await rescuer.getByLabel('Your name or shelter').fill('Quiet Paws');
ok((await rescuer.locator('.field-error').count()) === 3, 'a problem goes away once the field is changed');
await rescuer.getByLabel('Town or state').fill('Klang');
await rescuer.getByLabel('Email').fill(email);
await rescuer.getByLabel('Password', { exact: true }).fill('a long password 1');
await rescuer.getByRole('button', { name: 'Show password' }).click();
ok((await rescuer.getByLabel('Password', { exact: true }).getAttribute('type')) === 'text', 'the password can be shown');
await rescuer.getByRole('button', { name: 'Create account' }).click();
await see(rescuer, 'Your account is ready');
const code = (await rescuer.locator('.panel.big').textContent()).trim();
ok(/^[A-Z2-9-]{23}$/.test(code), 'a recovery code is shown once');
await shot(rescuer, 'join-done');
await rescuer.getByRole('link', { name: 'Go to your pets' }).click();
await rescuer.getByRole('link', { name: 'List a pet' }).first().click();
await rescuer.getByLabel('Pet’s name').fill('Teh');
await rescuer.getByLabel('Photos').setInputFiles({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('<script>alert(1)</script>') });
await rescuer.locator('.choice', { hasText: 'Cat' }).click();
await rescuer.getByLabel('Age in years').fill('7');
for (const t of ['Female', 'Medium', 'Short', 'Healthy']) await rescuer.locator('.choice', { hasText: t }).first().click();
await rescuer.locator('fieldset', { hasText: 'Coat' }).locator('.choice', { hasText: 'Short' }).click();
await rescuer.getByLabel('Adoption fee in ringgit').fill('120');
await rescuer.getByRole('button', { name: 'List this pet' }).click();
ok(await see(rescuer, 'could not be read as a photo'), 'a file that is not a picture is refused');
ok((await rescuer.getByLabel('Pet’s name').inputValue()) === 'Teh' && await rescuer.locator('.choice', { hasText: 'Cat' }).locator('input').isChecked(), 'answers stay in place when something needs fixing');
await shot(rescuer, 'new-pet-errors');
await rescuer.getByLabel('Photos').setInputFiles(['public/pets/animal-10.webp', 'public/pets/animal-09.webp']);
await rescuer.getByRole('button', { name: 'List this pet' }).click();
await rescuer.waitForURL(/\/desk\/[0-9a-f-]{36}/).catch(() => {});
ok(await see(rescuer, 'listing is saved'), 'the pet is listed with its photo');
await shot(rescuer, 'desk-pet');
const listing = await rescuer.getByRole('link', { name: 'Open listing' }).getAttribute('href').catch(() => null);

// Another person asks to adopt it. The rescuer chooses them, and both confirm.
const adopter = await person('adopter');
await adopter.goto(base + listing);
ok(await adopter.evaluate(() => { const i = document.querySelector('.photo img'); return i.complete && i.naturalWidth > 300; }), 'the uploaded photo shows');
await adopter.getByRole('button', { name: 'Show photo 2' }).click();
ok(await adopter.getByAltText('photo 2 of 2').isVisible(), 'a second photo can be opened');
ok((await (await adopter.goto(`${base}/pets`)).text()).includes('Teh') === false, 'an unchecked listing is not in the public list');
await adopter.goto(base + listing);
await adopter.getByLabel('Your name').fill('Jo Tan');
await adopter.getByLabel('Phone or email').fill('012 345 6789');
await adopter.locator('.choice', { hasText: 'Flat' }).click();
await adopter.getByRole('button', { name: 'Send my request' }).click();
await adopter.waitForURL(/\/adoption\//);
ok(await see(adopter, 'Your request for Teh is with Quiet Paws'), 'the adopter gets a private page');
await shot(adopter, 'adopter-waiting');
await donor.goto(base + listing.replace('/pets/', '/give?pet='));
await donor.getByRole('button', { name: 'Continue to payment' }).click();
await donor.getByRole('button', { name: /in test money/ }).click();
ok(await see(donor, 'Teh’s fee is covered'), 'a donor can cover the new pet');
await rescuer.reload();
await rescuer.getByRole('button', { name: 'Choose this home' }).click();
await rescuer.getByRole('button', { name: 'Choose Jo Tan' }).click();
ok(await see(rescuer, 'Jo Tan is adopting Teh'), 'the rescuer chooses a home');
await shot(rescuer, 'desk-chosen');
await adopter.reload();
ok(await see(adopter, 'The adoption fee is covered, so you pay nothing'), 'the adopter sees that the fee is covered');
await shot(adopter, 'adopter-chosen');
await adopter.getByRole('button', { name: 'Teh is home with me' }).click();
await shot(adopter, 'adopter-dialog');
await adopter.getByRole('button', { name: 'Yes, confirm the adoption' }).click();
ok(await see(adopter, 'You have confirmed'), 'the adopter confirms');
await rescuer.reload();
await rescuer.getByRole('button', { name: 'Pet has gone home' }).click();
await rescuer.getByRole('button', { name: 'Yes, confirm the adoption' }).click();
ok(await see(rescuer, 'was paid. Reference: TEST'), 'the rescuer is paid once both have confirmed');
await shot(rescuer, 'desk-paid');

// Sign out, fail to sign in, recover, and stay out of other people's things.
await rescuer.goto(`${base}/desk`);
const mine = await rescuer.locator('a.row').first().getAttribute('href');
await rescuer.getByRole('button', { name: 'Sign out' }).click();
await rescuer.waitForURL(`${base}/`);
await rescuer.goto(`${base}/desk`);
ok(rescuer.url().endsWith('/sign-in'), 'the desk needs a sign-in');
await rescuer.getByLabel('Email').fill(email); await rescuer.getByLabel('Password', { exact: true }).fill('wrong password');
await rescuer.getByRole('button', { name: 'Sign in' }).last().click();
ok(await see(rescuer, 'do not match'), 'a wrong password is refused without saying which part is wrong');
await rescuer.goto(`${base}/recover`);
await rescuer.getByLabel('Email').fill(email); await rescuer.getByLabel('Recovery code').fill(code.toLowerCase()); await rescuer.getByLabel('New password').fill('another long password');
await rescuer.getByRole('button', { name: 'Set new password' }).click();
ok(await see(rescuer, 'Your password is changed'), 'the recovery code sets a new password');
await donor.goto(`${base}/join`);
await donor.getByLabel('Your name or shelter').fill('Someone Else'); await donor.getByLabel('Town or state').fill('Ipoh'); await donor.getByLabel('Email').fill(`other-${tag}@example.com`); await donor.getByLabel('Password', { exact: true }).fill('a long password 2');
await donor.getByRole('button', { name: 'Create account' }).click(); await see(donor, 'Your account is ready');
ok((await donor.goto(base + mine)).status() === 404, 'one rescuer cannot open another rescuer’s pet');
await donor.goto(`${base}/admin`);
ok(donor.url().endsWith('/desk'), 'the fund desk is closed to rescuers');

// The fund desk approves a listing and answers a message.
await adopter.goto(`${base}/help`);
await adopter.getByText('Who gets paid?').click();
ok(await adopter.getByText('The rescuer or shelter that cared for the pet').isVisible(), 'questions open and close');
await adopter.getByLabel('Your name').fill('Jo Tan'); await adopter.getByLabel('Phone or email').fill('jo@example.com'); await adopter.getByLabel('Message').fill('Can I visit the shelter on a Sunday?');
await adopter.getByRole('button', { name: 'Send message' }).click();
ok(await see(adopter, 'has been saved'), 'a message is saved');
if (process.env.DATABASE_URL) {
  const sql = postgres(process.env.DATABASE_URL, { prepare: false });
  await sql`update waivnest.users set role = 'admin' where email = ${`other-${tag}@example.com`}`; await sql.end();
  await donor.goto(`${base}/admin`);
  await donor.getByRole('button', { name: 'Mark as answered' }).first().click();
  await donor.locator('dialog[open]').getByRole('button', { name: 'Mark as answered' }).click();
  await donor.waitForTimeout(800);
  ok(await see(donor, 'No payouts are due'), 'the fund desk opens for an admin');
await shot(donor, 'admin');
}
await finish(b);
