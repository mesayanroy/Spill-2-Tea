-- Each person's own part of the world, for the clocks on the wall, and whether it may rain at home.
alter table profiles add column time_zone text not null default 'UTC';
alter table homes add column rain boolean not null default true;
update profiles p set time_zone = h.time_zone from home_members m join homes h on h.id = m.home_id where m.member_id = p.id;
