# Progress

**Current gate: 3.** Gate 2 passes on this machine. Gate 1 and 2 are both complete except for the public deploy, which waits for hosting logins.

## Working, and how it was checked
| What | Check |
|---|---|
| The Gate 2 sentence: a new couple signs up, works, earns, buys a gift, wraps and gives it, cooks, eats, hugs, signs out, signs in from a clean browser and finds coins, hearts, love and place as they were | `e2e/life.spec.ts`: two real browsers, keyboard and mouse only |
| 14 moments for two (hug, long hug, three kisses, hold hands, two dances, high five, cuddle, shoulder, lap, two ways to sleep). Each needs a yes, and X from either ends it for both, within 60 to 310 ms on one busy machine. A no costs nothing | `e2e/moments.spec.ts`, and photographs of what each person sees |
| Server owns coins, bond, hearts, prices and limits. Wallets equal the sum of the ledger | 12 economy tests, 13 database tests |
| A third account reads nothing from any table and is refused at every door | database and room tests, `e2e/couple.spec.ts` |
| House, walking, live positions, voice, chat, reload, second window | as in Gate 1, run again |

| Gate 3 so far: 33 things to do alone or together, switches, curtains, mirrors, both stairs and the gym, a dog or cat that learns commands | `e2e/doings.spec.ts`, `e2e/pet.spec.ts`, photographs |
| Baking, the dishwasher, the fridge, notes, the pantry, dinner by candlelight, a light show, bought things carried and placed or hung | `e2e/household.spec.ts`, photographs |
| Closet and character creator: 16 people, clothes in own colours and patterns, clothes designed for the other, hair, make-up, stubble, 14 accessories. Seen by both, kept after logging back in | `e2e/closet.spec.ts`, room and unit tests, all 16 avatars photographed |

## Performance
1080p production build, AMD Radeon integrated graphics (Ryzen 7 5800H), one player, furnished house (`scripts/perf.ts`):
Low 108 to 144 fps. Medium 43 to 60, mostly 55. High 19 to 25, so High is for real graphics cards only. Quality adjusts by itself.
7.9 MB and 7 s until standing in the house on Medium, 4.7 s on Low, from this machine. The spec's loading target is checked in Gate 5.
Everything is compiled and uploaded behind the loading screen (`scene/Warmup.tsx`). Before that, the second person froze for 7.7 s after entering. `scripts/stalls.ts` lists long frames; there are none over 300 ms after entering with two games on one laptop.

## Built but never run for real
- Supabase sign-in and a remote Postgres: written, no keys yet. Locally the same SQL and policies run in PGlite.
- The Docker image: never built.
- "Comfort" (shown only when the partner's mood is low): pose photographed, not in a browser test. Tea together: server path shared with eating, not photographed.

## Stubs and gaps
- One job (engineer). Bought sofas and chairs can be placed but not sat on. A pet may walk through bought furniture.
- Clothes change colour and pattern, not cut: the avatars are one mesh with their clothes. No nail colour. Profession and hobbies are not asked yet. Clothes never need washing yet.
- An offline partner simply is not there yet; the spec wants them asleep in bed. Away mode, notes, letters, tea brought to a desk, a joint jar and sending coins are not built.
- Holding hands: only the asker leads.
- Sleeping fades to dark and says good morning. The time of day does not move yet (fixed at golden hour).
- The garden is bare, there is no skyline.
- There is no run clip, so hurrying is a fast walk, limited to 2.1 m/s. No quality menu yet (`?quality=low|medium|high`). No phone controls.

## Known problems
- The browser tests run three at a time. With five, this laptop's graphics chip is starved and tests fail.
- Pillow and floor weaves look coarse from very close. In the sofa cuddle a bit of one's own neckline shows.
- Where a thick wall runs on as a thin one there is a 6.5 cm step (inventory room).
- The main JavaScript file is 4.3 MB (1.5 MB compressed). Split it for the landing page.

## Decisions
- `floorplan.png` arrived as an empty file, so the JSON plan could not be compared with the drawing.
- three 0.187.0 and TypeScript 6.0.3: newer versions break peer ranges. Node 26.15.1 is fetched by pnpm for this project only.
- `@colyseus/core` directly, not `colyseus`, which pulls in a git-hosted native module that pnpm blocks. No public matchmaking: `POST /api/enter` checks the member and reserves the seat.
- Without `DATABASE_URL` the server uses PGlite, a real Postgres inside the process, so the same SQL and policies run everywhere. In production it refuses the local sign-in.
- Furniture is built in code. Every number of a pose is data (`poses.json`), tuned in `/dev/pose`.
- Economy where the spec was open: gifts count 1.5; neglect counts the longest-absent partner once; coins are whole; a house day turns at 04:00 in the creator's time zone; a welcome bonus after more than 24 h away; ingredients are charged when cooking ends; work lasts as long as its tasks.
- There is no `items` table: the catalogue is a data file. Answers to work tasks are in a file only the server may import (lint rule).
- Clothes are recoloured with masks painted from the avatars' own textures (`scripts/masks.ts`), so folds and seams stay. No cloth colour comes close to a skin tone, and a test checks that.
- The character creator is the only place inside the house with a view from outside. What is tried on is seen by nobody else until "Wear it".
- Eyes close before faces touch in a kiss, so the camera never goes through a head.

## Next
Gate 3: the house comes alive.
