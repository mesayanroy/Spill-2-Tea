# Progress

**Current gate: 1.** Every local check passes. The public deploy is waiting for hosting logins, so the gate is not closed.

## Working, and how it was checked
| What | Check |
|---|---|
| House from `plan.json`: 30 rooms, 946 m², 45 doors, windows, skylights, garden | unit tests, 63 screenshots |
| Walking with collisions, every room to every other room | physics unit test (870 routes) and three browser tours covering all rooms |
| Two avatars: idle, walk matched to ground speed, turning, blinking, gaze, talking mouth | screenshots of idle, walk and faces |
| Pairing by code: 6 characters, one use, 48 h, limited guesses. A third person is refused | browser test |
| Live positions, played 120 ms behind, catching up smoothly after a stall | unit test, browser test on the seen path (limit 1 cm over the allowed speed; confirmed to fail with smoothing switched off) |
| Voice in both directions through LiveKit, placed in space | browser test against a local LiveKit server with a fake microphone |
| Chat with history and delete by the author | browser test |
| Reload, and taking over from another window | browser test |

## Performance
Empty house, 1080p, AMD Radeon integrated graphics (Ryzen 7 5800H): Low about 140 fps. Medium 57 fps on average, slowest 5% at 46.
Medium is just under the 60 target before any furniture, so watch it in Gate 3. Ambient occlusion is the largest single cost.
High has not been measured since the quality levels were added. 7.8 MB downloaded before standing in the house.

## Stubs and gaps
- Homes and members live in a JSON file on the server (`HomeStore`) until Gate 2 brings Supabase. Chat history is in memory and is lost when the server restarts.
- No accounts yet: a browser holds a secret key to its home. Clearing site data loses access.
- Joining with a code is immediate. Approval by the creator comes with accounts in Gate 2.
- Rooms are empty. Stairs have no steps and there is no gym yet (Gate 3). Doors open by themselves when someone comes near.
- Time of day is fixed at golden hour. Dawn, day and night exist but only `/dev/shot` uses them.
- There is no run clip in the avatar set, so hurrying is a fast walk, limited to 2.1 m/s.
- No quality menu yet: automatic, or `?quality=low|medium|high`.
- No phone controls. The skyline is missing, and the garden is bare.
- `/dev/perf` does not exist as a page; `scripts/perf.ts` walks a shorter route instead, not all rooms.

## Known problems
- One browser test run showed a single 5.7 s frame while the partner walked, right after a fresh build. The next full run's longest was 376 ms. Cause unknown; the test prints the longest frame, so watch it.
- The Docker image has not been built (Docker was not running). The same install and start steps were run by hand without Docker and worked.
- Where a thick wall runs on as a thin one there is a 6.5 cm step (visible in the inventory room). Cover it with a shelf in Gate 3.
- The main JavaScript file is 4 MB (1.4 MB compressed). Split it for the landing page.

## Decisions
- `floorplan.png` arrived as an empty file, so the JSON plan could not be compared with the drawing.
- three 0.187.0 and TypeScript 6.0.3: newer versions break peer ranges of postprocessing and typescript-eslint. Node 26.15.1 is fetched by pnpm for this project only.
- `@colyseus/core` directly, not the `colyseus` package, which pulls in a git-hosted native module that pnpm blocks.
- No public matchmaking: `POST /api/enter` checks the member and reserves the seat. The same person can always take back their own seat.
- Extra skylights in the west corridor, east stairs and main kitchen. The kitchen and temple also have windows onto the balconies.
- Terrazzo and lime wash are generated in code. The downloaded versions looked dirty.
- Four of the first Poly Haven textures were dropped after looking at them.

## Next
Close Gate 1 with a deploy, then Gate 2: object registry, interactions, paired actions, economy, accounts and database.
