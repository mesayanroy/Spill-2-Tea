# The city: plan and contracts

The house stays exactly as it is. Everything here is a second world that opens at the garden gate, in its own canvas, with
its own code in `packages/shared/src/city/` and `apps/web/src/city/`. The house code gets only small hooks (a gate, a zone,
a finder for what E does), never a change of a room, a pose or a rule.

## What was asked for

| # | Wish of the owner | Where it is built |
|---|---|---|
| 1 | A city of 5 to 10 km around the house: buildings, bungalows, apartments, roads, gardens | `plan.ts`, engine |
| 2 | People walking and jogging, cars, dogs, pets, birds that chirp, trees, planes in the sky | `life/` |
| 3 | Every kind of shop, all of them working, paid from each partner's own coins | places, `Shop` panel, server |
| 4 | Buying an apartment with earned coins, and going into it | property office, flats |
| 5 | Hospitals, clinics and everything else a city has | places and services |
| 6 | A roof terrace on our house, a gate, looking around in all directions | roof, gate |
| 7 | An aerial view, and a choice of cameras | Views, key `G` |
| 8 | Several cities, divided by state: Kolkata, Haridwar, Dehradun, Rishikesh, Bengaluru, Hyderabad | `cities.ts` |
| 9 | Airports: ticket, security check, boarding, the whole flight | airport, trips |
| 10 | Bus, taxi, cab | trips, bus lines |
| 11 | A phone: selfies, pictures of both, pictures of buildings, on the roof or in a café | phone |
| 12 | Cafés and restaurants | places and services |
| 13 | A landing page on which scrolling flies through the city, which rises out of its drawn plan. Then Play | `landing/` |
| 14 | Everything also with fingers, on phones and tablets | the same buttons as in the house |
| 15 | The house untouched | baseline pictures and tests |

## Rules
- All hard rules of `CLAUDE.md` hold. In the house the view is always first person. Outside one starts in one's own eyes, and can choose (see Views), because the owner asked for it. Pictures taken with the phone, the sky view and the flight's outside camera show people from outside, because that is what they are for.
- Money, tickets, flats, health and trips are decided by the server. A client says what it wants and from which place.
- Both people see the same city: the plan is a pure function of the city's id, and everything that moves by itself (cars, walkers, planes, birds) is a pure function of the server's clock. Nothing of it is sent over the net.
- No real brands on signs, cars or planes. Monuments are free impressions of public buildings. The temples stay neutral about which deity.
- No child models. Adults only, everywhere.
- Every asset is recorded in `docs/ASSETS.md`.

## Frame of reference
Metres, x east, y up, z south, yaw 0 faces +z. In Kolkata the numbers are the same as in the house: the house stands at 0..44, 0..21.5,
its garden wall at -4..48, -4..25.5, and the gate at x = 41, z = 25.5 opens south to the street.
`PAVE = 0` is the height of pavements and plots, `ROAD = -0.14` that of carriageways.

## The plan (`packages/shared/src/city/plan.ts`)
Streets run north to south at `xs` and east to west at `zs`. Every fourth or so is an avenue. Between them lie blocks. A block is worked out when
somebody asks for it (`plan.block(i, j)`), always the same way. Super-blocks (river, lake, park, airport, station) take several blocks and cut the streets between them.
A block has lots, a lot has at most one building, a building is a handful of upright boxes (`Part`), each with a style. Ground floors may hold units: shops and other places one can walk into.

## Drawing (`apps/web/src/city/engine/`, plain three.js, no React)
1. **Masses**: every part of every building is one instance of a unit box. The facade shader draws windows, shutters, balconies and rooms behind the glass, and lights them at night. This is the whole city, near and far.
2. **Ground**: roads, markings, pavements, grass and water, one mesh per region, one material.
3. **Near detail**: within about 130 m each block gets real balconies, doors, shop fronts, awnings, signs, tanks, fences, lamps and furniture inside the shops, made in a worker, so that walking never stutters.
4. **Trees**: instanced, with pictures of themselves in the distance.
5. **Life**: people, vehicles, animals, birds.
Sky, sun and rain come from the house clock, as at home.

