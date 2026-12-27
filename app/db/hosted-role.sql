-- Run once on a hosted Supabase database, after the migrations. It makes the role the website
-- signs in with and the two secrets it needs. The secrets are made here and shown to nobody.
create schema waivnest_keys;
revoke all on schema waivnest_keys from public;
create table waivnest_keys.keys (name text primary key, value text not null);
alter table waivnest_keys.keys enable row level security;
do $$
declare pw text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  execute format('create role waivnest_app login bypassrls password %L', pw);
  insert into waivnest_keys.keys values ('password', pw), ('secret', encode(extensions.gen_random_bytes(48), 'hex'));
end $$;
-- The role can read and write rows. It cannot change tables or switch off the ledger's lock.
grant usage on schema waivnest to waivnest_app;
grant select, insert, update, delete on all tables in schema waivnest to waivnest_app;
revoke update, delete on waivnest.ledger from waivnest_app;
revoke update, delete on waivnest.identity_checks from waivnest_app;
revoke all on waivnest.migrations from waivnest_app;
grant execute on all functions in schema waivnest to waivnest_app;
grant usage, select on all sequences in schema waivnest to waivnest_app;
