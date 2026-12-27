-- Savings, tasks, vehicles, jobs, rents and notices, and a home that ends when both have left it.
alter table homes add column expires boolean not null default false, add column seen_at timestamptz not null default now();
alter table home_members add column left_at timestamptz;

-- What the prices of the funds are made from. Nobody but the server may ever see it.
create table private.market (id boolean primary key default true check (id), seed text not null, began timestamptz not null default now() - interval '7 days');
insert into private.market (seed) values (gen_random_uuid()::text || gen_random_uuid()::text);

create table bank_accounts (
  member_id uuid primary key references profiles on delete cascade,
  home_id uuid not null references homes on delete cascade,
  at timestamptz not null default now()
);
create table deposits (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references homes on delete cascade,
  owner_id uuid not null references profiles on delete cascade,
  kind text not null check (kind in ('fixed', 'fund')),
  plan text not null,
  amount integer not null check (amount > 0),
  units double precision not null default 0 check (units >= 0),
  key text not null,
  at timestamptz not null default now(),
  closed_at timestamptz,
  paid integer check (paid >= 0),
  unique (owner_id, key)
);
create index on deposits (owner_id) where closed_at is null;
create table vehicles (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references homes on delete cascade,
  owner_id uuid not null references profiles on delete cascade,
  model text not null,
  paint integer not null check (paint >= 0),
  price integer not null check (price >= 0),
  slot integer check (slot between 0 and 30),
  place jsonb,
  at timestamptz not null default now(),
  check ((slot is null) <> (place is null))
);
create unique index on vehicles (home_id, slot) where slot is not null;
create table task_progress (
  home_id uuid not null references homes on delete cascade,
  task text not null,
  seen jsonb not null default '[]',
  done_at timestamptz,
  primary key (home_id, task)
);
create table rentals (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references homes on delete cascade,
  owner_id uuid not null references profiles on delete cascade,
  flat text not null,
  until timestamptz not null,
  at timestamptz not null default now(),
  unique (home_id, flat)
);
create table applications (
  home_id uuid not null references homes on delete cascade,
  by_id uuid not null references profiles on delete cascade,
  flat text not null,
  answer_at timestamptz not null,
  yes boolean not null default false,
  primary key (home_id, flat)
);
create table jobs (
  home_id uuid not null references homes on delete cascade,
  member_id uuid not null references profiles on delete cascade,
  job text not null,
  at timestamptz not null default now(),
  primary key (member_id, job)
);
create table shifts (
  id uuid primary key,
  home_id uuid not null references homes on delete cascade,
  member_id uuid not null references profiles on delete cascade,
  job text not null,
  day date not null,
  pay integer not null check (pay >= 0),
  at timestamptz not null default now()
);
create index on shifts (member_id, day);
create table notices (
  id bigint generated always as identity primary key,
  home_id uuid not null references homes on delete cascade,
  member_id uuid not null references profiles on delete cascade,
  kind text not null,
  text text not null check (char_length(text) between 1 and 300),
  key text not null,
  at timestamptz not null default now(),
  seen_at timestamptz,
  unique (member_id, key)
);
do $$ declare t text; begin
  foreach t in array array['bank_accounts', 'deposits', 'vehicles', 'task_progress', 'rentals', 'applications', 'jobs', 'shifts', 'notices'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select on %I to authenticated', t);
    execute format('create policy read_own_home on %I for select to authenticated using (home_id = (select my_home()))', t);
  end loop;
end $$;
