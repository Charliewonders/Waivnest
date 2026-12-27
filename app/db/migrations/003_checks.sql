-- Checks that stand between a promise and real money: a donor who answers, a rescuer who is known,
-- a waiting period, and a person who decides when the two sides disagree. Also email, if it is set up.
set search_path to waivnest;

-- Two accounts may give the same email, because saying "this email is taken" would tell a stranger who has one.
-- Only one of them can prove that it owns the mailbox.
alter table users drop constraint users_email_key;
alter table users add column email_checked_at timestamptz, add column identity_at timestamptz;
create index users_email on users (email);
create unique index users_one_checked_email on users (email) where email_checked_at is not null;

-- How a person at the fund desk made sure who a rescuer is. Lines are only added.
create table identity_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users,
  checked_by uuid references users,
  proof text not null check (proof in ('registry', 'website', 'call', 'example')),
  looked_at text not null check (length(looked_at) between 3 and 300),
  reached text not null check (length(reached) between 3 and 300),
  created_at timestamptz not null default now()
);
create index identity_checks_user on identity_checks (user_id);

alter table applications
  add column contact_key text not null default '',
  add column adopter_from text[] not null default '{}',
  add column rescuer_from text not null default '',
  add column warnings text[] not null default '{}',
  add column held boolean not null default false,
  add column looked_by uuid references users;

alter table promises drop constraint promises_status_check;
alter table promises add constraint promises_status_check check (status in ('new', 'open', 'home', 'due', 'sent', 'asked', 'kept', 'missed', 'ended'));
alter table promises
  add column check_token text unique,
  add column pay_from timestamptz,
  add column from_key text not null default '',
  add column receipt text not null default '' check (length(receipt) <= 60),
  add column earlier_receipts text[] not null default '{}',
  add column sent_at timestamptz,
  add column denied_at timestamptz,
  add column decided text not null default '' check (decided in ('', 'paid', 'unpaid'));
create index promises_contact on promises (contact);
update promises set sent_at = now() where status = 'sent';

-- Emails that are waiting to be sent. A line is deleted as soon as it has gone out.
create table mails (
  id bigint generated always as identity primary key,
  to_email text not null,
  subject text not null,
  body text not null,
  tries int not null default 0,
  try_after timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Links sent by email, stored only as hashes.
create table mail_links (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  kind text not null check (kind in ('email', 'password')),
  expires_at timestamptz not null
);

alter table identity_checks enable row level security;
alter table mails enable row level security;
alter table mail_links enable row level security;
do $$ begin
  if exists (select from pg_roles where rolname = 'waivnest_app') then
    grant select, insert on waivnest.identity_checks to waivnest_app;
    grant select, insert, update, delete on waivnest.mails, waivnest.mail_links to waivnest_app;
  end if;
end $$;
