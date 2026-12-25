import { WINDOWS } from '../house/openings';
import { DOORS, OPEN_ROOMS, ROOMS, roomAt, type RoomId } from '../house/plan';
import { BANISTERS } from '../house/stairs';
import { WALLS } from '../house/walls';
import type { Item } from '../content/items';
import { OBJECTS, SOLID_OBJECTS, footprint, type Footprint } from './objects';

/** Where something bought stands: on the floor, or on a wall at eye height. Yaw is a quarter turn. */
export type FloorSpot = { x: number; y: number; z: number; yaw: number };
export const GRID = 0.25, HANG = 1.6;
/** Where a car waits, beside the way to the front door. */
export const DRIVE: FloorSpot = { x: 37, y: 0, z: 23.7, yaw: Math.PI / 2 };
const snap = (v: number) => Math.round(v / GRID) * GRID;
const quarter = (a: number) => Math.round(a / (Math.PI / 2)) * (Math.PI / 2);

export function spotPrint(item: Pick<Item, 'size' | 'stands'>, s: FloorSpot): Footprint {
  const turned = Math.abs(Math.sin(s.yaw)) > 0.5, [w, height, d] = item.size, hx = (turned ? d : w) / 2, hz = (turned ? w : d) / 2;
  return { x0: s.x - hx, x1: s.x + hx, z0: s.z - hz, z1: s.z + hz, height };
}
const over = (a: Footprint, b: { x0: number; x1: number; z0: number; z1: number }, by = 0) => a.x0 < b.x1 + by && a.x1 > b.x0 - by && a.z0 < b.z1 + by && a.z1 > b.z0 - by;

/** Why it cannot stand there, or null when it can. Both the player's preview and the server ask this. */
export function misplaced(item: Item, s: FloorSpot, others: readonly { item: Item; spot: FloorSpot }[]): string | null {
  const room = roomAt(s.x, s.z), f = spotPrint(item, s);
  if (!room || item.stands === 'top' || item.stands === 'drive') return 'nowhere';
  if (room === 'stairs_w' || room === 'stairs_e') return 'on_stairs';
  if (item.stands === 'wall') {
    const along = Math.abs(Math.sin(s.yaw)) > 0.5 ? 'x' : 'z', half = item.size[0] / 2, c = along === 'x' ? s.z : s.x, at = along === 'x' ? s.x : s.z;
    const wall = WALLS.find((w) => w.axis === along && w.kind !== 'railing' && Math.abs(Math.abs(w.at - at) - w.thickness / 2) < 0.06 && c - half >= w.from + 0.05 && c + half <= w.to - 0.05);
    if (!wall) return 'no_wall';
    if (DOORS.some((d) => d.axis === along && Math.abs(d.wall - at) < 0.3 && Math.abs(d.centre - c) < d.width / 2 + half + 0.1)) return 'door';
    if (WINDOWS.some((w) => w.axis === along && Math.abs(w.wall - at) < 0.3 && Math.abs(w.centre - c) < w.width / 2 + half + 0.25)) return 'window';
    if (OBJECTS.some((o) => ['picture', 'mirror', 'wardrobe', 'whiteboard', 'fridge', 'shelf', 'switch', 'mandir', 'rack', 'tv', 'film_screen', 'scoreboard', 'hoop', 'goal', 'poster', 'garland', 'barre', 'lockers', 'ladder', 'brooms', 'umbrellas', 'wall_shelf', 'plate_tree', 'boxes', 'clock'].includes(o.model.kind) && over(f, footprint(o), 0.06))) return 'taken';
    return others.some((o) => o.item.stands === 'wall' && over(f, spotPrint(o.item, o.spot), 0.06)) ? 'taken' : null;
  }
  if (!ROOMS[room].some((r) => f.x0 >= r[0] + 0.13 && f.x1 <= r[2] - 0.13 && f.z0 >= r[1] + 0.13 && f.z1 <= r[3] - 0.13)) return 'wall';
  if (item.shape === 'rug') return null; // walked on, and slipped under things
  if (SOLID_OBJECTS.some((o) => over(f, footprint(o), 0.02)) || BANISTERS.some((b) => over(f, b, 0.05)) || others.some((o) => o.item.stands === 'floor' && o.item.shape !== 'rug' && over(f, spotPrint(o.item, o.spot), 0.02))) return 'taken';
  if (OBJECTS.some((o) => o.anchors.some((a) => { const c = Math.cos(o.yaw), n = Math.sin(o.yaw), x = o.at[0] + a.at[0] * c + a.at[2] * n, z = o.at[2] - a.at[0] * n + a.at[2] * c; return a.pose === 'stand' && !a.inside && over(f, { x0: x, x1: x, z0: z, z1: z }, 0.3); }))) return 'in_the_way';
  if (DOORS.some((d) => { const w = d.width / 2 + 0.1, x = d.axis === 'x' ? d.wall : d.centre, z = d.axis === 'x' ? d.centre : d.wall; return over(f, d.axis === 'x' ? { x0: x - 1, x1: x + 1, z0: z - w, z1: z + w } : { x0: x - w, x1: x + w, z0: z - 1, z1: z + 1 }); })) return 'door';
  return null;
}

/** Where it would go if someone standing at `me` and looking along `look` let go of it now. */
export function aimSpot(item: Item, me: { x: number; z: number }, look: number): FloorSpot | null {
  const dx = Math.sin(look), dz = Math.cos(look), room = roomAt(me.x, me.z);
  if (!room || (item.stands === 'wall' && OPEN_ROOMS.has(room as RoomId))) return null;
  if (item.stands === 'floor') return { x: snap(me.x + dx * (0.7 + item.size[2] / 2)), y: 0, z: snap(me.z + dz * (0.7 + item.size[2] / 2)), yaw: quarter(look + Math.PI) };
  if (item.stands !== 'wall') return null;
  let best: { far: number; spot: FloorSpot } | null = null;
  for (const w of WALLS) {
    const [p, q, dp, dq] = w.axis === 'x' ? [me.x, me.z, dx, dz] : [me.z, me.x, dz, dx], far = (w.at - p) / dp;
    if (w.kind === 'railing' || !(far > 0) || far > 4.5 || (best && far > best.far)) continue;
    const c = q + dq * far;
    if (c < w.from || c > w.to) continue;
    const side = Math.sign(p - w.at), at = w.at + side * (w.thickness / 2 + 0.028), yaw = w.axis === 'x' ? (side > 0 ? Math.PI / 2 : -Math.PI / 2) : side > 0 ? 0 : Math.PI;
    best = { far, spot: w.axis === 'x' ? { x: at, y: HANG, z: snap(c), yaw } : { x: snap(c), y: HANG, z: at, yaw } };
  }
  return best?.spot ?? null;
}
