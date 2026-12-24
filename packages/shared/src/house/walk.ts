import { ROOMS, doorBetween, roomCentre, roomPath, type RoomId } from './plan';

export type Waypoint = { x: number; z: number; room: RoomId };

/** In a room made of two rectangles, go through the middle of their shared edge, not across the corner. */
function bend(a: Waypoint, b: Waypoint): Waypoint[] {
  const rects = ROOMS[a.room];
  const holds = (p: Waypoint) => rects.findIndex((r) => p.x >= r[0] && p.x <= r[2] && p.z >= r[1] && p.z <= r[3]);
  const [r, s] = [rects[holds(a)], rects[holds(b)]];
  if (a.room !== b.room || !r || !s || r === s) return [];
  return [{
    x: (Math.max(r[0], s[0]) + Math.min(r[2], s[2])) / 2,
    z: (Math.max(r[1], s[1]) + Math.min(r[3], s[3])) / 2,
    room: a.room,
  }];
}

/** Points to walk from one room to another: before and after each door, then the room's centre. */
export function walkRoute(from: RoomId, to: RoomId): Waypoint[] {
  const path = roomPath(from, to);
  if (!path) return [];
  const out: Waypoint[] = [];
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i]!, b = path[i + 1]!;
    const d = doorBetween(a, b)!;
    const [cx, cz] = roomCentre(a);
    // The door's side for room a: compare using the declared order, falling back to the centre.
    const side = Math.sign((d.axis === 'x' ? cx : cz) - d.wall) || 1;
    const off = 0.6;
    const p = (s: number): { x: number; z: number } =>
      d.axis === 'x' ? { x: d.wall + s * off, z: d.centre } : { x: d.centre, z: d.wall + s * off };
    out.push({ ...p(side), room: a }, { ...p(-side), room: b });
  }
  const [x, z] = roomCentre(to);
  out.push({ x, z, room: to });
  return out.flatMap((p, i) => (i ? [...bend(out[i - 1]!, p), p] : [p]));
}
