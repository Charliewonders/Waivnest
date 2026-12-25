import { readdir, readFile } from 'node:fs/promises';
import { sql } from './db.mjs';

const dir = new URL('../db/migrations/', import.meta.url);
await sql`create schema if not exists waivnest`;
await sql`create table if not exists waivnest.migrations (name text primary key, applied_at timestamptz not null default now())`;
await sql`alter table waivnest.migrations enable row level security`;
const done = new Set((await sql`select name from waivnest.migrations`).map((r) => r.name));
for (const name of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
  if (done.has(name)) continue;
  const body = await readFile(new URL(name, dir), 'utf8');
  await sql.begin(async (tx) => {
    await tx.unsafe(body);
    await tx`insert into waivnest.migrations (name) values (${name})`;
  });
  console.log('applied', name);
}
await sql.end();
