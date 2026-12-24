-- Notes left about the house, bought things that stand somewhere, and the shelves with ingredients.
create table notes (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references homes on delete cascade,
  from_id uuid not null references profiles on delete cascade,
  text text not null check (char_length(text) between 1 and 500),
  place text,
  at timestamptz not null default now(),
  read_at timestamptz
);
create index on notes (home_id, at);
create table pantry (
  home_id uuid primary key references homes on delete cascade,
  meals integer not null default 0 check (meals between 0 and 15)
);
do $$ declare t text; begin
  foreach t in array array['notes', 'pantry'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select on %I to authenticated', t);
    execute format('create policy read_own_home on %I for select to authenticated using (home_id = (select my_home()))', t);
  end loop;
end $$;

alter table owned_items drop constraint owned_items_state_check;
alter table owned_items add constraint owned_items_state_check check (state in ('stored', 'wrapped', 'placed'));
alter table owned_items add column place text, add column spot jsonb;
