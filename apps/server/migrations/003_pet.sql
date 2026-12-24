-- One pet, which belongs to both. Rules are commands it carries out by itself.
create table pets (
  home_id uuid primary key references homes on delete cascade,
  kind text not null check (kind in ('dog', 'cat')),
  coat text not null,
  name text not null check (char_length(name) between 1 and 16),
  food double precision not null, play double precision not null, clean double precision not null, trust double precision not null,
  settled_at timestamptz not null default now(),
  rules jsonb not null default '[]',
  tricks jsonb not null default '[]'
);
alter table pets enable row level security;
revoke all on pets from anon, authenticated;
grant select on pets to authenticated;
create policy read_own_home on pets for select to authenticated using (home_id = (select my_home()));
