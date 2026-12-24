# Spill 2 Tea

One house. Two cities. A first-person 3D home for two people who live apart.

## Run it
```
pnpm install      # also fetches the right Node version
pnpm dev          # web on http://localhost:5173, server on :2567
pnpm check        # types, lint, unit tests
pnpm e2e          # two-browser tests, needs Google Chrome
```
Voice needs LiveKit keys: copy `.env.example` to `.env.local`. Without them the game runs with voice switched off.

## Deploy
- **Web:** a static build (`vercel.json`). Set `VITE_SERVER_URL` to the server's `https://` address.
- **Server:** `Dockerfile`, on a host that keeps WebSockets open, with a disk mounted at `/data`. Set `WEB_ORIGIN` to the web address, and the three `LIVEKIT_` variables.

Asset credits are in `docs/ASSETS.md`.