## Contract for `life/` (people, vehicles, animals)
```ts
// life/crowd.ts
export const CAST: readonly { id: string; role: 'street' | 'jogger' | 'shop' | 'waiter' | 'doctor' | 'pilot' | 'security' | 'police' | 'worker' | 'office' }[];
export type Act = 'walk' | 'jog' | 'stand' | 'look' | 'sit' | 'talk' | 'phone' | 'wave' | 'serve' | 'ride' | 'drive';
export type Figure = { who: number; act: Act; x: number; y: number; z: number; yaw: number; /** Seconds into the act. */ t: number; /** Size, about 1. */ size: number };
export class Crowd {
  static load(base?: string): Promise<Crowd>;
  readonly group: THREE.Group;
  /** Draws the first `n` figures. Picks the level of detail by distance to the camera, skips what is behind it. */
  draw(list: readonly Figure[], n: number, camera: THREE.PerspectiveCamera): void;
  dispose(): void;
}
// life/vehicles.ts
export const VEHICLES: Record<VehicleKind, { length: number; width: number; height: number; wheelbase: number; seats: readonly [x: number, y: number, z: number][] }>;
export type VehicleKind = 'hatch' | 'sedan' | 'suv' | 'taxi' | 'cab' | 'auto' | 'van' | 'bus' | 'coach' | 'truck' | 'scooter' | 'bicycle' | 'ambulance' | 'police' | 'jet';
export type Vehicle = { kind: VehicleKind; colour: number; x: number; y: number; z: number; yaw: number; pitch: number; roll: number; /** Metres travelled, turns the wheels. */ run: number; steer: number; braking: boolean };
export class Vehicles {
  constructor();
  readonly group: THREE.Group;
  /** `night` from 0 to 1 switches the lamps on. */
  draw(list: readonly Vehicle[], n: number, camera: THREE.PerspectiveCamera, night: number): void;
  /** What a passenger sees around them: seats, dashboard, windows, a driver's seat. Origin and axes as the vehicle's. */
  cabin(kind: VehicleKind): THREE.Group;
  dispose(): void;
}
// life/animals.ts
export type AnimalKind = 'dog' | 'cow' | 'cat' | 'pigeon' | 'bird';
export type Animal = { kind: AnimalKind; coat: number; act: 'walk' | 'run' | 'stand' | 'lie' | 'eat' | 'fly'; x: number; y: number; z: number; yaw: number; t: number };
export class Animals { static load(base?: string): Promise<Animals>; readonly group: THREE.Group; draw(list: readonly Animal[], n: number, camera: THREE.PerspectiveCamera): void; dispose(): void }
```
Origin of a figure, a vehicle or an animal: on the ground, below its middle. +z is forward. `draw` allocates nothing.

Budgets on Medium, all together: 90 draw calls and 220,000 triangles with 90 people, 90 vehicles and 20 animals in sight.

## Views
`G`, the switch at the bottom left, or the key "View" on a touch screen. The choices are data (`apps/web/src/city/view.ts`).
| View | What it does |
|---|---|
| My eyes | First person, the way one starts |
| Behind me | Follows one and a half to nine metres behind (wheel), and never goes through a wall |
| From above | 3 to 1200 m up. Drag or mouse looks, the wheel or Higher and Lower change the height, W A S D moves over the city |
| From my seat, From outside | The same choice while riding |
| Phone | Camera and selfie, with a round button to take the picture |

`X` ends what two people do together from every one of them.

## Moving about
- **On foot**: circle against boxes, no physics engine.
- **Cab or taxi**: choose a place, pay by distance, ride along the streets in the back seat. The partner can get in while it waits. A ride can be skipped to its end.
- **Bus**: runs up and down the avenues by the clock. It waits at its stops while the lights are red. Pay when getting in.
- **Coach**: between the cities of Uttarakhand.
- **Plane**: between Kolkata, Dehradun, Bengaluru and Hyderabad. Ticket, security, gate, seat, take-off, clouds, landing.

## Server
`Player` gets `zone` ('' at home, else a city) and its own set of coordinates for outside, so no rule of the house ever sees a place that is not in the house.
Wishes: `go_out`, `go_in`, `roam` (moving), `order` (coffee, meal, treatment, cinema), `buy` with a shop, `buy_flat`, `ticket`, `check_in`, `board`, `ride`, `hop_off`, `photo_together`.
Migration `009_city.sql`: where someone is outside, flats, tickets. Same policies as every other table.

## Means: money, vehicles, work and homes
Data: `packages/shared/src/city/own.ts` (vehicles), `jobs.ts`, `tasks.ts`, `packages/shared/src/life/bank.ts`. Server: `means.ts` (everything with coins), `garage.ts` (driving), `work.ts` (shifts). Screens: `apps/web/src/city/Means.tsx`. Migration `010_means.sql`.
- What somebody does is noted once as a deed (`visit`, `order`, `drive`, `fix`, …). Tasks only listen to deeds, so a new task is a line of data.
- Whoever drives reckons their own vehicle and sends where it is. The server holds it to the model's top speed and tells the other.
- A lent vehicle goes back when the shift ends.
- Money put away can be taken out at any moment. A deposit taken out early gives back what was put in, without interest.

## Rules the server keeps
- A treat is paid when the other says yes, and only if both still stand in that shop with their hands free.
- A ride is paid once, by whoever called it, when it sets off, also when somebody skips it at that moment. A ticket is used at the same point. If it cannot be paid, everybody gets out where they got in.
- The two have one ride at a time between them, in all cities together. Nobody can take away the one the other waits for or sits in.
- Walking has a budget of metres that fills up with time, so many small steps are not faster than one big one.
- Going home ends what the two were doing together.
- `apps/server/test/outside-attack.test.ts` attacks each of these.

## When the picture does not come
No 3D, a part of the city that cannot be built, or a graphics chip that lets go: a line says so, with "Try again" and "Go home". A phone that took the picture away in the background gets it drawn anew.

## Budgets
Medium, 1080p, integrated graphics: 60 fps on the street, 45 or more from the air. At most 350 draw calls and 900,000 triangles. No picture longer than 50 ms while walking.
Low is for phones: half of all that.

## Who does what
The lead owns the plan, the engine, the server and the integration. The **writer** builds the parts with a contract above. The **checker** never writes features: it reads, runs, measures, photographs and reports, and writes tests.
