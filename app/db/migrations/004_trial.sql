-- The public trial: two similar pets of one rescuer, one promised fee, and a public random number that decides which of them gets it.
set search_path to waivnest;

create table trial_pairs (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^TR-[A-Z2-9]{6}$'),
  owner_id uuid not null references users,
  -- The pet whose own code comes first in the alphabet is always the first one, so nobody chooses the order.
  first_pet uuid not null references pets,
  second_pet uuid not null references pets,
  first_chance real not null check (first_chance between 0 and 1),
  second_chance real not null check (second_chance between 0 and 1),
  status text not null default 'open' check (status in ('open', 'sealed', 'drawn', 'done', 'left')),
  created_at timestamptz not null default now(),
  round bigint,
  draw_at timestamptz,
  randomness text check (randomness ~ '^[0-9a-f]{64}$'),
  signature text check (signature ~ '^[0-9a-f]{96}$'),
  picked smallint check (picked in (1, 2)),
  drawn_at timestamptz,
  closes_at timestamptz,
  final_at timestamptz,
  -- What the rescuer said about a pet whose adoption was not confirmed on the site.
  first_said text not null default '' check (first_said in ('', 'home', 'waiting', 'gone')),
  second_said text not null default '' check (second_said in ('', 'home', 'waiting', 'gone')),
  -- When the rescuer was asked where the two pets are, and reminded.
  asked_at timestamptz,
  reminded_at timestamptz,
  first_home boolean,
  second_home boolean,
  check (first_pet <> second_pet),
  check (status not in ('sealed', 'drawn', 'done') or (round is not null and draw_at is not null)),
  check (status not in ('drawn', 'done') or (randomness is not null and signature is not null and picked is not null and drawn_at is not null and closes_at is not null and final_at is not null)),
  check ((status = 'done') = (first_home is not null and second_home is not null))
);
-- A pet can be in the trial once. A pair that left before its draw does not count.
create unique index trial_first on trial_pairs (first_pet) where status <> 'left';
create unique index trial_second on trial_pairs (second_pet) where status <> 'left';
create index trial_owner on trial_pairs (owner_id);
alter table trial_pairs enable row level security;

-- Once a draw is fixed, neither the pair, its random number nor an answer about a pet can be changed, whatever the app does.
create function trial_is_fixed() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' or (old.first_pet, old.second_pet, old.code, old.first_chance, old.second_chance) is distinct from (new.first_pet, new.second_pet, new.code, new.first_chance, new.second_chance)
    or (old.round is not null and (old.round, old.draw_at) is distinct from (new.round, new.draw_at))
    or (old.picked is not null and (old.picked, old.randomness, old.signature, old.drawn_at, old.closes_at, old.final_at) is distinct from (new.picked, new.randomness, new.signature, new.drawn_at, new.closes_at, new.final_at))
    or (old.first_said <> '' and old.first_said <> new.first_said) or (old.second_said <> '' and old.second_said <> new.second_said)
    or (old.status in ('sealed', 'drawn', 'done') and new.status in ('open', 'left')) or (old.status = 'done' and new is distinct from old) then
    raise exception 'a trial pair cannot be changed after its draw is fixed, or removed';
  end if;
  return new;
end $$;
create trigger trial_fixed before update or delete on trial_pairs for each row execute function trial_is_fixed();

alter table promises add column pair_id uuid references trial_pairs;
alter table promises drop constraint promises_status_check;
alter table promises add constraint promises_status_check check (status in ('new', 'draw', 'open', 'home', 'due', 'sent', 'asked', 'kept', 'missed', 'ended'));

alter table ledger drop constraint ledger_kind_check;
alter table ledger add constraint ledger_kind_check check (kind in ('gift', 'refund', 'cover_opened', 'cover_extended', 'cover_expired', 'adopted', 'payout', 'payout_cancelled',
  'promise_made', 'promise_ended', 'promise_kept', 'promise_missed', 'trial_joined', 'trial_left', 'trial_sealed', 'trial_drawn', 'trial_said', 'trial_done'));

do $$ begin
  if exists (select from pg_roles where rolname = 'waivnest_app') then
    grant select, insert, update on waivnest.trial_pairs to waivnest_app;
  end if;
end $$;
