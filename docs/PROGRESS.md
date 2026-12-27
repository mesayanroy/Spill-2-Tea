# Progress

**Current gate: 4**, with the city the owner asked for (`docs/CITY.md`). Gates 1, 2 and 3 pass. The game is live at https://spill-2-tea.vercel.app, without accounts and without an outside database. Where it runs and how to update it: Hosting, below.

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
| Phones and tablets, lying on their side: every action has a button that says what it does, one thumb walks and the other looks. Map, Remote, Jump, Run and voice chat have buttons too | `e2e/touch.spec.ts`: a phone with a laptop, a small phone with a tablet, real touch events in emulated devices, photographs. Not yet tried on a real phone |
| Rooms are furnished, and the gym has a barbell and platform, plates, kettlebells, bikes, a rower and a punching bag, each with its own exercise, most of them also for two | `e2e/doings.spec.ts`, photographs of every room |
| Playing without accounts (`GUESTS=1`), and inviting by link | `apps/server/test/guest.test.ts`, 4 tests |
| Sound: soft steps that follow the feet and the floor (wood, stone, rug, grass, rubber), the ball, a tune while playing ball, six television stations, five music stations. All of it is made in code (`apps/web/src/sound/`), and both people hear the same bar, because the music follows the house clock | `e2e/together.spec.ts` compares the bar on both sides; `packages/shared/test/stations.test.ts`; levels and pitch measured. No one has judged it by ear yet |
| The remote control (`F`): stations, on and off, own volume. The server keeps the station, one set plays per room | `e2e/together.spec.ts`, 1 room test, photographs of every station |
| Voice chat (`V`), only when both have joined: LiveKit if there are keys, else straight between the browsers, else by way of the game server after 9 s. Never recorded | `e2e/together.spec.ts` runs the direct way and the server way, `e2e/smooth.spec.ts` the LiveKit way, 1 room test |
| Jumping (`Space`) and running (`W` and `Space`), seen and heard by the other. The server checks speed and height | `e2e/together.spec.ts`, room and unit tests, photographs |
| House plan (`M`, the Map button): where both are, from where to where by name or a pin on any place, the way drawn on both levels, arrows on the floor and at the top of the screen to get there, asking the other to come | `e2e/together.spec.ts`, photographs |
| Leaving the house (`L`, the Leave button) and going back in. A guest can open another home and find the way back to this one | `e2e/together.spec.ts`, `e2e/live.spec.ts` |
| Cooking and eating together and every kind of training raise health, love and trust. What it was good for is shown next to the numbers | `e2e/life.spec.ts`, 4 unit tests, 1 room test |
| Keeping a football up on the turf, alone or together | `e2e/together.spec.ts`, photographs |
| One house clock, four skies that glide into each other, rain with wet ground and drops on the glass, wall clocks with the real time of each of the two | `e2e/sky.spec.ts`, 1 room test, 6 unit tests, photographs of every sky, dry and wet |
| The city outside the front door: six cities, each a few kilometres wide, with streets, traffic, people, animals, day, night and rain. Both see the same, and the house itself is unchanged. Plan and contracts: `docs/CITY.md` | 13 plan and room tests, `e2e/city.spec.ts`, photographs |
| Shops, cafés, clinics, cinema, bank, post and more, paid from each one's own coins. A treat for two needs a yes. Buying a flat and going into it | Visited in a real browser: 32 kinds of places. Not visited: salon and police station. The bank's and the post's panels opened, but a present or a postcard was sent only in server tests |
| Taxi, auto, city bus, coach, and a flight with ticket, security, gate and landing | `e2e/city.spec.ts` (taxi, flight), bus and coach by script with photographs |
| Ways of looking, outside only: my eyes, behind me, from above, from my seat or from outside while riding, phone camera and selfie | `e2e/city.spec.ts`, `e2e/live.spec.ts`, photographs on laptop, tablet and phone sizes |
| A first page on which scrolling turns the drawn plan into the city | `e2e/city.spec.ts`, photographs |
| The rules of the city hold against attacks: money, two things at once, leaving in the middle, a database that fails once | `apps/server/test/outside-attack.test.ts`, 47 tests |
| Out of the front door into any of the six cities, with the same house in each. A tap on `E` opens the list, holding it a ring | `e2e/means.spec.ts`, photographs |
| Every landmark built by hand after the real one: 15 in six cities, from Victoria Memorial and Har Ki Pauri to Charminar and Lakshman Jhula (`engine/landmarks.ts`) | Photographs of each, looked at. Not measured against drawings of the real ones |
| Banks to walk into: an account, fixed deposits, two funds, everything back at any time | `e2e/means.spec.ts`, `apps/server/test/means.test.ts` |
| Own bikes and cars from showrooms, driven with keys or the left thumb, a seat for the other, a garage beside the house with ten places | `e2e/means.spec.ts` (bicycle); motorbike, cruiser for two, saloon and touch by script with photographs. Not driven: hatchback, SUV, van, scooter of one's own |
| 27 tasks for 100 to 2000 coins, paid to both. They wait on the phone and on the map | Server tests; six of them finished in a browser |
| Work: courier, taxi, bus, guide, pilot (with an exam and a cockpit), to search on the phone | Courier with a delivery, and a pilot's flight with all six actions, in a browser. Taxi and bus driven towards their first stop only. Guide only in server tests |
| Renting and buying flats, and asking the owner of the two next door | Next door asked, answered, rented and entered in a browser; the rest server tests |
| News of all of it on the phone, with a count on its button | Photographs, server tests |
| Leaving for good: one may come back while the other is still a member, and once both have left the home and all in it is deleted | `e2e/means.spec.ts`, server tests |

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
- Rain, doors, water and the kitchen make no sound yet, and nobody minds sitting in it on the balcony.
- There are no run or jump clips: both are drawn by a function of the stride (`stride()` in `avatar/Body.ts`). No quality menu yet (`?quality=low|medium|high`). Phones and tablets start on Low.

