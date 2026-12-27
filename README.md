# Spill 2 Tea

One house for two people who live apart, in a 3D city they can walk out into..

**Live:** [https://spill-2-tea.vercel.app](https://spill-2-tea.vercel.app)

## Play
1. Open the site on a laptop, a tablet or a phone. On a phone, turn it on its side.
2. One of you creates the home and sends the room code, or the link with the code in it.
3. The other opens it, and the first lets them in. Nobody else can ever join.

| | Laptop | Phone and tablet |
|---|---|---|
| Walk, hurry | `W` `A` `S` `D`, `Shift` | Left thumb, push further to hurry |
| Run | `W` and `Space` held together | Run, while the left thumb pushes forward |
| Jump | `Space` | Jump |
| Map: from where to where, and arrows to get there | `M` | Map |
| Leave the house, and come back later | `L` | The open door at the top left |
| Remote control, in the living room and the ball room | `F` | Remote |
| Look | Mouse | Right thumb, or tap a thing |
| Use something | `E`, hold for more | The yellow button, hold for more |
| Your partner | `Q` | The button with their name |
| Answer a request | `Y` or `N` | Yes or No |
| Stop, at any time and for both | `X` | Stop |
| Lift, cook, shoot | `Space` | The round button |
| Dive in goal | `A` `D` `W` | Dive left, Dive right, Jump |
| Turn furniture | `R` | Turn it |
| Your things, chat, pet | `B` `T` `C` | Buttons at the top left |
| Voice chat, then mute | `V` | Tap the line at the top right |
| **Out in the city** | | |
| Go out, or up to the roof | `E` at the front door | The yellow button at the front door |
| Change the view: my eyes, behind me, from above | `G`, or the switch at the bottom left | View |
| Phone: news, tasks, bank, jobs, garage, cabs, tickets, homes, camera | `P`, also at home | Phone |
| Drive | `W` `A` `S` `D`, `Space` brakes | Left thumb, Brake |
| Higher and lower from above, nearer and further from behind | Mouse wheel | Higher, Lower |
| Go home at once | `L` | The open door at the top left |
| Help | `H` | |

## The city
The front door leads into Kolkata, Haridwar, Dehradun, Rishikesh, Bengaluru or Hyderabad, and the same house stands in each. There are 34 kinds of places to walk into: cafés, restaurants, shops, a hospital, a cinema, a bank, a post office. Each of you pays with your own coins.
You can rent or buy a flat with a terrace, buy a bike or a car and keep it in the garage, work as a courier or a pilot, put coins into a deposit or a fund, ride taxis, autos and buses, take pictures together, and fly from the airport to Dehradun, Bengaluru and Hyderabad. Coaches go on to Haridwar and Rishikesh.
Tasks pay from 100 to 2000 coins, for whoever likes them.

Leaving the room for good is under `L`. While one of you is still in the home, the other can come back. Once both have left, the home and everything in it is gone.
How it is made: [docs/CITY.md](docs/CITY.md).

## Run it
```
pnpm install      # also fetches the right Node version
pnpm dev          # web on http://localhost:5173, server on :2567
pnpm check        # types, lint, unit tests
pnpm e2e          # two-browser tests, needs Google Chrome
```
It runs without any keys: accounts and the database then live on this machine, and sign-in does not check the address. Voice goes straight from one browser to the other, or by way of the game server when their networks do not allow that.
For the real thing copy `.env.example` to `.env.local` and fill in Supabase (accounts, database) and, if you like, LiveKit (voice).

To try both sides alone, open the second person in a private window or another browser.

## Deploy
The website is a static build. The game server keeps a connection open to every player and holds each house in memory, so it runs as one long-lived process on another host.

- **Server**: a [Vercel Sandbox](https://vercel.com/docs/sandbox) named `house-server`. It sleeps after 45 minutes and is woken by
  [api/house.ts](api/house.ts) as soon as somebody opens the site; players who are inside come back by themselves within about ten seconds.
  Any host that runs one Node process with a disk does as well: there is a `Dockerfile`. Set `GUESTS=1`, `DB_FOLDER`, `WEB_ORIGIN=https://<the website>`
  and `PORT=2567`. For voice through LiveKit add the three `LIVEKIT_` variables.
- **Website** (`vercel.json`): set `VITE_SERVER_URL=https://<the server>`, `VITE_GUESTS=1` and, for the sandbox, `VITE_WAKE_URL=/api/house`, then `vercel deploy --prod`.

`GUESTS=1` means no accounts: each browser holds its own key. To move to real accounts and a hosted database, see [docs/DATABASE.md](docs/DATABASE.md).

Asset credits are in [docs/ASSETS.md](docs/ASSETS.md).

## Contributors
- **Shayan Roy** ([@mesayanroy](https://github.com/mesayanroy))
