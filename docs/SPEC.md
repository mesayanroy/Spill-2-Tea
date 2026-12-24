# SPILL 2 TEA: build prompt for Claude Code

You are the lead engineer and technical artist on **Spill 2 Tea**, a two-player, first-person, 3D browser game for couples in long-distance relationships. Two partners in different cities share one house. They cook, work, decorate, dance, look after a pet, watch films and fall asleep there together. Love, trust and time spent together drive the whole economy.

I have one day. I want a game my partner and I can open from two different cities and play. I would rather have a smaller number of things that feel real than many that feel broken, but everything in this file is wanted, and section 2 gives the order.

The floor plan drawing is at `docs/floorplan.png`. This file is the spec.

---

## 0. How to work

1. Copy this file to `docs/SPEC.md`. Write a short `CLAUDE.md` (under 150 lines) holding only the commands, folder layout, conventions and hard rules from section 1. Point it to `docs/SPEC.md` for detail.
2. Keep `docs/PROGRESS.md`: the current gate, what is done, what is stubbed, known bugs, decisions you took. Update it at each gate, so a fresh session can continue from it.
3. Before writing code, check the current stable versions and peer dependencies of every package in section 3 on npm and in its own docs. Pin exact versions. Do not rely on remembered APIs for Colyseus, React Three Fiber, drei or Rapier, because they have changed.
4. Work gate by gate (section 2). At each gate, run the checks, take the screenshots, look at them yourself, fix what looks wrong, commit, then go on. Do not wait for my approval between gates.
5. When the shared types and the object registry are stable (end of Gate 2), you may run subagents in parallel on separate folders: landing page, work mini-games, UI panels, room dressing. Do not let two agents edit the same files.
6. When a detail is missing, choose the option that suits a warm, realistic home, note it in `docs/PROGRESS.md`, and continue. Ask me only for the items in section 20.
7. Report honestly. If something is a placeholder, say so in `PROGRESS.md` and in your summary. Never describe a feature as working unless you have run it.

---

## 1. Hard rules

These hold in every session. Put them in `CLAUDE.md`.

- **First person everywhere in the house.** The camera sits at the character's eyes. You see your own hands and body when you look down, your partner in full, and yourself in mirrors. The only third-person views are the landing page and the character creator.
- **Two people per house.** A house room holds exactly two members. A third person can never join, watch, or read anything.
- **Both must say yes.** Every paired action (hug, kiss, cuddle, hold hands, dance, sleep, shower) is a request the partner accepts. Declining never costs points, coins or mood. Either player can press `X` to stop at any time, and it ends for both immediately.
- **Tender, never explicit.** Hugs, kisses, cuddles and sleeping side by side are the emotional centre. There is no nudity and no sexual content. Beds: clothed, under a blanket, fade to morning. Showers and baths: behind frosted glass, steam and foam, with only heads and shoulders visible. The avatar set has no nightwear or swimwear, so never show or build an undressed body.
- **Adults only.** Sign-up asks both players to confirm they are 18 or over. The character list contains adult models only. Never load the child models that ship in the avatar library.
- **The server owns money and love.** Coins, bond, hearts, inventory, prices and cooldowns are calculated and written on the server only. The client sends intentions, never amounts.
- **Data, not code, for content.** Rooms, doors, objects, actions, items, recipes, jobs and pet tricks live in typed data files. Adding a lamp must not need a new component.
- **Every asset is licensed.** Record source, author, licence and URL in `docs/ASSETS.md` for each file. Do not use ripped, trademarked or unclear assets.
- **No secrets in the repo.** Keys go in `.env.local`. Commit `.env.example` only.

---

## 2. Build order

Each gate leaves a playable game. If the day runs short, stop at the last gate that passes its checks and leave it deployed. Never start a gate while the previous one is failing.

**Gate 1: Two people in one house.**
Repo, floor plan data, walls, floors, doors, lighting, first-person walking with collisions, two realistic avatars walking and idling, room codes, live position sync, voice, text chat. Deployed on a public URL.
*Pass when:* two browsers join with a code, see each other walk smoothly, hear each other, and walk from the front door to every room.

**Gate 2: The core loop.**
Object registry and interaction system, sitting, beds, paired-action system with hug, hold hands, cuddle on sofa, dance and sleep. Bond, hearts, coins, health, one working job, shop, one gift, one meal cooked together, accounts, database, save and resume.
*Pass when:* a new couple can sign up, work, earn, buy a gift, give it, cook, eat, hug, log out, log back in, and find everything as they left it.

**Gate 3: The house comes alive.**
Every room dressed and lit. Full kitchen, oven, dishwasher and laundry animation. Bathrooms, closet, character creator, mirrors, TV and projector, games area, gym, pet with commands.
*Pass when:* every row of the table in section 6 works for at least its first two verbs.

**Gate 4: The story and the shine.**
Landing page scroll story, sound, weather and time of day, automation, recipe book, photo frames, levels and milestones, remaining jobs, onboarding.

**Gate 5: Hardening.**
Section 18 checks, performance pass, reconnection, phone fallback, privacy checks, final deploy, `README.md`.

**Only after Gate 5:** WebXR headset mode, cars and garage, holiday events.

---

## 3. Stack

Use this unless a package turns out to be broken on the day. If you change something, say why in `PROGRESS.md`.

