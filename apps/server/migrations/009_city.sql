-- Being out in the city: where somebody is, the flats the two have bought, and tickets for the coach and the plane.
alter table home_members add column city_place jsonb;
create table flats (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references homes on delete cascade,
  owner_id uuid not null references profiles on delete cascade,
  flat text not null check (char_length(flat) between 1 and 64),
  price integer not null check (price >= 0),
  at timestamptz not null default now(),
  unique (home_id, flat)
);
create table tickets (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references homes on delete cascade,
  owner_id uuid not null references profiles on delete cascade,
  from_city text not null, to_city text not null,
  kind text not null check (kind in ('flight', 'coach')),
  price integer not null check (price >= 0),
  at timestamptz not null default now(),
  used_at timestamptz
);
create index on tickets (owner_id) where used_at is null;
do $$ declare t text; begin
  foreach t in array array['flats', 'tickets'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select on %I to authenticated', t);
    execute format('create policy read_own_home on %I for select to authenticated using (home_id = (select my_home()))', t);
  end loop;
end $$;
