import {
  FLIGHTS, HOUSE_SIZE, LOWER, OPEN_ROOMS, ROOMS, SKYLIGHTS, WALLS, WINDOWS, DOOR_HEIGHT, ceilingHeight, roomAt,
  type Axis, type RectT, type RoomId, type WallSegment, type WindowDef,
} from '@s2t/shared';
import * as THREE from 'three';
import { GARDEN } from '../player/boxes';

/** Balconies and garden share the outside finish. */
type Side = RoomId | 'OUT';
export const OUTER_HEIGHT = 3.35;
const E = 1e-6;
const side = (r: RoomId | 'OUT' | null): Side => (!r || r === 'OUT' || OPEN_ROOMS.has(r) ? 'OUT' : r);

export class Mesh {
  private p: number[] = [];
  private n: number[] = [];
  private uv: number[] = [];
  private i: number[] = [];
  /** Corners a, b, c, d run counter-clockwise as seen from the side the normal points to. */
  quad(a: number[], b: number[], c: number[], d: number[], n: number[], uv: number[][]): void {
    const k = this.p.length / 3;
    this.p.push(...a, ...b, ...c, ...d);
    for (let j = 0; j < 4; j++) { this.n.push(...n); this.uv.push(...uv[j]!); }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const q = (a: number[], b: number[], c: number[], d: number[], n: number[], u: 0 | 1 | 2, v: 0 | 1 | 2) =>
      this.quad(a, b, c, d, n, [a, b, c, d].map((p) => [p[u]!, p[v]!]));
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], 0, 1);
    q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], 0, 1);
    q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], 2, 1);
    q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], 2, 1);
    q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], 0, 2);
    q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], 0, 2);
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i);
    return g;
  }
}

/** Point from wall coordinates: along the wall, up, and across it. */
const at = (axis: Axis, along: number, y: number, across: number): number[] =>
  axis === 'x' ? [across, y, along] : [along, y, across];

const roomSide = (axis: Axis, along: number, across: number): Side =>
  side(axis === 'x' ? roomAt(across, along) : roomAt(along, across));

/** Half thickness of the wall crossing at `along`, on the side of `across`. Zero if there is none. */
function crossing(w: WallSegment, along: number, across: number): number {
  const c = WALLS.find((o) => o.axis !== w.axis && Math.abs(o.at - along) < E && o.from < across && o.to > across && o.kind !== 'railing');
  return c ? c.thickness / 2 : 0;
}

type Hole = { a: number; b: number; y0: number; y1: number };
const holesOf = (w: WallSegment): Hole[] => [
  ...w.doors.map((d) => ({ a: d.centre - d.width / 2, b: d.centre + d.width / 2, y0: 0, y1: DOOR_HEIGHT })),
  ...windowsOf(w).map((v) => ({ a: v.centre - v.width / 2, b: v.centre + v.width / 2, y0: v.sill, y1: v.head })),
].sort((p, q) => p.a - q.a);
export const windowsOf = (w: WallSegment): WindowDef[] =>
  WINDOWS.filter((v) => v.axis === w.axis && v.wall === w.at && v.centre > w.from && v.centre < w.to);