| Part | Choice | Notes |
|---|---|---|
| Client | Vite, React 19, TypeScript strict | Single-page app. pnpm workspace: `apps/web`, `apps/server`, `packages/shared` |
| 3D | three.js, **@react-three/fiber v9 stable**, **@react-three/drei v10** | Do **not** use fiber v10. It is an alpha built around WebGPU, and post-processing needs the WebGL renderer |
| Physics | @react-three/rapier (the version matching fiber v9) | Kinematic capsule for players, dynamic bodies for balls only |
| Post | @react-three/postprocessing with N8AO | Ambient occlusion, light bloom, vignette, SMAA, AgX or ACES tone mapping |
| State | zustand | |
| Realtime | **Colyseus 0.18** (Node, TypeScript) | Read its 0.18 docs first. Schema and room APIs changed from older tutorials |
| Accounts and data | Supabase: Postgres, Auth, Storage, row level security | The server uses the service key, the client only its own session |
| Voice | LiveKit Cloud with `@livekit/components-react` or `livekit-client` | Partners are on different networks, so a hosted relay matters. Free plan has a monthly minute cap, so show a clear message if it runs out |
| Landing scroll | GSAP ScrollTrigger driving one `progress` value | Same 3D scene as the game |
| Tests | Vitest, Playwright (two browser contexts) | |
| Hosting | Static client on Vercel or similar, Colyseus on a host that supports long-lived WebSockets | Pick the region closest to both players |

Dedupe three.js in Vite: `resolve: { dedupe: ['three'] }`.

---

## 4. Characters, motion and assets

### 4.1 People

Ready Player Me closed in January 2026. Do not use it.

**Use the Microsoft Rocketbox avatars** (MIT licence): realistic, rigged adults with facial blendshapes.

- Web-ready GLB versions: `github.com/ch-bas/rocketbox-threejs`. The models are in the GitHub **release zips**, not in the repo. Take the `mid` set (1024 px textures) and the animations zip. Files load with `GLTFLoader` plus `MeshoptDecoder`.
- It is a small third-party project. Pin the version, copy the files you need into our own storage, and read the loader before using it. If it fails, convert the originals from `github.com/microsoft/Microsoft-Rocketbox` with Blender.
- Face control: 52 ARKit shapes and 15 visemes per head (for example `AK_44_MouthSmileLeft`).
- Build an allowlist of 8 women and 8 men, all adults, in everyday clothing. Look at each one rendered before choosing. Avoid models with known missing face bones, such as `Female_Adult_16`.

### 4.2 Motion

Natural movement matters more than anything else in this project.

1. **Base clips:** the shared Rocketbox set: idle, breathe, look around, yawn, walk, stroll, start, stop, turn, sit down, sit idle, stand up, talk, listen, wave, phone, drink, newspaper, table work.
2. **More motion capture on the same skeleton:** `huggingface.co/datasets/codepawl/rocketbox-motions-glb` (MIT): dancing in several moods, laughing, clapping, cheering, listening and talking gestures, chair gestures. Keep the clip, drop the mesh.
3. **My hand-downloaded clips:** Mixamo has no API, so I download clips myself into `assets-inbox/mixamo/`. Write `scripts/retarget.ts` to map Mixamo bones to the Rocketbox `Bip01` bones, preserving hip height. If the folder is empty, continue without it. Never commit raw Mixamo files to a public repo.
4. **Authored paired poses:** I did not find a free library that covers hugs, kisses, cuddling and sleeping side by side for two bodies of different heights. Build these with the pose system in section 8.3.

**Motion quality rules**

- Cross-fade every change over 0.2 to 0.35 s. Never snap.
- Match walk playback speed to actual ground speed so feet do not slide. Add foot IK on stairs.
- Turn in place when the view rotates more than 60 degrees from the hips.
- Layer on every avatar: breathing, blinking every 2 to 6 s, small eye movements, and head look-at toward the partner within 3 m, limited to 60 degrees and smoothed.
- Voice drives the mouth: use voice volume to blend `JawOpen` and two or three visemes.
- Expressions follow mood: soft smile, laugh, sleepy, sad.
- Sitting, lying and object use must align hands and hips to the furniture with two-bone IK, so nothing floats and nothing cuts through.

### 4.3 Furniture, materials, light

- **Poly Haven** (CC0): furniture models, PBR textures and HDRIs, through its public API at `api.polyhaven.com`. Read its API terms and send a descriptive User-Agent. 1K textures by default, 2K only for the living room and main bedroom hero pieces.
- Fill gaps with other CC0 or CC BY sources, credited in `docs/ASSETS.md`.
- **Build in code when moving parts matter:** oven door, stove knobs and flames, fridge, dishwasher racks, washing machine drum, taps, doors, curtains, drawers, wardrobes, gym machines, hoop and net. Use bevelled edges and proper PBR materials. No bare boxes in a finished room.
- Convert everything to meshopt GLB with WebP textures through one script, `scripts/optimize-assets.ts`.

### 4.4 Pets

I found no free animated dog and cat that are also realistic. So:

- Load whatever is in `assets-inbox/pets/dog.glb` and `cat.glb`, with a clip-name mapping file `pets.clips.json`.
- If empty, use a CC0 animated dog and cat (Quaternius has some), and improve them with a fur-like material, IK head look and tail motion. Mark them as placeholders in `PROGRESS.md`.

### 4.5 Sound

CC0 only. Footsteps by floor type, doors, taps, sizzling, oven tick and ding, rain, birds, purring, a fireplace, soft interface sounds. Positional audio for objects and for the partner's voice.

---

## 5. The house

The plan below was measured from my drawing at 20 pixels to 1 metre and checked: 30 rooms fill the 44 × 21.5 m shell with no gaps or overlaps, every door sits on a shared wall, and every room can be reached from the entry. **Use it exactly.** Save it as `packages/shared/src/house/plan.json` and generate all walls, floors, ceilings, colliders and door openings from it.

