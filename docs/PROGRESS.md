# Progress

**Current gate: 4.** Gates 1, 2 and 3 pass on this machine. Only the public deploy of Gate 1 is open. It waits for hosting logins.

## Working, and how it was checked
| What | Check |
|---|---|
| The Gate 2 sentence: a new couple signs up, works, earns, buys a gift, wraps and gives it, cooks, eats, hugs, signs out, signs in from a clean browser and finds coins, hearts, love and place as they were | `e2e/life.spec.ts`: two real browsers, keyboard and mouse only |
| 14 moments for two (hug, long hug, three kisses, hold hands, two dances, high five, cuddle, shoulder, lap, two ways to sleep). Each needs a yes, and X from either ends it for both, within 60 to 310 ms on one busy machine. A no costs nothing | `e2e/moments.spec.ts`, and photographs of what each person sees |
| Server owns coins, bond, hearts, prices and limits. Wallets equal the sum of the ledger | 12 economy tests, 13 database tests |
| A third account reads nothing from any table and is refused at every door | database and room tests, `e2e/couple.spec.ts` |
| House, walking, live positions, voice, chat, reload, second window | as in Gate 1, run again |
| Penalties, one-on-one, free throws and three-pointers. The server decides every ball with the same function that draws it | `e2e/games.spec.ts`, 2 room tests, 6 unit tests, photographs |
| A picture painted at the easel is a real thing to hang. A projector screen that comes down. Tea for two | `e2e/evening.spec.ts`, room test, photographs |
| An offline partner lies asleep in bed, and wakes up where they were | `e2e/evening.spec.ts`, room test |
| Gate 3: 33 things to do alone or together, switches, curtains, mirrors, both stairs and the gym, a dog or cat that learns commands | `e2e/doings.spec.ts`, `e2e/pet.spec.ts`, photographs |
| Baking, the dishwasher, the fridge, notes, the pantry, dinner by candlelight, a light show, bought things carried and placed or hung | `e2e/household.spec.ts`, photographs |
| Closet and character creator: 16 people, clothes in own colours and patterns, clothes designed for the other, hair, make-up, stubble, 14 accessories. Seen by both, kept after logging back in | `e2e/closet.spec.ts`, room and unit tests, all 16 avatars photographed |
| Phones and tablets, lying on their side: every action has a button that says what it does, one thumb walks and the other looks | `e2e/touch.spec.ts`: a phone with a laptop, a small phone with a tablet, real touch events in emulated devices, photographs. Not yet tried on a real phone |
| Rooms are furnished, and the gym has a barbell and platform, plates, kettlebells, bikes, a rower and a punching bag, each with its own exercise, most of them also for two | `e2e/doings.spec.ts`, photographs of every room |
| Playing without accounts (`GUESTS=1`), and inviting by link | `apps/server/test/guest.test.ts`, 4 tests |
| One house clock, four skies that glide into each other, rain with wet ground and drops on the glass, wall clocks with the real time of each of the two | `e2e/sky.spec.ts`, 1 room test, 6 unit tests, photographs of every sky, dry and wet |

## Performance
1080p production build, AMD Radeon integrated graphics (Ryzen 7 5800H), one player, furnished house (`scripts/perf.ts`):
Low 108 to 144 fps (measured before the last furniture). Medium 56 to 60 with the slowest twentieth above 53, at most 690k triangles, and up to 371 draw calls: over the budget of 350 at one spot between the entry and the passage, 254 in the gym. High 19 to 25, so High is for real graphics cards only. Quality adjusts by itself.
12.5 MB and 9 s until standing in the house on Medium, from this machine. The spec's loading target is checked in Gate 5.
Everything is compiled and uploaded behind the loading screen (`scene/Warmup.tsx`). Before that, the second person froze for 7.7 s after entering. `scripts/stalls.ts` lists long frames; there are none over 300 ms after entering with two games on one laptop.

## Built but never run for real
- Supabase sign-in and a remote Postgres: written, no keys yet. Locally the same SQL and policies run in PGlite. How to switch over: `docs/DATABASE.md`.
- The Docker image: never built.
- "Comfort" (shown only when the partner's mood is low): pose photographed, not in a browser test.

## Stubs and gaps
- One job (engineer). Bought sofas and chairs can be placed but not sat on. A pet may walk through bought furniture.
- Clothes change colour and pattern, not cut: the avatars are one mesh with their clothes. No nail colour. Profession and hobbies are not asked yet. Clothes never need washing yet.
- Away mode, letters, tucking in the blanket, tea brought to a desk, a joint jar and sending coins are not built.
- Holding hands: only the asker leads.
- Sleeping fades to dark and says good morning. It does not turn the house clock forward.
- Rain has no sound yet, and nobody minds sitting in it on the balcony.
- The garden is bare, there is no skyline.
- There is no run clip, so hurrying is a fast walk, limited to 2.1 m/s. No quality menu yet (`?quality=low|medium|high`). Phones and tablets start on Low.

## Known problems
- The browser tests run three at a time. With five, this laptop's graphics chip is starved and tests fail.
- Pillow and floor weaves look coarse from very close. In the sofa cuddle a bit of one's own neckline shows.
- Where a thick wall runs on as a thin one there is a 6.5 cm step (inventory room).
- The main JavaScript file is 4.3 MB (1.5 MB compressed). Split it for the landing page.

## Decisions
- Until there is a hosted database the public game has no accounts. A browser gets a random key on its first visit, the server keeps only its hash, and the email sign-in is not even mounted.
- The website is on Vercel and the game server is not: Vercel cuts a connection after five minutes and its instances share no memory, and a house lives in the memory of one process.
- A button on a touch screen sends the key a laptop would press. So nothing has to be built twice, and what is added later for the keyboard works there too.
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

- What stays the same colour in a room is drawn as one painted and one woven mesh (`Kit.build(true)`). That took a third off the draw calls.
- Football and basketball need no physics engine: a ball's whole flight is one function of the shot and the clock.

- The house clock is the real time where the home was made, as with the house day of the economy. Whoever only plays at night there sees mostly night. Each person's own time zone follows the device they come home with, and is shown to their partner only.
- The weather is a sum of the home and the hour (about one in four stretches of three hours has 40 to 110 minutes of rain), not the real weather of a city. Either of the two can switch rain off for the house, under Yours.
- Whenever the server puts someone somewhere, that placing has a number, and steps from before it do not count. Earlier it guessed by time, and on a slow computer people were pulled back into a room they had left.
- Below 20 pictures a second people used to walk in slow motion. The time between two pictures is now walked in short steps, and each of them is sent.

## Next
Gate 4, in this order: sound, levels and milestones, the other jobs, house rules (automation), recipe book, photo frames, onboarding, the landing page story.
