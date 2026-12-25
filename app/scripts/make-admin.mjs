import { sql } from './db.mjs';
const email = process.argv[2]?.toLowerCase();
if (!email) { console.error('Usage: npm run admin -- person@example.com'); process.exit(1); }
const rows = await sql`update waivnest.users set role = 'admin' where email = ${email} returning email`;
console.log(rows.length ? `${email} can now open the fund desk at /admin` : `No account uses ${email}. Join on the site first.`);
await sql.end();
