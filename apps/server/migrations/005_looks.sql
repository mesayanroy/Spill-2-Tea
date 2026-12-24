-- What people wear, and the clothes they design for themselves and for each other.
create table garments (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references homes on delete cascade,
  owner_id uuid not null references profiles on delete cascade,
  by_id uuid not null references profiles on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  region text not null check (region in ('top', 'bottom', 'shoes')),
  base text not null, second text not null, pattern text not null,
  at timestamptz not null default now()
);
create index on garments (owner_id);
create table looks (
  member_id uuid primary key references profiles on delete cascade,
  home_id uuid not null references homes on delete cascade,
  choice jsonb not null
);
do $$ declare t text; begin
  foreach t in array array['garments', 'looks'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select on %I to authenticated', t);
    execute format('create policy read_own_home on %I for select to authenticated using (home_id = (select my_home()))', t);
  end loop;
end $$;
