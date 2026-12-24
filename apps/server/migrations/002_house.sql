-- What is switched on. Same rule as every table: the home's own members may read, nobody writes from a browser.
create table object_state (
  home_id uuid not null references homes on delete cascade,
  object text not null check (char_length(object) <= 64),
  is_on boolean not null,
  primary key (home_id, object)
);
alter table object_state enable row level security;
revoke all on object_state from anon, authenticated;
grant select on object_state to authenticated;
create policy read_own_home on object_state for select to authenticated using (home_id = (select my_home()));