/** One face of a wall, from `u0` to `u1`, with its holes, the inside of the holes, and a skirting board. */
function face(m: Mesh, base: Mesh | null, w: WallSegment, s: 1 | -1, u0: number, u1: number, top: number): void {
  const ax = w.axis, pos = w.at + (s * w.thickness) / 2;
  const n = at(ax, 0, 0, s);
  const rect = (a: number, b: number, y0: number, y1: number) => {
    if (b - a < E || y1 - y0 < E) return;
    // Which way round is counter-clockwise depends on the axis and the side.
    const flip = (ax === 'z') === (s === 1);
    const [l, r] = flip ? [a, b] : [b, a];
    m.quad(at(ax, l, y0, pos), at(ax, r, y0, pos), at(ax, r, y1, pos), at(ax, l, y1, pos), n, [[l, y0], [r, y0], [r, y1], [l, y1]]);
  };
  let u = u0;
  for (const h of holesOf(w)) {
    rect(u, h.a, 0, top); rect(h.a, h.b, 0, h.y0); rect(h.a, h.b, h.y1, top);
    u = h.b;
    // Inside of the opening, as far as the middle of the wall.
    const [c0, c1] = s === 1 ? [w.at, pos] : [pos, w.at];
    const P = (along: number, y: number, c: number) => at(ax, along, y, c);
    const both = (a: number[], b: number[], c: number[], d: number[], nn: number[], uv: number[][]) => {
      const nx = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a))
        .cross(new THREE.Vector3().subVectors(new THREE.Vector3(...d), new THREE.Vector3(...a)));
      if (nx.dot(new THREE.Vector3(...nn)) > 0) m.quad(a, b, c, d, nn, uv);
      else m.quad(d, c, b, a, nn, [uv[3]!, uv[2]!, uv[1]!, uv[0]!]);
    };
    for (const [along, dir] of [[h.a, 1], [h.b, -1]] as const)
      both(P(along, h.y0, c0), P(along, h.y0, c1), P(along, h.y1, c1), P(along, h.y1, c0), at(ax, dir, 0, 0), [[c0, h.y0], [c1, h.y0], [c1, h.y1], [c0, h.y1]]);
    for (const [y, dir] of [[h.y1, -1], ...(h.y0 > 0 ? [[h.y0, 1]] : [])] as [number, number][])
      both(P(h.a, y, c0), P(h.b, y, c0), P(h.b, y, c1), P(h.a, y, c1), [0, dir, 0], [[h.a, c0], [h.b, c0], [h.b, c1], [h.a, c1]]);
  }
  rect(u, u1, 0, top);

  if (base) {
    const T = 0.014, H = 0.09;
    const [c0, c1] = s === 1 ? [pos, pos + T] : [pos - T, pos];
    let v = u0;
    const strip = (a: number, b: number) => {
      if (b - a < 0.02) return;
      const p = at(ax, a, 0, c0), q = at(ax, b, H, c1);
      base.box(p[0]!, 0, p[2]!, q[0]!, H, q[2]!);
    };
    for (const d of w.doors) { strip(v, d.centre - d.width / 2 - 0.07); v = d.centre + d.width / 2 + 0.07; }
    strip(v, u1);
  }
}

export type HouseGeometry = {
  rooms: Record<string, { walls: THREE.BufferGeometry; base: THREE.BufferGeometry; floor: THREE.BufferGeometry; ceiling: THREE.BufferGeometry }>;
  outside: THREE.BufferGeometry;
  roof: THREE.BufferGeometry;
  decks: Record<string, THREE.BufferGeometry>;
};

const roomHeight = (r: Side): number => (r === 'OUT' ? OUTER_HEIGHT : ceilingHeight(r));

/** Rectangle minus holes, as horizontal quads. */
export function slab(m: Mesh, r: RectT, y: number, up: boolean, holes: readonly RectT[]): void {
  const inside = holes.filter((h) => h[0] < r[2] && h[2] > r[0] && h[1] < r[3] && h[3] > r[1]);
  const xs = [...new Set([r[0], r[2], ...inside.flatMap((h) => [h[0], h[2]])])].sort((a, b) => a - b);
  const zs = [...new Set([r[1], r[3], ...inside.flatMap((h) => [h[1], h[3]])])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
    const [x0, x1, z0, z1] = [xs[i]!, xs[i + 1]!, zs[j]!, zs[j + 1]!];
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    if (inside.some((h) => cx > h[0] && cx < h[2] && cz > h[1] && cz < h[3])) continue;
    const c = [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]];
    const uv = c.map((p) => [p[0]!, p[2]!]);
    if (up) m.quad(c[0]!, c[1]!, c[2]!, c[3]!, [0, 1, 0], uv);
    else m.quad(c[3]!, c[2]!, c[1]!, c[0]!, [0, -1, 0], [...uv].reverse());
  }
}

/** The lower level lies under the ground and has no outside. */
const below = (w: WallSegment) => [w.neg, w.pos].some((r) => r !== 'OUT' && LOWER.has(r));
export const HOLES = FLIGHTS.map((f) => f.house), WELLS = FLIGHTS.map((f) => f.gym);

