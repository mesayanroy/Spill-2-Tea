import { OBJECTS, type CookView, type GameView, type PairView, type Placed, type Pose, type RoomId, type ThingView } from '@s2t/shared';
import type { Trip } from '@s2t/shared/city';
import type { Body } from './avatar/Body';
import type { CarView } from './city/own';

/** Live values read and written every frame. Kept out of React on purpose. */
export const live = {
  me: { x: 41.6, y: 0, z: 20.3, yaw: Math.PI, look: Math.PI, pitch: 0, speed: 0 } as Pose,
  /** Looking around while lying down, relative to where the pillow faces. */
  view: { yaw: 0 },
  partner: null as Pose | null,
  /** The moment the partner's pose above was worked out for. */
  partnerAt: 0,
  room: 'entry' as RoomId | null,
  visible: new Set<RoomId>(['entry']),
  /** Door id to how far it stands open, 0 to 1, signed by swing direction. */
  doors: new Map<string, number>(),
  /** Voice level of each side, 0 to 1. */
  talk: { me: 0, partner: 0 },
  /**
   * Out in the city: which one, or '' at home. Then `me` and `partner` above are places in that city, and `partner` is null while the other is somewhere else.
   * `spot` is a seat outside, `having` what is being had there, `ride` a seat in something that drives or flies.
   */
  zone: '', partnerZone: '', spot: { me: '', partner: '' }, having: { me: '', partner: '' }, ride: { me: '', partner: '' }, trip: null as Trip | null, cleared: false,
  /** The vehicles of the two, wherever they stand. */ checked: new Map<string, number>(), cars: new Map<string, CarView>(),
  /** Set when the server puts me somewhere, and the number of the last time I followed. */
  correct: null as Placed | null, placed: 0,
  /** "object/anchor" for each, and what they are doing or carrying. */
  seat: { me: '', partner: '' }, busy: { me: '', partner: '' }, carry: { me: '', partner: '' },
  /** When each began what they are busy with, on the server's clock. */
  since: { me: 0, partner: 0 },
  /** The moment the two are sharing, or null. */
  pair: null as PairView | null,
  cook: null as CookView | null,
  /** The game being played in the games room. */
  game: null as GameView | null,
  /** The part of the world whose time the house keeps, and whether it rains there. */
  tz: 'UTC', rain: false,
  /** Set for pictures and tests: an hour of the day, and rain from 0 to 1, whatever the server says. */
  forced: { hour: null as number | null, rain: null as number | null },
  /** Worked out each frame by the sky: the hour, how hard it rains, how wet the ground is and how much the lamps are needed, all but the first from 0 to 1. */
  sky: { hour: 17.6, rain: 0, wet: 0, dusk: 0.5, ready: false },
  /** Which lamps and machines are on. */
  on: new Map(OBJECTS.flatMap((o) => (o.power ? [[o.id, o.power.start] as [string, boolean]] : []))),
  /** The station of each set, and when it last changed, on the server's clock. */
  tuned: new Map<string, string>(), tunedAt: new Map<string, number>(),
  things: new Map<string, ThingView>(), thingsVersion: '', partnerId: '',
  /** Where the pet is and what it is doing. */
  pet: { x: 0, z: 0, yaw: 0, speed: 0, act: 'idle', ball: 0, bx: 0, bz: 0 },
  /** Add this to Date.now() for the server's clock. */
  clock: 0,
  /** Waypoints for the test autopilot. */
  route: [] as { x: number; z: number }[],
  /** Bodies now in the house, for blankets and mirrors. */
  bodies: [] as Body[], body: { me: null as Body | null, partner: null as Body | null },
  frames: 0,
};

/** Counts for the whole previous frame, shadows and effects included. For the performance script. */
export const renderInfo = { current: { calls: 0, triangles: 0, geometries: 0, textures: 0 } };

export const serverNow = (): number => Date.now() + live.clock;
