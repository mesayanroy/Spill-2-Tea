# Spill 2 Tea

One house. Two cities. A first-person 3D home for two people who live apart.

## Run it
```
pnpm install      # also fetches the right Node version
pnpm dev          # web on http://localhost:5173, server on :2567
pnpm check        # types, lint, unit tests
pnpm e2e          # two-browser tests, needs Google Chrome
```
It runs without any keys: accounts and the database then live on this machine, sign-in does not check the address, and voice is off.
For the real thing copy `.env.example` to `.env.local` and fill in Supabase (accounts, database) and LiveKit (voice).

To try both sides alone, open a second browser profile. The first person creates the home, the second joins with the code, and the first lets them in.

## Keys
`WASD` walk, `Shift` hurry, `E` use (hold for more), `Q` your partner, `Y`/`N` answer, `X` stop at any time, `B` your things, `T` chat, `V` mute, `H` help.

## Deploy
- **Web:** a static build (`vercel.json`). Set `VITE_SERVER_URL` to the server's `https://` address.
- **Server:** `Dockerfile`, on a host that keeps WebSockets open. Set `WEB_ORIGIN` to the web address, the `SUPABASE_` variables with `DATABASE_URL`, and the three `LIVEKIT_` variables. It refuses to start in production without a database.

Asset credits are in `docs/ASSETS.md`.