- Origin is the north-west (top-left) corner. **x** runs east, **z** runs south, metres.
- `rects` are `[x0, z0, x1, z1]`.
- `doors` are `[a, b, axis, wall, centre, width, kind]`. `axis: "x"` means the wall lies at constant x = `wall` and the opening is centred at z = `centre`. `axis: "z"` is the reverse. `OUT` is the garden.

```json
{
  "size": [44, 21.5],
  "rooms": {
    "exit_nook": [[0,0,2.5,1.25]],
    "passage_nw": [[0,1.25,2.5,5.25],[2.5,2.75,8,5.25]],
    "store_room_1": [[2.5,0,8,2.75]],
    "bathroom_1": [[8,0,11.5,4]],
    "bedroom_2": [[11.5,0,20,4]],
    "indoor_games": [[20,0,36.75,4]],
    "inventory": [[36.75,0,44,4]],
    "balcony_w": [[0,5.25,3.25,21.5]],
    "main_bedroom": [[3.25,5.25,8,12.25]],
    "temple": [[3.25,12.25,8,15.5]],
    "corridor_w": [[3.25,15.5,8,17]],
    "bathroom_2": [[3.25,17,8,21.5]],
    "working_room_1": [[8,4,11.5,8.25]],
    "working_room_2": [[8,8.25,11.5,15.5]],
    "stairs_w": [[8,15.5,11.5,21.5]],
    "kitchen_small": [[11.5,4,16.25,8]],
    "laundry": [[11.5,8,16.25,11.75]],
    "walk_in_closet": [[11.5,11.75,16.25,15.5]],
    "living_room": [[16.25,4,31.25,11.5]],
    "main_bathroom": [[16.25,11.5,26.75,15.5]],
    "stairs_e": [[26.75,11.5,31.25,15.5]],
    "ball_room": [[11.5,15.5,22,21.5]],
    "passage_s": [[22,15.5,28,21.5]],
    "store_room_2": [[28,15.5,31.25,21.5]],
    "pet_room": [[31.25,4,39.25,8.75]],
    "studio": [[31.25,8.75,39.25,11.25]],
    "main_kitchen": [[31.25,11.25,39.25,17.5]],
    "balcony_e": [[39.25,4,44,13.75]],
    "store_room_3": [[39.25,13.75,44,17.5]],
    "entry": [[31.25,17.5,44,21.5]]
  },
  "doors": [
    ["OUT","entry","z",21.5,41,1.2,"front_door"],
    ["OUT","exit_nook","z",0,1.25,1.0,"exit_door"],
    ["OUT","passage_s","z",21.5,25,1.8,"glass_exit_door"],
    ["OUT","balcony_w","x",0,18,1.2,"garden_gate"],
    ["OUT","balcony_e","x",44,9,1.2,"garden_gate"],
    ["exit_nook","passage_nw","z",1.25,1.25,1.2,"opening"],
    ["passage_nw","store_room_1","z",2.75,6,0.9,"door"],
    ["passage_nw","bathroom_1","x",8,3.35,0.9,"door"],
    ["passage_nw","working_room_1","x",8,4.7,0.9,"door"],
    ["passage_nw","main_bedroom","z",5.25,6.5,0.9,"door"],
    ["passage_nw","balcony_w","z",5.25,1.6,1.2,"glass_door"],
    ["main_bedroom","balcony_w","x",3.25,8.5,2.4,"sliding_glass"],
    ["main_bedroom","temple","z",12.25,5.6,1.2,"carved_door"],
    ["temple","corridor_w","z",15.5,5.6,1.0,"door"],
    ["corridor_w","balcony_w","x",3.25,16.25,1.0,"glass_door"],
    ["corridor_w","bathroom_2","z",17,5.6,0.9,"door"],
    ["corridor_w","stairs_w","x",8,16.25,1.0,"opening"],
    ["stairs_w","working_room_2","z",15.5,10.25,0.9,"door"],
    ["stairs_w","ball_room","x",11.5,17.5,1.6,"double_door"],
    ["working_room_1","working_room_2","z",8.25,9.75,0.9,"door"],
    ["working_room_1","kitchen_small","x",11.5,6,0.9,"door"],
    ["working_room_2","laundry","x",11.5,10,0.9,"door"],
    ["kitchen_small","living_room","x",16.25,6.5,1.4,"opening"],
    ["kitchen_small","laundry","z",8,14,0.9,"door"],
    ["laundry","walk_in_closet","z",11.75,14,0.9,"door"],
    ["walk_in_closet","main_bathroom","x",16.25,14,0.9,"door"],
    ["bathroom_1","bedroom_2","x",11.5,2,0.9,"door"],
    ["bedroom_2","living_room","z",4,17.4,0.9,"door"],
    ["living_room","indoor_games","z",4,26,1.8,"double_door"],
    ["indoor_games","inventory","x",36.75,2,1.2,"door"],
    ["inventory","balcony_e","z",4,41.5,1.2,"glass_door"],
    ["living_room","pet_room","x",31.25,6.5,1.0,"door"],
    ["living_room","studio","x",31.25,10,1.8,"opening"],
    ["living_room","stairs_e","z",11.5,29,1.4,"opening"],
    ["pet_room","studio","z",8.75,35,1.0,"door"],
    ["pet_room","balcony_e","x",39.25,6,1.0,"glass_door"],
    ["studio","balcony_e","x",39.25,10,1.6,"sliding_glass"],
    ["studio","main_kitchen","z",11.25,35,2.4,"opening"],
    ["main_kitchen","stairs_e","x",31.25,12.6,1.0,"door"],
    ["main_kitchen","store_room_3","x",39.25,15.6,0.9,"door"],
    ["main_kitchen","entry","z",17.5,38,1.8,"opening"],
    ["stairs_e","main_bathroom","x",26.75,13.5,0.9,"door"],
    ["stairs_e","passage_s","z",15.5,27.375,1.1,"opening"],
    ["passage_s","ball_room","x",22,18.5,1.6,"double_door"],
    ["passage_s","store_room_2","x",28,18.5,0.9,"door"]
  ]
}
```

