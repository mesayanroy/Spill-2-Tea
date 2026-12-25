-- Trust between the two, in whole points, and what each caring act added to it.
alter table bond_state add column trust integer not null default 0 check (trust >= 0);
alter table care_events add column trust integer not null default 0;
