-- Every row belongs to one home. Members of that home may read it. Nobody writes from a browser:
-- there are no insert, update or delete policies at all, and the rights themselves are revoked.

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  avatar text not null,
  job text not null default 'engineer',
  adult_confirmed_at timestamptz not null,
  created_at timestamptz not null default now()
);
create table homes (
  id uuid primary key default gen_random_uuid(),
  time_zone text not null default 'UTC',
  created_at timestamptz not null default now()
);
create table home_members (
  home_id uuid not null references homes on delete cascade,
  member_id uuid not null unique references profiles on delete cascade,
  seat smallint not null check (seat in (0, 1)),
  joined_at timestamptz not null default now(),
  cared_at timestamptz not null default now(),
  welcome smallint not null default 0,
  place jsonb,
  primary key (home_id, member_id),
  unique (home_id, seat)               -- two seats, so there is never a third member
);
create table invites (
  code text primary key,
  home_id uuid not null references homes on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz
);
create table join_requests (
  member_id uuid primary key references profiles on delete cascade,
  home_id uuid not null references homes on delete cascade,
  at timestamptz not null default now()
);
create table wallets (
  member_id uuid primary key references profiles on delete cascade,
  home_id uuid not null references homes on delete cascade,
  coins integer not null default 0 check (coins >= 0),
  hearts double precision not null default 0 check (hearts >= 0),
  costs_at timestamptz not null default now()
);
create table ledger (
  id integer generated always as identity primary key,
  home_id uuid not null references homes on delete cascade,
  member_id uuid not null references profiles on delete cascade,
  amount integer not null,
  why text not null,
  key text not null,
  day date not null,
  at timestamptz not null default now(),
  unique (member_id, key)
);
create table bond_state (
  home_id uuid primary key references homes on delete cascade,
  bond double precision not null default 30 check (bond between 0 and 100),
  settled_at timestamptz not null default now()
);
create table care_events (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references homes on delete cascade,
  actor_id uuid not null references profiles on delete cascade,
  paired boolean not null,
  care text not null,
  gain double precision not null,
  day date not null,
  reaction text check (reaction in ('loved', 'nice', 'not_for_me')),
  at timestamptz not null default now()
);
create table health_state (
  member_id uuid primary key references profiles on delete cascade,
  home_id uuid not null references homes on delete cascade,
  energy double precision not null, food double precision not null, hygiene double precision not null,
  fitness double precision not null, mood double precision not null
);
create table owned_items (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references homes on delete cascade,
  owner_id uuid not null references profiles on delete cascade,
  item text not null,
  state text not null default 'stored' check (state in ('stored', 'wrapped')),
  at timestamptz not null default now()
);
create table gifts (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references homes on delete cascade,
  from_id uuid not null references profiles on delete cascade,
  to_id uuid not null references profiles on delete cascade,
  owned_id uuid not null unique references owned_items on delete cascade,
  card text not null default '' check (char_length(card) <= 200),
  state text not null default 'carried' check (state in ('carried', 'placed', 'opened')),
  place text,
  care_id uuid references care_events on delete set null,
  at timestamptz not null default now(),
  opened_at timestamptz
);
create table meals (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references homes on delete cascade,
  recipe text not null,
  quality double precision not null,
  cooks uuid[] not null,
  state text not null default 'carried' check (state in ('carried', 'placed', 'eaten', 'washed')),
  place text,
  care_id uuid references care_events on delete set null,
  at timestamptz not null default now()
);
create table work_sessions (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references homes on delete cascade,
  member_id uuid not null references profiles on delete cascade,
  job text not null,
  tasks text[] not null,
  quality double precision,
  pay integer,
  day date not null,
  at timestamptz not null default now(),
  ended_at timestamptz
);
create table messages (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references homes on delete cascade,
  from_id uuid not null references profiles on delete cascade,
  text text not null check (char_length(text) between 1 and 500),
  at timestamptz not null default now()
);
create index on ledger (home_id, day);
create index on care_events (home_id, at);
create index on messages (home_id, at);
create index on work_sessions (member_id, day);

-- The ledger is append-only. Only erasing a whole home or person may remove its lines.
create function ledger_is_append_only() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' and current_setting('app.erase', true) = 'on' then return old; end if;
  raise exception 'the ledger is append-only';
end $$;
create trigger ledger_append_only before update or delete on ledger for each row execute function ledger_is_append_only();

create function my_home() returns uuid language sql stable security definer set search_path = '' as
  $$ select home_id from public.home_members where member_id = auth.uid() $$;
revoke all on function my_home() from public;
grant execute on function my_home() to authenticated;

do $$ declare t text; begin
  foreach t in array array['profiles', 'homes', 'home_members', 'invites', 'join_requests', 'wallets', 'ledger', 'bond_state', 'care_events',
    'health_state', 'owned_items', 'gifts', 'meals', 'work_sessions', 'messages'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select on %I to authenticated', t);
    if t = 'profiles' then
      execute 'create policy read_own_home on profiles for select to authenticated using (id = (select auth.uid()) or id in (select m.member_id from home_members m where m.home_id = (select my_home())))';
    elsif t = 'homes' then
      execute 'create policy read_own_home on homes for select to authenticated using (id = (select my_home()))';
    else
      execute format('create policy read_own_home on %I for select to authenticated using (home_id = (select my_home()))', t);
    end if;
  end loop;
end $$;
grant usage on schema public to authenticated;
