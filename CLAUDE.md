# Spill 2 Tea

Two-player, first-person 3D browser game for long-distance couples. Full spec: `docs/SPEC.md`.
Current state, stubs and decisions: `docs/PROGRESS.md` (read it first, update it at each gate).

## Commands
- `pnpm install` also fetches the pinned Node (see `devEngines` in `package.json`)
- `pnpm dev` web on :5173, server on :2567
- `pnpm check` types, lint and unit tests, in parallel
- `pnpm e2e` two-browser Playwright tests
- `pnpm shots` screenshots to `docs/shots/`; open them and look

## Layout
- `apps/web` Vite, React, React Three Fiber client
- `apps/server` Colyseus 0.18 server: rooms, pairing, voice tokens
- `packages/shared` floor plan, walls, routes, protocol, and later registry and economy (pure, tested)
- `scripts` asset and screenshot tools. `assets-inbox` hand-downloaded files, git-ignored

## Conventions
- Metres. Origin is the north-west corner, x east, z south, y up. Avatars face +Z at yaw 0.
- Exact package versions only. three stays below 0.188 (postprocessing peer range), TypeScript below 6.1 (typescript-eslint).
- Do not rely on remembered APIs for Colyseus, fiber, drei or Rapier. Read the installed types.
- Walls, floors, doors and colliders are generated from `packages/shared/src/house/plan.json`. Never hand-place one.

## Hard rules (SPEC section 1)
- First person everywhere in the house. Third person only on the landing page and in the character creator.
- Exactly two people per house. A third can never join, watch or read anything.
- Paired actions are requests. Declining costs nothing. `X` stops at once, for both.
- Tender, never explicit. No nudity, no sexual content, no undressed body.
- Adults only: 18+ confirmation, adult avatars only. Never load the library's child models.
- The server owns coins, bond, hearts, inventory, prices and cooldowns. Clients send intentions, never amounts.
- Content is typed data, not components.
- Every asset has source, author, licence and URL in `docs/ASSETS.md`.
- No secrets in the repo. `.env.local` only. The GitHub repo is public.
- Never log message contents.
- Never call something working unless it has been run.
