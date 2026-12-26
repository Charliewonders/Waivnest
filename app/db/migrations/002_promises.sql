-- Fees that a donor pays straight to the rescuer. Waivnest records the promise and the answer, and never holds this money.
alter table waivnest.users
  add column pay_name text not null default '' check (length(pay_name) <= 100),
  add column pay_url text not null default '' check (length(pay_url) <= 300 and (pay_url = '' or pay_url ~ '^https://' or pay_url = '/example-payment')),
  add column pay_checked_at timestamptz,
  add check (pay_checked_at is null or pay_url <> '');

create table waivnest.promises (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  code text not null unique check (code ~ '^WN-[A-Z2-9]{6}$'),
  pet_id uuid not null references waivnest.pets,
  amount_sen int not null check (amount_sen between 1 and 100000),
  donor_name text not null check (length(donor_name) between 2 and 80),
  contact text not null check (length(contact) <= 254),
  status text not null default 'open' check (status in ('open', 'due', 'sent', 'kept', 'missed', 'ended')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  extended boolean not null default false,
  due_at timestamptz,
  closed_at timestamptz
);
create unique index promises_one_open on waivnest.promises (pet_id) where status = 'open';
create index promises_pet on waivnest.promises (pet_id);
alter table waivnest.promises enable row level security;

alter table waivnest.ledger drop constraint ledger_kind_check;
alter table waivnest.ledger add constraint ledger_kind_check check (kind in ('gift', 'refund', 'cover_opened', 'cover_extended', 'cover_expired', 'adopted', 'payout', 'payout_cancelled', 'promise_made', 'promise_ended', 'promise_kept', 'promise_missed'));
alter function waivnest.ledger_is_append_only() set search_path = '';

do $$ begin
  if exists (select from pg_roles where rolname = 'waivnest_app') then
    grant select, insert, update, delete on waivnest.promises to waivnest_app;
  end if;
end $$;
