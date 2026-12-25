-- Waivnest schema. Lives in its own schema so a hosted Postgres never exposes it through a public REST API.
create schema if not exists waivnest;
set search_path to waivnest;

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email) and length(email) <= 254),
  name text not null check (length(name) between 2 and 80),
  area text not null default '',
  password_hash text not null,
  recovery_hash text not null,
  role text not null default 'rescuer' check (role in ('rescuer', 'admin')),
  created_at timestamptz not null default now()
);

create table sessions (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null
);
create index sessions_user on sessions (user_id);

create table photos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references users on delete cascade,
  bytes bytea not null check (octet_length(bytes) <= 600000),
  width int not null,
  height int not null,
  created_at timestamptz not null default now()
);

create table pets (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  slug text not null unique,
  owner_id uuid not null references users,
  name text not null check (length(name) between 1 and 40),
  species text not null check (species in ('dog', 'cat')),
  age_months int not null check (age_months between 0 and 300),
  sex text not null check (sex in ('male', 'female')),
  size text not null check (size in ('small', 'medium', 'large')),
  coat text not null check (coat in ('short', 'medium', 'long')),
  mixed boolean not null default true,
  health text not null check (health in ('healthy', 'minor', 'serious')),
  vaccinated boolean not null default false,
  dewormed boolean not null default false,
  sterilised boolean not null default false,
  fee_sen int not null check (fee_sen between 0 and 100000),
  photo_count int not null default 1 check (photo_count between 0 and 30),
  story text not null default '' check (length(story) <= 2000),
  area text not null default '',
  photo_ids uuid[] not null default '{}' check (cardinality(photo_ids) <= 5),
  photo_path text,
  photo_alt text not null default '',
  photo_credit text not null default '',
  photo_focus text not null default '50% 30%',
  sample boolean not null default false,
  review text not null default 'waiting' check (review in ('waiting', 'approved', 'rejected')),
  status text not null default 'listed' check (status in ('listed', 'chosen', 'adopted', 'withdrawn')),
  p30 real not null check (p30 between 0 and 1),
  p30_covered real not null check (p30_covered >= p30 and p30_covered <= 1),
  p100 real not null check (p100 between 0 and 1),
  model_version text not null,
  listed_at timestamptz not null default now(),
  adopted_at timestamptz
);
create index pets_owner on pets (owner_id);
create index pets_public on pets (status, review, p100 desc);

create table gifts (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  amount_sen int not null check (amount_sen between 2000 and 2500000),
  pet_id uuid references pets,
  donor_name text not null default '' check (length(donor_name) <= 60),
  live boolean not null,
  provider text not null check (provider in ('stripe', 'test')),
  provider_ref text unique,
  payment_intent text,
  status text not null default 'pending' check (status in ('pending', 'received', 'refunded', 'failed')),
  utm jsonb not null default '{}',
  created_at timestamptz not null default now(),
  received_at timestamptz,
  refunded_at timestamptz,
  used_sen int not null default 0 check (used_sen >= 0),
  refunded_sen int not null default 0 check (refunded_sen >= 0),
  check (used_sen + refunded_sen <= amount_sen)
);
create index gifts_open on gifts (received_at) where status = 'received';

create table covers (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references pets,
  amount_sen int not null check (amount_sen > 0),
  status text not null default 'open' check (status in ('open', 'used', 'expired')),
  opened_at timestamptz not null default now(),
  expires_at timestamptz not null,
  extended boolean not null default false,
  closed_at timestamptz
);
create unique index covers_one_open on covers (pet_id) where status = 'open';

create table applications (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  pet_id uuid not null references pets,
  name text not null check (length(name) between 2 and 80),
  contact text not null check (length(contact) <= 120),
  home text not null check (home in ('house', 'flat', 'other')),
  message text not null default '' check (length(message) <= 1000),
  status text not null default 'new' check (status in ('new', 'chosen', 'adopted', 'declined', 'withdrawn')),
  adopter_confirmed_at timestamptz,
  rescuer_confirmed_at timestamptz,
  created_at timestamptz not null default now()
);
create index applications_pet on applications (pet_id);
create unique index applications_one_chosen on applications (pet_id) where status = 'chosen';

-- Money given for one pet by name and not spent yet. It is kept for that pet for 30 days, for as long as a cover on it is open, and never after a cover on it has ended.
create view named_money with (security_invoker = true) as
  select g.pet_id, sum(g.amount_sen - g.used_sen - g.refunded_sen)::int as named_sen, min(g.received_at) as named_at
  from gifts g left join (select pet_id, max(closed_at) as at from covers where status = 'expired' group by pet_id) e on e.pet_id = g.pet_id
  where g.pet_id is not null and g.status = 'received' and g.amount_sen > g.used_sen + g.refunded_sen
    and (g.received_at > now() - interval '30 days' or exists (select 1 from covers c where c.pet_id = g.pet_id and c.status = 'open'))
    and (e.at is null or g.received_at > e.at)
  group by g.pet_id;

create table payouts (
  id uuid primary key default gen_random_uuid(),
  cover_id uuid not null unique references covers,
  pet_id uuid not null references pets,
  rescuer_id uuid not null references users,
  amount_sen int not null check (amount_sen > 0),
  live boolean not null,
  status text not null default 'due' check (status in ('due', 'paid', 'cancelled')),
  due_at timestamptz not null,
  paid_at timestamptz,
  reference text not null default '',
  created_at timestamptz not null default now()
);

create table gift_uses (
  gift_id uuid not null references gifts,
  payout_id uuid not null references payouts,
  amount_sen int not null check (amount_sen > 0),
  primary key (gift_id, payout_id)
);

-- One line per event. Each line carries the hash of the line before it.
create table ledger (
  seq bigint primary key,
  at timestamptz not null,
  kind text not null check (kind in ('gift', 'refund', 'cover_opened', 'cover_extended', 'cover_expired', 'adopted', 'payout', 'payout_cancelled')),
  amount_sen int not null default 0,
  balance_sen bigint not null check (balance_sen >= 0),
  pet text not null default '',
  ref text not null default '',
  live boolean not null,
  prev_hash text not null,
  hash text not null
);
create function ledger_is_append_only() returns trigger language plpgsql as $$
begin
  raise exception 'ledger lines cannot be changed or removed';
end $$;
create trigger ledger_no_change before update or delete on ledger for each row execute function ledger_is_append_only();
create trigger ledger_no_truncate before truncate on ledger for each statement execute function ledger_is_append_only();

create table webhook_events (
  id text primary key,
  received_at timestamptz not null default now()
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 80),
  contact text not null check (length(contact) <= 120),
  body text not null check (length(body) between 10 and 2000),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);

create table rate_limits (
  key text not null,
  slot bigint not null,
  hits int not null default 1,
  primary key (key, slot)
);

create table settings (
  key text primary key,
  value text not null
);

-- No table is readable through any role but the app's own.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'waivnest' loop
    execute format('alter table waivnest.%I enable row level security', t);
  end loop;
end $$;
revoke all on schema waivnest from public;