**How the drawing was read.** The three small boxes became the bedroom 2 door, the closet-to-main-bathroom door and the entry doormat. I drew no other doors, so the rest were added. One wall moved: `store_room_2` was narrowed so that `passage_s` connects to `stairs_e`, which was closed off in the drawing. `passage_s` also has the second garden exit from my list.

**Build details**

- Ceiling 3.0 m, living room 3.8 m, ball room 4.2 m. Doors 2.1 m high. Interior walls 0.12 m, outer walls 0.25 m, centred on the lines. Round exposed interior corners slightly, as in the drawing.
- Entry: a doormat inside the front door at x 40.2 to 42.0. A built-in **shoe rack** fills the triangle (31.25, 17.6), (31.25, 21.5), (37, 21.5), low and angled, with a bench edge. Second shoe rack in `passage_nw` by the exit.
- `balcony_w` and `balcony_e` are open to the garden, with railings, plants, seats and string lights.
- Garden and boundary: a planted strip 4 m wide around the house, a boundary wall, a gate in front of the front door, a skyline backdrop.
- **Windows with curtains** on outer walls: bedroom 2, games area, inventory, ball room, stairs west, store rooms (small, high). Frosted in bathrooms 1 and 2. The main bedroom gets its light from the sliding glass to the west balcony, with full-height curtains. Curtains open and close with an animation and really change the light in the room.
- The living room, both working rooms, small kitchen, laundry, closet, main bathroom and temple have no outer wall. Give them **skylights** so they get daylight.
- **Lower level:** the drawing shows two stair passages but no gym, and my list needs one. Both stairs lead down to one gym room, x 11.5 to 26.75, z 11.5 to 21.5. West flight footprint `[8, 18, 9.2, 21.5]`, east flight `[28.6, 14.3, 31.25, 15.5]`. Build the top steps as real geometry with a floor opening and railing. Partway down, fade for 0.4 s and place the player at the matching flight in the gym.
- **Dining:** there is no dining room on the drawing. Put a six-seat dining table in the east end of the living room, x 26 to 30.5, close to the studio opening and the main kitchen, keeping 1 m clear in front of every door. The projector screen drops from the ceiling so both sofa and table can see it.

**Style:** a contemporary Indian home that two people have collected over time. Warm wood, lime-washed walls, stone and terrazzo in wet rooms, brass details, linen, plants, books, framed photos. Each room has its own colour. It should look lived in and cared for, not like a showroom.

---

## 6. Rooms, objects and actions

Every object is an entry in the registry (section 8.1). "Together" means it has a two-person version.

| Room | Objects | Things to do |
|---|---|---|
| Entry | Doormat, shoe rack, key bowl, coat hooks, mirror | Take off or change shoes, leave a note, greet partner (together) |
| Living room | 3 sofas, coffee table, big TV, drop-down projector, speakers, paintings, photo frames, rug, bookshelf, lamps | Sit, cuddle (together), watch (together), play music, slow dance (together), hang photos, read |
| Dining (living room, east end) | Table, 6 chairs, candles, projector view | Set table, light candles, eat (together), candlelight dinner (together), film dinner (together), feed each other a bite (together) |
| Main kitchen | Oven, induction or electric cooktop, fridge, basin, dishwasher, utensil rail, ration shelves, island | Cook (together), bake, wash dishes (together), load dishwasher, stock ration, save recipe |
| Small kitchen | Kettle, toaster, small fridge, basin | Make tea (together), quick snack. Tea is the game's signature: two cups, steam, a poured stream |
| Main bedroom | Large bed, wardrobe, big mirror, curtains, lamps, dresser | Sleep (together), cuddle (together), read in bed, open curtains, leave a pillow note |
| Bedroom 2 | Bed, desk, mirror, window | Sleep, read, guest or quiet room |
| Temple | Carved mandir, diya, bell, incense, flowers, floor cushions | Light the diya, ring bell, sit quietly (together). Respectful, and neutral about which deity: the couple can place their own picture |
| Working rooms 1 and 2 | Desk, 2 monitors, dock with ports, chair, headset, whiteboard, bookshelf, meeting camera setup | Start a work session, join a meeting, plan on the whiteboard. One room per partner by default |
| Walk-in closet | Wardrobes, shoe wall, watch and jewellery drawers, full mirror, vanity | Change outfit, accessories, hair, make-up, pick an outfit for partner |
| Laundry | Washer, dryer, basket, ironing board, drying rack | Wash, dry, fold (together), iron |
| Main bathroom | Bathtub for two, double basin, shower, cupboard, towels, candles | Bath (together), shower, brush teeth (together), wash hands |
| Bathrooms 1 and 2 | Shower, basin, cupboard, toiletries | Shower, brush teeth, wash hands, skincare |
| Pet room | Pet house, bowls, toys, grooming table, pet wardrobe | Feed (together), groom, play, train, dress the pet |
| Studio | Piano or guitar, easel, camera corner, yoga mats | Play music, paint a picture that can be hung on a wall, take a couple photo (together) |
| Ball room | Mirror wall, chandelier, speaker, open floor | Ballroom and party dances (together), light show |
| Indoor games | West half: football turf, one goal, scoreboard. East half: basketball key, one hoop, scoreboard | Penalty shoot-out, one-on-one, free throws, three-point challenge (all together) |
| Gym (lower level) | Dumbbell rack, barbell and squat rack, bench press, leg press, chest press, cable machine, treadmill, mats | A short rhythm for reps on each machine. Partner can spot or count (together) |
| Inventory room | Shelves with your owned items, shop terminal, gift-wrapping table, safe showing your balance | Browse, buy, wrap a gift, place items in the house |
| Balconies | Chairs, swing (jhula), telescope, planters, railing | Sit (together), stargaze (together), water plants, watch sunset or rain |
| Store rooms 1 to 3 | Shelves, tools, bulk ration, seasonal decorations | Store and fetch, refill ration, hidden story items |

