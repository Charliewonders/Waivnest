/** Adds the example pets for the test site. Safe to run twice. Refuses to touch a live database. */
import { sql } from './db.mjs';
import { pets } from '../db/sample-pets.mjs';

const [mode] = await sql`select value from waivnest.settings where key = 'mode'`;
if (mode?.value === 'live') { console.error('This database holds real gifts. Example pets are for the test site only.'); process.exit(1); }

const homes = ['Klang Valley Foster Home', 'Hillside Rescue', 'Seaside Cat House', 'Old Town Shelter'];
const owners = [];
for (const [i, name] of homes.entries()) {
  // "!" can never match a password, so nobody can sign in to these example accounts.
  const email = `example-${i + 1}@waivnest.invalid`;
  const [old] = await sql`select id from waivnest.users where email = ${email} order by created_at limit 1`;
  const [u] = old ? [old] : await sql`insert into waivnest.users (email, name, area, password_hash, recovery_hash)
    values (${email}, ${`${name} (example)`}, '', '!', '!') returning id`;
  // One example rescuer is paid directly, so visitors can try a promise as well as a gift.
  if (i === 1) await sql`update waivnest.users set pay_name = ${name}, pay_url = '/example-payment', pay_checked_at = coalesce(pay_checked_at, now()) where id = ${u.id}`;
  owners.push(u.id);
}
let added = 0;
for (const [i, p] of pets.entries()) {
  const { owner, waited, ...row } = p;
  const rows = await sql`insert into waivnest.pets ${sql({ ...row, owner_id: owners[owner], sample: true, review: 'approved', p30: 0.5, p30_covered: 0.5, p100: 0.25, model_version: 'none', listed_at: new Date(Date.now() - waited * 86_400_000), code: `EXMP${'ABCDEFGHJKMN'[Math.floor(i / 8)]}${'23456789'[i % 8]}` })}
    on conflict (slug) do nothing returning id`;
  added += rows.length;
}
await sql`delete from waivnest.settings where key = 'synced_at'`;
console.log(`${added} example pets added`);
await sql.end();
