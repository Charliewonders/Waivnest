import { sql } from './db.mjs';
const email = process.argv[2]?.toLowerCase();
if (!email) { console.error('Usage: npm run admin -- person@example.com'); process.exit(1); }
const same = await sql`select id, name, created_at, email_checked_at from waivnest.users where email = ${email} order by created_at`;
if (same.length > 1 && !process.argv[3]) {
  console.error('More than one account uses this email. Run it again with the id of the right one:');
  for (const u of same) console.error(`  npm run admin -- ${email} ${u.id}   (${u.name}, joined ${u.created_at.toISOString().slice(0, 10)}${u.email_checked_at ? ', email confirmed' : ''})`);
  process.exit(1);
}
const rows = await sql`update waivnest.users set role = 'admin' where email = ${email} and id = ${process.argv[3] ?? same[0]?.id ?? null} returning email`;
console.log(rows.length ? `${email} can now open the fund desk at /admin` : `No account uses ${email}. Join on the site first.`);
await sql.end();