**Cooking detail.** Fridge opens with interior light. Cutting is a rhythm input with the knife hand following it. The pan heats, oil shimmers, food changes colour from raw to cooked to burnt through a shader value, and steam rises. The oven: door hinge, rack slides out, interior glow, food rising behind the glass, timer dial, ding, oven mitts. In a shared cook, one partner chops while the other stirs. Finished dishes are real objects you carry to the table. The couple names the dish, and it is saved in the **recipe book** with ingredients, steps, a snapshot, who cooked it and both ratings.

**Dishes** become dirty and stay on the table until someone washes them. **Clothes** become worn after several uses and need laundry. Doing a chore for your partner earns bond.

---

## 7. Look and performance

- HDRI sky per time of day (dawn, day, golden hour, night) and optional rain. One sun light with shadows. Warm lamps that really switch on and off.
- Time of day follows a shared house clock. Both partners also see small wall clocks with each other's real local time.
- Load by room: draw only the current room and those visible through its doors. Preload neighbours. Only lights in drawn rooms are active, with at most two shadow-casting lights besides the sun.
- Mirrors: a real planar reflection, active only for the mirror being looked at within 5 m, at half resolution. Show the player's head in mirrors but hide it from the first-person camera, using layers. The Rocketbox head and body are separate meshes, which makes this simple.
- Instancing for books, tiles, plants and chairs. Avatars drop to the `low` set past 10 m.
- **Budgets:** 60 fps at 1080p on a mid-range laptop with integrated graphics on Medium, never under 30. Under 350 draw calls and 700k triangles in any view. Under 25 MB before the player is standing in the house, with the rest streamed.
- Quality setting: Low, Medium, High, chosen automatically from a short measured test and changeable.

---

## 8. Interaction systems

### 8.1 Object registry

```ts
type HouseObject = {
  id: string; room: RoomId; model: ModelRef;
  position: Vec3; rotationY: number;
  states?: Record<string, StateDef>;         // open, on, dirty, cooking...
  anchors: { id: string; position: Vec3; rotationY: number; pose: PoseId }[];
  verbs: VerbId[];
  ownedItemId?: string;
};
type Verb = {
  id: string; label: string; key?: string;
  mode: 'solo' | 'pair' | 'either';
  requires?: Condition[]; durationSec: number;
  clip: ClipRef | PairPoseRef; steps?: MiniGameRef;
  effects: EffectId[];                       // resolved on the server
};
```

Looking at an object within 2 m shows its name and one main verb. `E` does it. Holding `E` opens a radial menu of all verbs. A seat or bed side is reserved on the server before a player moves into it.

### 8.2 Controls

`WASD` walk, mouse look, `Shift` hurry, `E` interact, `Q` partner menu when looking at the partner, `T` chat, `V` mute, `C` pet command line, `B` inventory, `M` house map with a "where is my partner" dot, `X` stop, `Esc` menu. All shown in a help card and rebindable. On touch: two thumb zones and buttons. Gamepad if time allows.

### 8.3 Paired actions

One system runs all of them:

1. Player A picks an action. The server checks both are free and within range, then sends a request to B.
2. B sees a gentle prompt, with accept or "not now". It disappears after 20 s with no penalty.
3. On accept, the server creates a `PairSession`: action, anchor, both roles, and `startAt` in server time.
4. Both clients walk their avatars to the anchor and align over 0.5 s, then play **enter → loop → exit** from the same server clock, so both screens show the same moment.
5. `X` from either player, or a disconnect, plays the exit for both.

Poses are data: a base clip per role, offsets from a shared anchor, spine, neck and head adjustments, and **contact targets**, for example A's left hand to B's upper back, or forehead to forehead. Solve contacts with two-bone IK, and scale offsets by each avatar's shoulder height so any pairing fits. Add breathing in slight counter-phase and small weight shifts so held poses never freeze.

Build a dev page, `/dev/pose`, that shows both avatars, sliders for every offset and contact, side, top and first-person views, and a "copy JSON" button. Use it to author and to screenshot every pose.

