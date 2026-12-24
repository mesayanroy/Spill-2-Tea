import raw from './plan.json' with { type: 'json' };

export type RoomId = keyof typeof raw.rooms;
export type RectT = readonly [x0: number, z0: number, x1: number, z1: number];
export type Axis = 'x' | 'z';
export type DoorKind =
  | 'front_door' | 'exit_door' | 'glass_exit_door' | 'garden_gate' | 'opening' | 'door'
  | 'glass_door' | 'sliding_glass' | 'carved_door' | 'double_door';

export type Door = {
  id: string;
  a: RoomId | 'OUT';
  b: RoomId | 'OUT';
  /** 'x': the wall lies at constant x and the opening runs along z. 'z' is the reverse. */
  axis: Axis;
  wall: number;
  centre: number;
  width: number;
  kind: DoorKind;
};

export const HOUSE_SIZE = { x: raw.size[0]!, z: raw.size[1]! } as const;
export const ROOM_IDS = Object.keys(raw.rooms) as RoomId[];
export const ROOMS = raw.rooms as unknown as Record<RoomId, readonly RectT[]>;

export const DOORS: readonly Door[] = (raw.doors as unknown as [string, string, Axis, number, number, number, DoorKind][]).map(
  ([a, b, axis, wall, centre, width, kind]) => ({
    id: `${a}__${b}`, a: a as RoomId | 'OUT', b: b as RoomId | 'OUT', axis, wall, centre, width, kind,
  }),
);

/** The lower level. On the flat map it lies beyond the garden; see stairs.ts. */
export const LOWER: ReadonlySet<RoomId> = new Set<RoomId>(['gym']);
const SOUTH = Math.max(...Object.values(ROOMS).flat().map((r) => r[3]));
/** Everything there is on the map, upstairs and down. */
export const MAP_SIZE = { x: HOUSE_SIZE.x, z: SOUTH } as const;
export const DOOR_HEIGHT = 2.1;
export const WALL_IN = 0.12;
export const WALL_OUT = 0.25;
export const RAILING_HEIGHT = 1.05;

/** Rooms open to the sky, bounded by railings on the garden side. */
export const OPEN_ROOMS: ReadonlySet<RoomId> = new Set<RoomId>(['balcony_w', 'balcony_e']);

export const ceilingHeight = (room: RoomId): number =>
  room === 'living_room' ? 3.8 : room === 'ball_room' ? 4.2 : 3.0;

export const rectArea = (r: RectT): number => (r[2] - r[0]) * (r[3] - r[1]);

export function roomAt(x: number, z: number): RoomId | null {
  for (const id of ROOM_IDS)
    for (const r of ROOMS[id]) if (x >= r[0] && x < r[2] && z >= r[1] && z < r[3]) return id;
  return null;
}

/** Centre of the largest rectangle of a room: a safe place to stand or aim a camera. */
export function roomCentre(room: RoomId): [number, number] {
  const r = [...ROOMS[room]].sort((p, q) => rectArea(q) - rectArea(p))[0]!;
  return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
}

export function neighbours(room: RoomId | 'OUT'): (RoomId | 'OUT')[] {
  return DOORS.flatMap((d) => (d.a === room ? [d.b] : d.b === room ? [d.a] : []));
}

/** Shortest list of rooms from one room to another, through doors. Indoors only. */
export function roomPath(from: RoomId, to: RoomId): RoomId[] | null {
  const prev = new Map<RoomId, RoomId | null>([[from, null]]);
  const queue: RoomId[] = [from];
  while (queue.length) {
    const cur = queue.shift()!;
    if (cur === to) {
      const path: RoomId[] = [];
      for (let r: RoomId | null = cur; r; r = prev.get(r) ?? null) path.unshift(r);
      return path;
    }
    for (const n of neighbours(cur)) if (n !== 'OUT' && !prev.has(n)) { prev.set(n, cur); queue.push(n); }
  }
  return null;
}

export const doorBetween = (a: RoomId | 'OUT', b: RoomId | 'OUT'): Door | undefined =>
  DOORS.find((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a));