export function buildHouse(): HouseGeometry {
  const walls = new Map<Side, Mesh>(), base = new Map<Side, Mesh>();
  const get = (map: Map<Side, Mesh>, k: Side) => { let m = map.get(k); if (!m) map.set(k, (m = new Mesh())); return m; };

  for (const w of WALLS) {
    if (w.kind === 'railing') continue;
    for (const s of [-1, 1] as const) {
      const me = side(s === 1 ? w.pos : w.neg);
      if (me === 'OUT' && below(w)) continue;
      const top = roomHeight(me);
      const ends = ([[w.from, -1], [w.to, 1]] as const).map(([u, d]) => {
        const front = roomSide(w.axis, u + d * 0.01, w.at + s * 0.01);
        const back = roomSide(w.axis, u + d * 0.01, w.at - s * 0.01);
        if (front !== me) return u - d * crossing(w, u, w.at + s * 0.01); // stops at the wall in front
        if (back === me) return u + d * crossing(w, u, w.at - s * 0.01); // outside corner: carry on to meet the other face
        return u;
      });
      const m = get(walls, me);
      face(m, me === 'OUT' ? null : get(base, me), w, s, ends[0]!, ends[1]!, top);
      // Where a thick wall runs on as a thin one, close the step.
      for (const [u, d] of [[w.from, -1], [w.to, 1]] as const) {
        if (roomSide(w.axis, u + d * 0.01, w.at + s * 0.01) !== me) continue;
        const next = WALLS.find((o) => o !== w && o.axis === w.axis && o.at === w.at && o.kind !== 'railing' && Math.abs((d === 1 ? o.from : o.to) - u) < E);
        if (!next || next.thickness >= w.thickness - E) continue;
        const c0 = w.at + (s * next.thickness) / 2, c1 = w.at + (s * w.thickness) / 2;
        const q = [at(w.axis, u, 0, c0), at(w.axis, u, 0, c1), at(w.axis, u, top, c1), at(w.axis, u, top, c0)];
        const n = at(w.axis, d, 0, 0);
        const uv = [[c0, 0], [c1, 0], [c1, top], [c0, top]];
        const facing = new THREE.Vector3(...q[1]!).sub(new THREE.Vector3(...q[0]!)).cross(new THREE.Vector3(0, 1, 0)).dot(new THREE.Vector3(...n)) > 0;
        if (facing) m.quad(q[0]!, q[1]!, q[2]!, q[3]!, n, uv);
        else m.quad(q[3]!, q[2]!, q[1]!, q[0]!, n, [...uv].reverse());
      }
    }
  }

  const rooms: HouseGeometry['rooms'] = {}, decks: HouseGeometry['decks'] = {};
  const roof = new Mesh();
  for (const id of Object.keys(ROOMS) as RoomId[]) {
    const floor = new Mesh();
    for (const r of ROOMS[id]) slab(floor, r, 0, true, HOLES);
    if (OPEN_ROOMS.has(id)) { decks[id] = floor.build(); continue; }
    const h = ceilingHeight(id), ceiling = new Mesh(), lights = SKYLIGHTS[id] ?? [];
    const top = Math.max(h + 0.3, OUTER_HEIGHT);
    for (const r of ROOMS[id]) {
      slab(ceiling, r, h, false, LOWER.has(id) ? WELLS : lights);
      if (LOWER.has(id)) continue;
      slab(roof, r, top, true, lights);
      if (top > OUTER_HEIGHT) { // the taller rooms stand up above the roof
        const v = [[r[0], r[3]], [r[2], r[3]], [r[2], r[1]], [r[0], r[1]]] as const;
        v.forEach(([x0, z0], i) => {
          const [x1, z1] = v[(i + 1) % 4]!;
          const n = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][i]!;
          roof.quad([x0, OUTER_HEIGHT - 0.4, z0], [x1, OUTER_HEIGHT - 0.4, z1], [x1, top, z1], [x0, top, z0], n, [[0, 0], [1, 0], [1, 1], [0, 1]]);
        });
      }
    }
    for (const l of lights) { // shaft from the ceiling up to the roof
      const v = [[l[0], l[1]], [l[2], l[1]], [l[2], l[3]], [l[0], l[3]]] as const;
      v.forEach(([x0, z0], i) => {
        const [x1, z1] = v[(i + 1) % 4]!;
        const n = [[0, 0, 1], [-1, 0, 0], [0, 0, -1], [1, 0, 0]][i]!;
        const len = Math.hypot(x1 - x0, z1 - z0);
        ceiling.quad([x0, h, z0], [x1, h, z1], [x1, top + 0.08, z1], [x0, top + 0.08, z0], n, [[0, 0], [len, 0], [len, 0.4], [0, 0.4]]);
      });
    }
    rooms[id] = { walls: get(walls, id).build(), base: get(base, id).build(), floor: floor.build(), ceiling: ceiling.build() };
  }
  // Coping along the top of the outer walls.
  for (const w of WALLS) if (w.kind === 'outer' && !below(w)) {
    const t = w.thickness / 2 + 0.03;
    const p = at(w.axis, w.from - t, 0, w.at - t), q = at(w.axis, w.to + t, 0, w.at + t);
    roof.box(p[0]!, OUTER_HEIGHT - 0.02, p[2]!, q[0]!, OUTER_HEIGHT + 0.07, q[2]!);
  }
  return { rooms, outside: get(walls, 'OUT').build(), roof: roof.build(), decks };
}

export const GARDEN_RECT: RectT = [-GARDEN, -GARDEN, HOUSE_SIZE.x + GARDEN, HOUSE_SIZE.z + GARDEN];