Required: hug, long hug, hold hands (standing, and walking together with one leading), kiss on cheek, forehead and lips, cuddle on sofa, head on shoulder, lap rest, comfort (when partner's mood is low), slow dance, lively dance, high five, feed a bite, sleep back to back, sleep cuddled, sit together on the swing.

**First-person camera in paired actions:** follow your own eye position with strong smoothing, reduce head bob to zero, let the player look around freely within 70 degrees, narrow the field of view slightly, and soften the background. For a kiss, ease to a close view, then close the eyes with a soft vignette.

### 8.4 When a partner is offline

Different time zones are the normal case, so the house must feel shared even alone.

- An offline partner appears asleep in bed, or wherever they chose to rest.
- You can still care for them: leave a voice or written note, cook and leave a covered plate, tuck in the blanket, place a wrapped gift, do their laundry, feed the pet, leave a song playing for them.
- On their next login they get a short "While you were away" walk-through that shows each thing in the room where it happened.
- Both can plan a date on a shared calendar, shown in both time zones.

---

## 9. Character creator

Third person, in the closet, in front of the mirrors with a slow turntable and good portrait light.

- Choose a woman or a man, then a face and body from the allowlist.
- **Clothing layers.** Rocketbox clothing is part of the body mesh and texture. Build region masks for top, bottom, shoes and skin from the dominant bone weight of each vertex, then refine by texture colour where cloth meets skin. Use them in a shader to change colour, pattern, fabric roughness and decals for each region separately.
- **Outfit change.** Try combining the head of one avatar with the body of another on the same skeleton, with matched skin tone and a collar or necklace hiding the seam. Spend a limited effort on this. If the seam looks wrong, keep the player's face and offer outfits through the layer system only.
- **Hair:** colour, highlights and gloss through a tint. Styles come from the chosen head.
- **Make-up:** lipstick, blush, eyeliner, eyeshadow, brow shade, nail colour, as adjustable overlays on the head texture. Available to everyone, shown first for women.
- **Beard shade and brow** options, shown first for men.
- **Accessories** attached to bones: watch, necklace, earrings, ring, bracelet, glasses, hat, bag. These are shop items, visible to both players and in mirrors.
- "Design your own": pick fabric, pattern, two colours and a name, and save it as a garment or shoe in your closet. You can make one for your partner.
- Choose a profession, hobbies, diet preference (including vegetarian, vegan, Jain, halal), a display name and a nickname only your partner sees.

If you have time after Gate 5 and Blender is available, test MPFB (the MakeHuman add-on, whose assets and output are CC0) for fully separate garments and hair.

---

## 10. Work

Both partners work from home. A session lasts about 8 minutes at the desk: sit down, monitors wake up, a meeting or task begins. Three short tasks are scored together as **quality**, from 0.5 to 1.5.

| Profession | Tasks |
|---|---|
| Doctor | Online consultations with fictional patients: ask the right questions, sort by urgency, choose the next step. Clearly labelled as a game, with no real medical advice |
| Software engineer | Arrange an algorithm's steps, find the bug, build a system diagram from blocks, draft a research abstract |
| Designer | Match a brief, balance a layout, choose a palette |
| Teacher | Plan a lesson, answer students, mark work |
| Writer | Cut a paragraph, order a story, choose a headline |
| Chef consultant | Build a menu, price a dish, fix a recipe |

- Tasks come from data files, with at least 12 per profession for doctor and engineer and 6 for the others.
- **Working together:** if both work at the same time, each gets +10% pay. A partner can bring tea to the desk (+0.1 quality, and bond).
- Promotions after 10, 30 and 75 sessions raise base pay by 10% each.
- All professions have the same base pay, so neither partner's choice is worth less.

---

## 11. Love, hearts and coins

This is the heart of the game. Implement it in `packages/shared/src/economy.ts` as pure functions with unit tests, run by the server only.

**Three numbers**

- **Bond** `B`, 0 to 100, shared by the couple. Starts at 30. Shown as the love bar.
- **Hearts**, each player's own points. They only fall through neglect or a disliked gesture, and they unlock levels and story moments.
- **Coins**, each player's own bank account. Starts at 300. Players can transfer coins, and can open a joint jar for shared goals.

**Bond gain per action**

```
gain = base × presence × variety × mood × room

presence = 1.0 together, 0.5 when partner is offline
variety  = 0.6 ^ n,  n = times this same action counted in the last 24 h
mood     = 0.7 + 0.6 × (receiver mood / 100)
room     = 1 − (B / 100)²
```

Total bond gain is limited to **4 per day** per couple. The limit means that love grows from showing up, not from repeating one button.

| Action | base |
|---|---|
| Kiss, high five, tea together | 0.5 |
| Hug, hold hands, chore for partner, note, brush teeth together | 1.0 |
| Eat together, dance, watch together, feed or play with pet together, play sport together, gym together | 1.5 |
| Cuddle, comfort when partner is sad, sleep together, planned date kept | 2.0 |
| Cook together, candlelight dinner, first-time milestone | 2.5 |

- Hearts for the person who acts: `round(10 × base)`. For paired actions, both receive them.
- Coins for paired actions: `round(6 × base)` each, limited to 120 per player per day.
- **Reactions.** After a gift, meal or gesture, the receiver can answer *loved it* (gain × 1.25), *nice* (× 1), or *not for me* (bond −2, giver hearts −10). Tapping nothing counts as *nice*. "Not now" on a request is never a dislike.

**Pay**

```
pay = round(100 × quality × promotion × teamwork × (0.6 + 0.8 × B / 100))
```

Three paid sessions per player per day. A happy home pays better: at quality 1 it is 84 coins at bond 30, 124 at bond 80, 64 at bond 5.

**Costs.** Each player pays 60 coins a day for rent, power and basic ration. The balance never goes below zero.

**Neglect.** The clock starts at the last caring act by that player, live or left for an offline partner.

- First 24 h: nothing happens.
- After 24 h: bond −6 per day (never under 10), and that player's hearts −20 per day.
- After 72 h: that player also loses 10% of their coins per day.
- A returning player gets a "welcome home" bonus: the first three shared actions count double.
- **Away mode:** either partner can propose it, both agree, up to 14 days. Neglect and daily costs pause. Exams, travel and illness should not punish a couple.

**Check your implementation against these numbers.** One player, daily batch order: actions, then neglect, then work, then costs. Receiver mood is 75, sessions are quality 1 with no bonuses. The active day is six actions with bases 2.5, 1, 1.5, 2, 1, 0.5 (no repeats) and 2 work sessions. In this batch model, the first missed day is free, bond and hearts fall from the second, and coins shrink by 10% from the fourth.

| Couple | Day 7: bond / coins / hearts | Day 14 | Day 30 |
|---|---|---|---|
| Plays every day | 58.0 / 1591 / 595 | 84.7 / 3194 / 1190 | 99.3 / 7418 / 2550 |
| Plays every second day | 46.0 / 820 / 340 | 58.0 / 1171 / 595 | 87.3 / 2545 / 1275 |
| Stops after day 7 | 58.0 / 1591 / 595 | 22.0 / 719 / 475 | 10.0 / 0 / 155 |

Round only pay, and the figures at the end for display. Write these as tests.

**Levels** by the couple's combined hearts: New Keys (0), Settling In (500), Inside Jokes (1,500), Home (3,500), Roots (7,000), Forever Tea (12,000). Each opens a small story scene, decorations and one new paired action.

---

## 12. Health and mood

Each player has energy, food, hygiene, fitness and mood, from 0 to 100. They change only while the player is online, so nobody returns to a starving character.

- Per online hour: energy −10, food −15, hygiene −8. Fitness falls 2 per real day.
- Sleep restores energy. A healthy meal gives food +40 and health, junk food gives food +30 and a short mood lift. Shower gives hygiene +60. A gym session gives fitness +6 and costs energy 15.
- **Health** = 0.3 × food + 0.25 × energy + 0.2 × hygiene + 0.25 × fitness.
- Mood drifts toward `0.5 × health + 0.5 × bond`, moved by gifts, meals, comfort, music and pet play. Players can also set their real mood by hand ("rough day"), which tells the partner and unlocks *comfort*.
- Effects are gentle: slower walk when tired, a yawn, messy hair. No death, no fainting.
- Never show weight, calories or body judgements.

---

## 13. Pet

- Choose a dog or a cat, breed look, colour, and a name together. The pet belongs to both.
- Needs: food, play, cleanliness, trust. Buy food, bowls, beds, toys and clothes in the shop.
- Behaviour: a small state machine: sleep, wander, follow, greet at the door, beg near the table, chase, play, sit by a sad player, curl up on the bed. Use a navmesh or waypoint graph built from the door data.
- **Free will first.** It comes, chases and plays when told. Without a command it lives its own quiet life.
- Tour: "show around" makes it walk with you through the rooms.

**Command line** (`C`), designed so that players learn a little programming logic:

| Level | Opens at trust | Examples |
|---|---|---|
| Easy | 0 | `sit`  `come`  `follow`  `stay`  `sleep` |
| Medium 1 | 25 | `fetch ball`  `go kitchen`  `find partner` |
| Medium 2 | 50 | `go balcony then sit`  `dance x3` |
| Medium 3 | 75 | `when partner enters then greet`  `every 8h eat` |

Write a small real parser with friendly error messages ("I know `go`, but where? Try `go kitchen`"), autocomplete, and a trick book of discovered commands. The chance of obeying is `0.6 + 0.4 × trust / 100`, and the pet reacts when it is confused. Cats obey 15% less and look unimpressed.

**Home automation** uses the same language on devices bought in the shop: robot vacuum, auto feeder, dishwasher, washing machine, lights, curtains, speaker. Examples: `every 8h feed pet`, `when night then curtains close`, `when partner enters then play our song`. Allow five rules per house, more with levels.

---

## 14. Shop, gifts and ownership

- Categories: clothes, shoes, jewellery, watches, furniture, art, electronics (TV, speakers, projector), kitchen, ration, pet, gifts, and big assets.
- At least 80 items at Gate 3, in one data file. Price guide: ration 15, flowers 30, toy 40, shirt 120, dress 250, speaker 400, watch 600, necklace 900, TV 1,200, sofa 1,500, projector 1,800, car 9,000 (shown in the drive outside; driving is not part of the game).
- Buy for yourself or as a gift. Wrap it, write a card, and hand it over in a paired animation or hide it in the house. The partner unwraps it in first person.
- Place furniture and art in decorate mode with grid snap and collision checks. Paintings from the studio and uploaded photos can be framed.
- No real money, no loot boxes, no advertising.

---

## 15. Talking, music and films

- **Voice:** push to talk or open mic, positional at a distance, clear when close. Never recorded.
- **Chat:** a side panel and quick bubbles above the head. History is saved, searchable, and visible only to the two of you. Reactions, stickers, voice notes, photos. Everything can be deleted by its author.
- **Letters:** longer notes written at a desk and found on pillows, the fridge or the mirror.
- **Music and films together:** paste a YouTube link at the TV, projector or speaker. Use the official IFrame player and keep play, pause and time in sync from the server, correcting only when the drift passes 1.5 s.
  - Follow YouTube's player rules: at least 200 × 200 pixels, visible while it plays, normal controls and ads untouched, nothing drawn on top. While seated, show the player on the TV or projector plane. While walking, dock it in a corner at full legal size, or pause it.
  - Bundle a few CC0 love songs and lo-fi tracks for dancing, so it works without any link.

---

## 16. Landing page

A scroll story in the same 3D engine, about 9 screen heights, told in one continuous camera move with no cuts to flat sections. Text is short and sits in the scene.

| Scroll | Scene | Line |
|---|---|---|
| 0 to 8% | Night, two apartment buildings in two cities, one lit window in each. Title | *Spill 2 Tea. One house. Two cities.* |
| 8 to 22% | Split view. Two curtains open. One of them leans on each sill. Rain in one city, clear sky in the other. Both look out | *Some days, the distance is the loudest thing in the room.* |
| 22 to 34% | Two phones glow. Message bubbles drift from one window to the other. The two halves of the screen lean toward each other | *So you made a place in between.* |
| 34 to 48% | Each walks to a front door in their own city and turns the handle. Both doors open into the **same** hallway. The split line dissolves | *Same door. Same key.* |
| 48 to 60% | They meet, stop, laugh, hug | *Hi. You're home.* |
| 60 to 78% | One long move through the house: tea poured in the kitchen, chatting at the table, a slow dance, reading back to back on the sofa, the dog arriving uninvited | One small line for each |
| 78 to 90% | Bedroom lamp goes off. The camera pulls back through the window. The house at night, two shadows behind the curtain | *What happens in the house stays in the house.* |
| 90 to 100% | Dawn. The front door, slightly open | Buttons: **Create our home** and **I have a room code** |

- The scroll position drives everything, so it plays backwards too. Character clips blend from scroll progress. If the visitor stops, idle motion continues, and a small "play the story" button scrolls it automatically.
- Pressing **Create our home** walks the camera through the open door into the character creator, without a page reload.
- First view under 6 MB and interactive quickly, with a poster image until then. The rest streams while they scroll.
- `prefers-reduced-motion` and weak devices get a still-image version with the same text.
- This is the first thing people see. Screenshot it at 12 scroll points and on a phone, look at the pictures, and refine at least twice.

**Interface style.** Quiet and warm, like a handwritten note on a kitchen counter. Colours: ink blue `#1B2333`, warm lamp `#F2B45A`, milk `#F6EFE4`, tea leaf `#5E7A5A`, hibiscus `#C4455A` for love only. Display type *Young Serif*, interface type *Figtree*. Thin panels, no glass blur, no neon, no gradients on text. In the house, the screen stays almost empty: the love bar, mood and coins appear when they change and then fade out. Icons are drawn as one set.

---

## 17. Backend

### 17.1 Accounts and pairing

- Sign in by email link or Google. 18+ confirmation is stored with a date.
- **Create our home** gives a code of 6 characters, without look-alikes such as O and 0. It is valid for 48 h, for one use, with rate limits on guesses. The creator sees who is asking to join and approves. After that, the pair is fixed.
- Either person can leave the home. Before that, offer an export of photos, recipes and letters. Both can delete their data.

### 17.2 Realtime

- One Colyseus room per home, `maxClients: 2`, joined with a server-checked token. Reconnection stays open for 60 s.
- Movement: the client moves itself and sends position, heading and motion state 15 times a second. The server checks speed and walls loosely. The partner's avatar is shown about 120 ms in the past with interpolation. Two trusting partners do not need competitive netcode.
- Synced state: players, object states, reservations, pair session, pet, cooking, media player, house clock.
- Ball sports: the server runs the ball, the clients predict their own throw or kick.
- Write to the database on important events, every 30 s, and on leaving. Coins and items change only in transactions with an idempotency key.

### 17.3 Tables

`profiles`, `homes`, `home_members`, `invites`, `avatars`, `garments`, `wallets`, `ledger` (append-only: every coin and why), `bond_state`, `care_events`, `items`, `owned_items`, `placements`, `object_states`, `recipes`, `meals`, `work_sessions`, `health_state`, `pets`, `pet_tricks`, `automations`, `messages`, `letters`, `photos`, `gifts`, `calendar_events`, `milestones`, `reactions`.

- Row level security on every table: a row is readable only by members of its home. Test it with a third account.
- Clients cannot write to `wallets`, `ledger`, `bond_state`, `owned_items` or `health_state` under any circumstances.
- Wallet balance must always equal the sum of its ledger entries. Add a test.
- Photos and voice notes go to a private storage bucket with short-lived links.
- Do not log message contents. Say plainly in the privacy page what is stored. Do not claim end-to-end encryption unless it is built.

---

## 18. Checks

Set these up at Gate 1 and extend them.

1. `pnpm check`: types, lint, unit tests. Plan tests: areas add up to 946 m², no overlaps, all rooms reachable.
2. **Two-player test** in Playwright with two browser contexts: sign up, pair, both see each other, hug request accepted, `X` ends it for both, decline costs nothing, work pays the right sum, a gift arrives, one player reloads and resumes, a third account is refused.
3. **Eyes on it.** Add debug addresses such as `/dev/shot?room=main_kitchen&view=2&time=golden`. `pnpm shots` saves two views of every room, every paired pose (side view and both first-person views) and 12 landing positions to `docs/shots/`. Open them and look for: floating or sunken feet, hands through bodies, stretched limbs, black materials, missing textures, empty walls, too dark or blown-out light, doors that do not line up. Fix, then shoot again.
4. `/dev/perf`: walk an automatic route through all rooms and record fps, draw calls and memory.
5. Economy tests with the table in section 11.
6. Before the final deploy, have a separate subagent compare the finished game with this spec, room by room, and list the gaps. Fix the serious ones and put the rest in `PROGRESS.md`.

---

## 19. What I will judge

1. Do the two characters look and move like people, up close, in a hug?
2. Does the main bedroom at golden hour and the kitchen while cooking make someone say "I want to live there"?
3. Can my partner join from another city with a code in under a minute?
4. Does leaving something for an offline partner feel meaningful?
5. Is anything broken in the first ten minutes?

---

## 20. What to ask me for

Ask for these together, once, at the start, and continue with local fallbacks while you wait:

- Supabase project URL and keys, LiveKit URL and keys, and my logins for the hosting services. I will put them in `.env.local` myself. Never ask me to paste a secret into the chat.
- Whether `assets-inbox/mixamo/` and `assets-inbox/pets/` will be filled.
- Permission before anything that costs money.

Local fallbacks: a Postgres container or local Supabase, voice disabled with a visible label, placeholder pet.

---

## 21. Start

Read `docs/floorplan.png` and this whole file. Then reply with: (a) the exact package versions you verified, (b) your folder structure, (c) anything here that is technically wrong or contradicts itself, with your correction, and (d) the list from section 20. Then begin Gate 1 without waiting.