## Known problems
- The city was tried on this laptop with emulated phones and a tablet, never on a real phone.
- The two share one ride at a time, in all cities together.
- A vehicle cannot be sold again. How somebody drives is checked for speed and distance on the server, not for walls or traffic.
- In a taxi or a car one sees the wheel but not one's own hands.
- The server does not check walls in the city, only speed, height and places. A changed client could walk through a wall, for itself only.
- If the database fails between paying a postcard and writing it, 6 coins are lost.
- Most street faces are European, because the free library has few others.
- `Set off now`, pressed in the very second the taxi leaves, already counts as `Arrive at once`.
- The browser tests run three at a time. With five, or with anything else heavy running, this laptop's graphics chip is starved and tests fail.
- Pillow and floor weaves look coarse from very close. In the sofa cuddle a bit of one's own neckline shows.
- Where a thick wall runs on as a thin one there is a 6.5 cm step (inventory room).
- The main JavaScript file is 4.3 MB (1.5 MB compressed). Split it for the landing page.

## Decisions
- Until there is a hosted database the public game has no accounts. A browser gets a random key on its first visit, the server keeps only its hash, and the email sign-in is not even mounted.
- The website is on Vercel, and the game server in a Vercel Sandbox, a small machine of its own, because website functions cannot do it: Vercel cuts a connection after five minutes and its instances share no memory, and a house lives in the memory of one process.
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

- `Space` alone jumps, `W` and `Space` runs. A short tap of `Space` while walking is still a jump.
- Training raises health, as the owner of the game asked. With the numbers of the spec (fitness +6, energy −15) a session lowered it, because health counts energy as well. Now fitness goes up by 12, half as much again side by side, and what it costs is never more than half of what it gives (`change` in `life/health.ts`).
- Trust is a number of the couple in whole points: 3 for cooking together, 2 for eating or training together, 1 for small things and for training alone, at most 30 a day. It never falls. Love keeps its limit of 4 a day, so after a long evening together only health and trust still go up.
- Training alone brings a little love and trust, but does not count as caring for the partner.
- Voice needs a yes from both, as every other thing for two. Joining asks for the microphone, leaving gives it back.
- The server accepts messages up to 32 KB (the default of 4 KB cut the connection while two browsers were arranging a call). Every handler has its own, smaller limit.

## Hosting
- Website: Vercel project `spill-2-tea`, `vercel deploy --prod` from the repository's folder.
- Game server: Vercel Sandbox `house-server` in Mumbai (bom1), port 2567. It runs the TypeScript directly, and PGlite writes to `/vercel/data/pg` on its saved disk. `api/house.ts` wakes it up when somebody opens the site.
- It is put to sleep every 45 minutes. Players see "Reconnecting" and are back by themselves after about 11 seconds.
- The free plan has monthly limits: 5 hours of computing, 420 GB-hours of memory, 20 GB of traffic. When one is used up, the server rests until the next month; nothing is billed. For steady use take a small server that is always on.
- The homes exist only on that disk. Each update keeps a copy beside them (`/vercel/data/pg-before-010`), on the same disk. There is no backup elsewhere until a real database is connected (`docs/DATABASE.md`).

## Next
Gate 4, in this order: sounds of rain, doors and water, levels and milestones, the other jobs, house rules (automation), recipe book, photo frames, onboarding, the landing page story.
