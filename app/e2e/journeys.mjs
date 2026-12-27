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
ok(await see(donor, 'Puteri is home. Your gift paid RM'), 'the receipt shows which pet the gift paid for');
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
// Luna and Batu belong to the example rescuer who is paid directly, so the fund leaves them alone.
const next = (await donor.locator('.pets a.pet:not([href$=luna], [href$=batu])').first().getAttribute('href')).split('/').pop();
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
ok(/^[A-Z2-9-]{24}$/.test(code), 'a recovery code is shown once');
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

// The amount on the home page is the amount on the page behind it, also when the fee is above the limit.
{
  const limited = await person('home button');
  await limited.goto(base);
  const button = limited.locator('.hero .button').first();
  if (/Oyen/.test(await button.innerText())) { // give Oyen a cover, so the button moves to the next pet
    await limited.goto(`${base}/give?pet=oyen`);
    await limited.locator('.choice', { hasText: 'the full fee' }).click();
    await limited.getByRole('button', { name: 'Continue to payment' }).click();
    await limited.getByRole('button', { name: /in test money/ }).click();
    await limited.waitForURL(/\/gift\//);
    await limited.goto(base);
  }
  const words = await button.innerText(); const sum = words.match(/RM\s\d+/)?.[0];
  await button.click(); await limited.waitForURL(/\/(promise|give)\?/);
  const same = /^Promise/.test(words) ? limited.getByRole('button', { name: `Promise ${sum}`, exact: true }) : limited.locator('main').getByText(sum ?? 'no amount').first();
  ok(!!sum && await same.waitFor({ timeout: 8000 }).then(() => true, () => false), `the home button and the page behind it say the same amount: ${words}`);
}

// A fee paid without the fund: a donor promises, the pet goes home, the donor pays the rescuer.
await donor.goto(`${base}/pets/luna`);
await donor.getByRole('link', { name: 'Promise Luna’s fee' }).click();
await donor.waitForURL(/\/promise\?/);
await donor.getByLabel('Your name').fill('Sam Lee');
await donor.getByLabel('WhatsApp number or email').fill('7911 123456');
await donor.getByLabel('Your name').focus();
ok(await see(donor, 'with its country code'), 'a mistake is shown when the field is left, before the form is sent');
await Promise.all([donor.waitForResponse((r) => r.request().method() === 'POST'), donor.getByRole('button', { name: /^Promise RM/ }).click()]); await donor.waitForTimeout(300);
ok(await see(donor, 'like +60 12 345 6789'), 'a number from an unknown country is refused beside the field');
await donor.getByLabel('WhatsApp number or email').fill('012-3456789');
await donor.getByLabel('Your name').focus();
ok(await donor.waitForFunction(() => [...document.querySelectorAll('input')].some((i) => i.value === '+60 12 345 6789'), null, { timeout: 5000 }).then(() => true, () => false), 'a number is tidied however it was typed');
await donor.getByRole('button', { name: /^Promise RM/ }).click();
ok(await see(donor, 'You promised Luna’s fee') && await see(donor, 'There is nothing to pay yet'), 'a promise asks for no money');
await shot(donor, 'promise-open');
await donor.getByRole('button', { name: 'Luna is adopted' }).click();
ok(await see(donor, 'Luna is home. Pay RM'), 'the donor is asked to pay once the pet is home');
await donor.waitForTimeout(900); ok(await donor.evaluate(() => scrollY < 5), 'the page goes back up to the payment button');
await shot(donor, 'promise-due');
const [paying] = await Promise.all([donor.context().waitForEvent('page'), donor.getByRole('link', { name: 'Open payment page' }).click()]);
await paying.waitForLoadState(); ok(paying.url().endsWith('/example-payment'), 'the payment page opens in its own tab'); await paying.close();
await donor.getByRole('button', { name: /^I have paid/ }).click();
ok(await see(donor, 'You paid Luna’s adoption fee'), 'the promise is kept');
await shot(donor, 'promise-kept');

// The same with a rescuer behind it: payment page, check, promise, adoption, money received.
if (process.env.DATABASE_URL) {
  await rescuer.goto(`${base}/desk/payment`);
  await rescuer.getByLabel('Address of your payment page').fill('http://shelter.example.org');
  await rescuer.getByRole('button', { name: 'Save payment page' }).click();
  ok(await see(rescuer, 'starting with https://'), 'an unsafe payment address is refused');
  await rescuer.getByLabel('Address of your payment page').fill('https://shelter.example.org/pay');
  await rescuer.getByLabel('Name the donor will see there').fill('Quiet Paws Society');
  await rescuer.getByRole('button', { name: 'Save payment page' }).click();
  ok(await see(rescuer, 'Donors cannot see it yet'), 'a payment page waits for a check');
  await shot(rescuer, 'desk-payment');
  await rescuer.goto(`${base}/desk/new`);
  await rescuer.getByLabel('Pet’s name').fill('Bao');
  await rescuer.getByLabel('Photos').setInputFiles(['public/pets/animal-10.webp']);
  await rescuer.locator('.choice', { hasText: 'Cat' }).click();
  await rescuer.getByLabel('Age in years').fill('3');
  for (const t of ['Female', 'Medium', 'Healthy']) await rescuer.locator('.choice', { hasText: t }).first().click();
  await rescuer.locator('fieldset', { hasText: 'Coat' }).locator('.choice', { hasText: 'Short' }).click();
  await rescuer.getByLabel('Adoption fee in ringgit').fill('200');
  await rescuer.getByRole('button', { name: 'List this pet' }).click();
  await rescuer.waitForURL(/\/desk\/[0-9a-f-]{36}/);
  const bao = await rescuer.getByRole('link', { name: 'Open listing' }).getAttribute('href');
  const desk = await person('desk');
  await desk.goto(`${base}/join`);
  await desk.getByLabel('Your name or shelter').fill('Fund Desk'); await desk.getByLabel('Town or state').fill('Ipoh'); await desk.getByLabel('Email').fill(`desk-${tag}@example.com`); await desk.getByLabel('Password', { exact: true }).fill('a long password 3');
  await desk.getByRole('button', { name: 'Create account' }).click(); await see(desk, 'Your account is ready');
  const sql = postgres(process.env.DATABASE_URL, { prepare: false });
  await sql`update waivnest.users set role = 'admin' where email = ${`desk-${tag}@example.com`}`; await sql.end();
  await desk.goto(`${base}/admin`);
  const line = (text) => desk.locator('li.row', { hasText: text });
  const press = async (row, open, confirm) => { await line(row).getByRole('button', { name: open, exact: true }).click(); await line(row).getByRole('button', { name: confirm }).click(); };
  await press('Bao', 'Approve', 'Approve listing');
  ok(await see(desk, 'Check this rescuer’s payment page first'), 'a real pet is not listed to everyone before its payment page is checked');
  await shot(desk, 'admin-pages');
  await line('Quiet Paws Society').getByRole('button', { name: 'Approve', exact: true }).click();
  await line('Quiet Paws Society').getByRole('button', { name: 'Approve payment page' }).click();
  ok(await desk.locator('dialog[open]').isVisible(), 'a payment page cannot be approved without writing down who the rescuer is');
  await desk.locator('dialog[open]').getByLabel('What shows who they are').selectOption('registry');
  await desk.locator('dialog[open]').getByLabel('What you looked at').fill('Register of Societies entry');
  await desk.locator('dialog[open]').getByLabel('How you reached them').fill('Phone number in the register');
  await shot(desk, 'admin-proof');
  await desk.locator('dialog[open]').getByRole('button', { name: 'Approve payment page' }).click();
  ok(await see(desk, 'Checked '), 'a checked page stays on the desk, so that it can be taken down');
  await press('Bao', 'Approve', 'Approve listing');
  await line('Bao').waitFor({ state: 'detached' });
  await donor.goto(`${base}/pets`);
  ok((await donor.locator('.pets a.pet').first().textContent()).includes('Bao') && await see(donor, 'A promise for any other pet is real money'), 'a real pet comes first, and the site says which money is real');
  await shot(donor, 'pets-mixed');
  await donor.goto(base + bao);
  await donor.getByRole('link', { name: 'Promise Bao’s fee' }).click(); await donor.waitForURL(/\/promise\?/); // the pet page has a name box of its own
  await donor.getByLabel('Your name').fill('Sam Lee'); await donor.getByLabel('WhatsApp number or email').fill('+60123456789');
  await donor.getByRole('button', { name: /^Promise RM/ }).click();
  ok(await see(donor, 'Answer one message to start your promise'), 'a promise for a real pet waits until the donor has answered');
  const mineToo = donor.url();
  await shot(donor, 'promise-new');
  ok(!(await donor.content()).includes('/promise/confirm/'), 'the donor’s own page does not give the link away');
  await rescuer.reload();
  ok(await see(rescuer, 'Sam Lee wants to promise'), 'the rescuer sees who has to answer');
  const wa = await rescuer.getByRole('link', { name: 'Write to Sam Lee' }).getAttribute('href');
  ok(wa.startsWith('https://wa.me/60123456789?text='), 'the rescuer can write to the donor');
  await shot(rescuer, 'desk-new-promise');
  await donor.goto(new URL(wa).searchParams.get('text').match(/https?:\S+confirm\/\S+/)[0]);
  await shot(donor, 'promise-confirm');
  await donor.getByRole('button', { name: 'Confirm my promise' }).click();
  ok(await see(donor, 'You promised Bao’s fee'), 'a donor promises a real pet’s fee');
  await adopter.goto(base + bao);
  ok(await see(adopter, 'A donor has promised to pay Quiet Paws'), 'the listing says that the fee is promised');
  await adopter.getByLabel('Your name').fill('Jo Tan'); await adopter.getByLabel('Phone or email').fill('012 345 6789'); await adopter.locator('.choice', { hasText: 'Flat' }).click();
  await adopter.getByRole('button', { name: 'Send my request' }).click(); await adopter.waitForURL(/\/adoption\//);
  await rescuer.reload();
  await shot(rescuer, 'desk-promised');
  await rescuer.getByRole('button', { name: 'Choose this home' }).click(); await rescuer.getByRole('button', { name: 'Choose Jo Tan' }).click();
  await see(rescuer, 'Jo Tan is adopting Bao');
  await adopter.reload(); await adopter.getByRole('button', { name: 'Bao is home with me' }).click(); await adopter.getByRole('button', { name: 'Yes, confirm the adoption' }).click(); await see(adopter, 'You have confirmed');
  await rescuer.reload(); await rescuer.getByRole('button', { name: 'Pet has gone home' }).click(); await rescuer.getByRole('button', { name: 'Yes, confirm the adoption' }).click();
  ok(await see(rescuer, 'Sam Lee pays you RM 200 soon'), 'nobody is asked to pay during the wait');
  await shot(rescuer, 'desk-wait');
  await donor.goto(mineToo);
  ok(await see(donor, 'Bao has gone home') && !(await donor.getByRole('link', { name: 'Open payment page' }).count()), 'the donor sees no payment page during the wait');
  await shot(donor, 'promise-wait');
  await adopter.reload(); await see(adopter, 'Bao is yours'); await shot(adopter, 'adopter-wait');
  ok(await adopter.getByRole('button', { name: 'Bao is not with me' }).isVisible(), 'the adopter can say that the pet is not there');
  await desk.goto(`${base}/admin`);
  ok(await see(desk, 'First paid adoption from this rescuer'), 'the first paid adoption is held for the desk');
  await shot(desk, 'admin-adoption');
  const later = postgres(process.env.DATABASE_URL, { prepare: false });
  const dayPasses = async () => { await later`update waivnest.promises set pay_from = now() where status = 'home'`; await later`delete from waivnest.settings where key = 'synced_at'`; };
  await dayPasses(); await donor.reload();
  ok(await see(donor, 'Bao has gone home'), 'the wait being over is not enough while the desk has not looked');
  await press('Bao', 'It is real', 'Accept adoption'); await line('Bao').waitFor({ state: 'detached' });
  await dayPasses(); await rescuer.reload();
  ok(await see(rescuer, 'Sam Lee owes you RM'), 'the rescuer sees that the fee is due');
  await donor.goto(mineToo);
  ok((await donor.getByRole('link', { name: 'Open payment page' }).getAttribute('href')) === 'https://shelter.example.org/pay', 'the donor gets the checked payment page');
  await shot(donor, 'promise-due-real');
  await donor.getByRole('button', { name: /^I have paid/ }).click();
  await donor.getByLabel('Number on your receipt').fill('FPX 88-1234');
  await shot(donor, 'promise-receipt');
  await donor.getByRole('button', { name: 'Yes, it is paid' }).click();
  ok(await see(donor, 'The rescuer checks next'), 'a payment is not counted on the donor’s word alone');
  await rescuer.reload();
  await shot(rescuer, 'desk-sent');
  await rescuer.getByRole('button', { name: 'Not received' }).click(); await rescuer.locator('dialog[open] button[type=submit]').click(); await see(rescuer, 'owes you RM');
  await donor.reload(); await donor.getByRole('button', { name: 'I did pay, look into it' }).click(); await shot(donor, 'promise-dispute'); await donor.getByRole('button', { name: 'Look into it', exact: true }).click();
  ok(await see(donor, 'We are looking into your payment'), 'a donor who paid can have it looked into');
  await desk.reload();
  ok(await see(desk, 'Receipt FPX 88-1234'), 'the desk sees both sides and the receipt number');
  await shot(desk, 'admin-dispute');
  await rescuer.reload(); await shot(rescuer, 'desk-asked'); await later.end();
  await rescuer.getByRole('button', { name: 'Money received' }).click(); await rescuer.getByRole('button', { name: 'Yes, it arrived' }).click();
  ok(await see(rescuer, 'You received RM'), 'the rescuer confirms the money');
  await donor.goto(`${base}/ledger`);
  ok(await see(donor, 'paid straight to Bao’s rescuer, real money'), 'the ledger marks it as real money');
  await donor.getByRole('button', { name: 'Check every line' }).click();
  ok(await see(donor, 'lines match, and the money adds up'), 'the ledger still checks out');
  await shot(donor, 'ledger-real');
}

// An email that is already in use looks like any other on the sign-up form.
const stranger = await person('stranger');
await stranger.goto(`${base}/join`);
await stranger.getByLabel('Your name or shelter').fill('Nosy'); await stranger.getByLabel('Town or state').fill('Ipoh'); await stranger.getByLabel('Email').fill(email); await stranger.getByLabel('Password', { exact: true }).fill('a guess at a password');
await stranger.getByRole('button', { name: 'Create account' }).click();
ok(await see(stranger, 'Your account is ready'), 'the sign-up form does not say that an email has an account');
await stranger.goto(`${base}/desk`);
ok(await see(stranger, 'You may have joined twice') && !(await stranger.content()).includes('Teh'), 'and it shows nothing of that account');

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

// Removing a listing happens at once and can be undone.
await donor.goto(`${base}/desk/new`);
await donor.getByLabel('Pet’s name').fill('Susu'); await donor.getByLabel('Photos').setInputFiles(['public/pets/animal-09.webp']);
for (const t of ['Cat', 'Female', 'Small', 'Healthy']) await donor.locator('.choice', { hasText: t }).first().click();
await donor.locator('fieldset', { hasText: 'Coat' }).locator('.choice', { hasText: 'Short' }).click();
await donor.getByLabel('Age in years').fill('2 years'); await donor.getByLabel('Adoption fee in ringgit').fill('RM 90');
await donor.getByRole('button', { name: 'List this pet' }).click(); await donor.waitForURL(/\/desk\/[0-9a-f-]{36}/);
await donor.getByRole('button', { name: 'Remove listing' }).click();
ok(await see(donor, 'Susu’s listing is removed') && !(await donor.locator('a.row', { hasText: 'Susu' }).count()), 'a listing is removed at once');
await donor.getByRole('button', { name: 'Undo', exact: true }).click();
ok(await donor.locator('a.row', { hasText: 'Susu' }).waitFor({ timeout: 8000 }).then(() => true, () => false), 'and put back with one tap');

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
  ok(await see(donor, 'Marked as answered.') && await donor.getByRole('button', { name: 'Undo', exact: true }).isVisible(), 'an answered message can be put back');
  await donor.waitForTimeout(800);
  ok(await see(donor, 'No payouts are due'), 'the fund desk opens for an admin');
await shot(donor, 'admin');
}
await finish(b);
