# Spill 2 Tea

One house. Two cities. A first-person 3D home for two people who live apart.

## Play
1. Open the site on a laptop, a tablet or a phone. On a phone, turn it on its side.
2. One of you creates the home and sends the room code, or the link with the code in it.
3. The other opens it, and the first lets them in. Nobody else can ever join.

| | Laptop | Phone and tablet |
|---|---|---|
| Walk, hurry | `W` `A` `S` `D`, `Shift` | Left thumb, push further to hurry |
| Look | Mouse | Right thumb, or tap a thing |
| Use something | `E`, hold for more | The yellow button, hold for more |
| Your partner | `Q` | The button with their name |
| Answer a request | `Y` or `N` | Yes or No |
| Stop, at any time and for both | `X` | Stop |
| Lift, cook, shoot, jump | `Space` | The round button |
| Dive in goal | `A` `D` `W` | Dive left, Dive right, Jump |
| Turn furniture | `R` | Turn it |
| Your things, chat, pet | `B` `T` `C` | Buttons at the top left |
| Mute, help | `V` `H` | Tap "Mic on" at the top right |

## Run it
```
pnpm install      # also fetches the right Node version
pnpm dev          # web on http://localhost:5173, server on :2567
pnpm check        # types, lint, unit tests
pnpm e2e          # two-browser tests, needs Google Chrome
```
It runs without any keys: accounts and the database then live on this machine, sign-in does not check the address, and voice is off.
For the real thing copy `.env.example` to `.env.local` and fill in Supabase (accounts, database) and LiveKit (voice).

To try both sides alone, open the second person in a private window or another browser.

## Deploy
The website is a static build. The game server keeps a connection open to every player and holds each house in memory, so it runs as one long-lived process on another host.

- **Server** (`Dockerfile`, `railway.json`): from the repo root, `railway up`. Attach a volume at `/data` and set
  `GUESTS=1`, `DB_FOLDER=/data/pg`, `WEB_ORIGIN=https://<the website>`, `PORT=2567`. For voice add the three `LIVEKIT_` variables.
- **Website** (`vercel.json`): set `VITE_SERVER_URL=https://<the server>` and `VITE_GUESTS=1`, then `vercel deploy --prod`.

`GUESTS=1` means no accounts: each browser holds its own key. To move to real accounts and a hosted database, see [docs/DATABASE.md](docs/DATABASE.md).

Asset credits are in [docs/ASSETS.md](docs/ASSETS.md).
