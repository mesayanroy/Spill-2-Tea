# Database

The structure is finished and in use. What is missing is only a hosted database to put it in.

## Now
The server runs Postgres inside its own process (PGlite) and keeps it in the folder `DB_FOLDER`. On the host that folder is a volume, so homes, coins and gifts survive a restart. There are no email accounts yet (`GUESTS=1`): every browser gets a secret key of its own on its first visit, and the server stores only a hash of it.

What that means for players:
- The home belongs to the browser it was made in. Clearing the site's data, a private window or another device means a new person.
- There are no backups. Losing the volume loses every home.

## Later: Supabase
1. Create a project on supabase.com. Choose the region closest to the game server.
2. On the **game server** set all three, and remove `GUESTS`:

   | Variable | Where to find it |
   |---|---|
   | `SUPABASE_URL` | Settings, API |
   | `SUPABASE_ANON_KEY` | Settings, API |
   | `DATABASE_URL` | Connect, "Session pooler" connection string |

3. For the **website** set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the same values, remove `VITE_GUESTS`, and build it again.
4. In Supabase, Authentication, URL configuration: add the address of the website.

The server creates every table by itself on its first start, by running `apps/server/migrations/001` to `008` in order. It remembers which ones ran, so later starts only add what is new. Never edit a migration that has run. Add the next number instead.

Homes made as a guest stay in the old database and do not move over.

This path is written and its SQL is tested, but it has not yet run against a real Supabase project.

## Tables
Every row belongs to one home, except the profile of a person.

| Table | Holds |
|---|---|
| `profiles` | Name, avatar, job, when they confirmed being 18 or over |
| `homes` | A home, its time zone, and whether it may rain |
| `home_members` | Who lives where. Two seats per home, so a third member is impossible. `city_place` is where somebody was in a city when they left, to come back to |
| `invites`, `join_requests` | Room codes, and who is standing at the door |
| `wallets`, `ledger` | Coins and hearts, and every coin that came or went |
| `bond_state`, `care_events` | Love and trust between the two, and what they did for each other |
| `health_state` | Energy, food, hygiene, fitness and mood |
| `owned_items`, `gifts` | Things bought, where they stand, and what was wrapped for whom |
| `meals`, `pantry` | What was cooked, and how many meals the shelves still hold |
| `work_sessions` | Tasks at the desk and what they paid |
| `messages`, `notes` | Chat, and notes left around the house |
| `object_state` | Lamps, curtains and machines that are on, and the station a television or music system is on |
| `pets` | The pet, its needs and what it has learned |
| `flats` | Homes the two have bought in a city, by whom and for how much. A flat can be bought once per home |
| `tickets` | Tickets for a plane or a coach, whose they are and when they were used |
| `bank_accounts`, `deposits` | Who has an account, and each fixed deposit or share of a fund. The prices of the funds follow from a secret number in `private.market`, which no player can read |
| `vehicles` | Bikes and cars, whose they are and where they stand |
| `rentals`, `applications` | Flats that are rented and until when, and letters to the owners next door |
| `jobs`, `shifts` | Who may do which work, and every shift with its pay |
| `task_progress` | How far the optional tasks have come |
| `notices` | The news on the phone |
| `garments`, `looks` | Clothes designed in the closet, and what each person wears |

## Rules the database keeps by itself
- Row level security is on for every table. Members of a home can read it, nobody else can. A test signs in a third account and checks that it reads nothing.
- Browsers can read but never write. Coins, love, belongings and needs are written by the server only.
- A wallet can never go below zero, and always equals the sum of its ledger. A test checks that too.
