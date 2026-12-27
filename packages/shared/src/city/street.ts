import { FACE, GATE, HOME_PLOT, SHOP_H, YAW, depth, frontWidth, onLot, type Block, type Building, type Front, type Plan, type Rect, type Unit } from './plan';
import { dice, rolls } from './rand';

/** What stands on pavements and in gardens. The drawing, the walkers and whoever bumps into it all read it here. */
export type ThingKind = 'lamp' | 'tree' | 'bench' | 'bin' | 'shelter' | 'signal' | 'cart' | 'bush' | 'pond';
export type Thing = { kind: ThingKind; x: number; z: number; yaw: number; size: number; /** Which tree, or which colour. */ tone: number };
/** 0 rain tree, 1 neem, 2 coconut palm, 3 gulmohar, 4 deodar. */
export type Tree = 0 | 1 | 2 | 3 | 4;
/** Street lamps stand at every multiple of this along a street, on both kerbs. */
export const LAMP_EVERY = 26;
/** From where to where our garage opens to the street. `GARAGE` in places.ts has the rest of it. */
export const GARAGE_DOOR = [49.3, 56.9] as const;
/** From the kerb to the middle of what stands along it. */
export const KERB_ROW = 0.75;
export const DOOR = { half: 0.75, high: 2.35 } as const;

/** One side of a block: its pavement from corner to corner. `at(a, d)` is `a` metres along and `d` in from the kerb. */
export type Side = { front: Front; from: number; to: number; walk: number; avenue: boolean; open: boolean; at: (a: number, d: number) => { x: number; z: number } };
export function sidesOf(p: Plan, b: Block): Side[] {
  return ([0, 1, 2, 3] as const).map((f): Side => {
    const line = b.sides[f], axis = f % 2 ? 0 : 1, k = f === 0 ? b.j + 1 : f === 1 ? b.i + 1 : f === 2 ? b.j : b.i, edge = f === 0 ? b.z1 + line.walk : f === 1 ? b.x1 + line.walk : f === 2 ? b.z0 - line.walk : b.x0 - line.walk, s = f < 2 ? 1 : -1;
    return { front: f, from: axis ? b.x0 : b.z0, to: axis ? b.x1 : b.z1, walk: line.walk, avenue: line.avenue, open: !!p.segment(axis, k, axis ? b.i : b.j), at: (a, d) => (axis ? { x: a, z: edge - s * d } : { x: edge - s * d, z: a }) };
  });
}
const species = (p: Plan, roll: number, street: boolean): Tree => {
  const { palms, hills } = p.city;
  if (roll < palms * 0.5) return 2;
  if (roll > 1 - hills * 0.42) return 4;
  return street ? (roll < 0.62 ? 1 : roll < 0.93 ? 0 : 3) : roll < 0.48 ? 0 : roll < 0.92 ? 1 : 3;
};
const cache = new WeakMap<Block, Thing[]>();
export function thingsOf(p: Plan, b: Block): Thing[] {
  const hit = cache.get(b);
  if (hit) return hit;
  const out: Thing[] = [], { seed } = p.city, roll = rolls(seed, b.i, b.j, 40), busy = b.use === 'market' || b.use === 'offices' || b.use === 'towers', bare = b.use === 'works' || b.use === 'fields', put = (kind: ThingKind, at: { x: number; z: number }, yaw = 0, size = 1, tone = 0) => { out.push({ kind, ...at, yaw, size, tone }); };
  /** The way out of our garage stays free. */
  const drive = (s: Side, a: number) => p.isHome(b) && s.front === 0 && a > GARAGE_DOOR[0] - 1.5 && a < GARAGE_DOOR[1] + 1.5;
  if (b.use !== 'river' && b.use !== 'lake') for (const s of sidesOf(p, b)) {
    if (!s.open) continue;
    const yaw = YAW[s.front];
    for (let a = Math.ceil((s.from + 6) / LAMP_EVERY) * LAMP_EVERY; a <= s.to - 6; a += LAMP_EVERY) if (!drive(s, a)) put('lamp', s.at(a, KERB_ROW), yaw, s.avenue ? 1.25 : 1);
    if (b.use === 'airport') continue;
    for (let n = Math.ceil((s.from + 5) / 6.5); n * 6.5 <= s.to - 5; n++) {
      const a = n * 6.5, on = n % 4;
      if (on === 0) continue; // a lamp stands here
      const r = roll(), clear = drive(s, a);
      if (clear) { if (on === 2 ? r < 0.95 : r < 0.5) { roll(); roll(); roll(); roll(); } } else if (on === 2 ? r < (bare ? 0.5 : busy ? 0.72 : 0.95) : r < (bare ? 0.08 : busy ? 0.16 : 0.5)) put('tree', s.at(a + (roll() - 0.5) * 1.4, KERB_ROW + 0.15), roll() * 6.28, (s.avenue ? 1 : 0.8) * (0.75 + 0.4 * roll()), species(p, roll(), true));
      else if (on === 1 && r > 0.86) put('bench', s.at(a, KERB_ROW + 0.1), yaw + Math.PI, 1);
      else if (on === 3 && r > 0.8) put('bin', s.at(a, KERB_ROW), yaw, 1, Math.floor(roll() * 3));
      else if (on === 1 && r > 0.72 && busy && s.walk > 4) put('cart', s.at(a, KERB_ROW + 0.35), yaw + Math.PI, 1, Math.floor(roll() * 4));
    }
    // People drive on the left. So this is the end of the pavement where they halt before the crossing, and where a bus lets people in.
    const end = s.front === 0 || s.front === 3 ? s.to : s.from, into = end === s.from ? 1 : -1;
    if (s.avenue && s.to - s.from > 40) put('shelter', s.at(end + into * 5.5, 0.95), yaw, 1);
    put('signal', s.at(end + into * 0.6, KERB_ROW), yaw, 1);
  }
  if (b.use === 'square') for (let x = b.x0 + 5; x < b.x1 - 4; x += 9) for (const z of [b.z0 + 4, b.z1 - 4]) put('tree', { x, z }, x, 0.8, species(p, roll(), true));
  const inside = b.use === 'green' || b.use === 'park', wide = b.x1 - b.x0, deep = b.z1 - b.z0;
  if (inside) {
    const step = b.use === 'park' ? 11.5 : 10, mid = { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 }, pond = b.use === 'green' && dice(seed, b.i, b.j, 41) < 0.4;
    if (pond) put('pond', { x: mid.x + wide * 0.22, z: mid.z + deep * 0.2 }, 0, Math.min(wide, deep) * 0.17);
    for (let x = b.x0 + 6; x < b.x1 - 5; x += step) for (let z = b.z0 + 6; z < b.z1 - 5; z += step) {
      const q = { x: x + (roll() - 0.5) * step * 0.7, z: z + (roll() - 0.5) * step * 0.7 }, r = roll(), onPath = Math.abs(q.x - mid.x) < 3.4 || Math.abs(q.z - mid.z) < 3.4, wet = pond && Math.hypot(q.x - mid.x - wide * 0.22, q.z - mid.z - deep * 0.2) < Math.min(wide, deep) * 0.17 + 3;
      if (onPath || wet || p.marks.some((l) => Math.hypot(l.x - q.x, l.z - q.z) < l.r + 6)) continue;
      if (r < 0.62) put('tree', q, roll() * 6.28, 0.85 + 0.55 * roll(), species(p, roll(), false)); else if (r < 0.84) put('bush', q, roll() * 6.28, 0.7 + roll() * 0.8, Math.floor(roll() * 5));
    }
    for (let k = 0; k < 4; k++) { put('bench', { x: mid.x + (k % 2 ? 2.6 : -2.6), z: mid.z + (k < 2 ? -1 : 1) * (6 + deep * 0.12) }, k % 2 ? -Math.PI / 2 : Math.PI / 2); put('lamp', { x: mid.x + (k % 2 ? 2.4 : -2.4), z: mid.z + (k < 2 ? -1 : 1) * 3.4 }, k % 2 ? Math.PI / 2 : -Math.PI / 2, 0.7); }
  }
  for (const o of b.buildings) {
    if (o.kind === 'home') continue;
    const w = frontWidth(o.lot, o.front), d = depth(o.lot, o.front), q = rolls(o.seed, 3), spot = (u: number, v: number) => { const r = onLot(o.lot, o.front, u, v, u, v); return { x: r.x0, z: r.z0 }; };
    if (o.kind === 'house') { // front garden and a tree or two behind
      const g = gateOf(o).u; for (const u of [1.4, w - 1.6]) if (Math.abs(u - g) > 3) put(q() < 0.45 ? 'tree' : 'bush', spot(u, 1.7), q() * 6, 0.45 + 0.3 * q(), species(p, q(), true));
      for (let u = 2.4; u < w - 1.5; u += 1.9) if (Math.abs(u - g) > 2.4 && q() < 0.7) put('bush', spot(u, 0.8 + q() * 0.3), q() * 6, 0.45 + 0.3 * q(), Math.floor(q() * 5));
      if (d > 26) put('tree', spot(w * (0.2 + 0.6 * q()), d - 2), q() * 6, 0.7 + 0.35 * q(), species(p, q(), false));
    } else if (o.kind === 'flats' && o.walled) for (const u of [1.6, w * 0.5 + 5, w - 1.6]) { if (Math.abs(u - gateOf(o).u) > 3) put(q() < 0.5 ? 'tree' : 'bush', spot(u, 2), q() * 6, 0.55 + 0.35 * q(), species(p, q(), true)); }
    else if (o.kind === 'campus') for (let u = 4; u < w - 3; u += 9) { if (Math.abs(u - w / 2) > 7) put('tree', spot(u, 4), q() * 6, 0.8 + 0.4 * q(), species(p, q(), false)); if (d > 60 && o.place !== 'mall') put('tree', spot(u, d - 4), q() * 6, 0.8 + 0.4 * q(), species(p, q(), false)); }
  }
  cache.set(b, out);
  return out;
}

/** The way through a garden wall: metres along the front, and half its width. */
export const gateOf = (o: Building): { u: number; half: number } => { const w = frontWidth(o.lot, o.front); return o.kind === 'campus' ? { u: w / 2, half: 4 } : o.kind === 'house' ? { u: w * (o.seed % 2 ? 0.3 : 0.7), half: 1.5 } : { u: w * 0.5, half: 2.3 }; };
export const FENCE = { high: 1.45, thick: 0.16 } as const;
/** Garden walls as thin rectangles on the map. */
export function fencesOf(o: Building): Rect[] {
  if (!o.walled) return [];
  const w = frontWidth(o.lot, o.front), d = depth(o.lot, o.front), t = FENCE.thick, g = gateOf(o), r = (u0: number, v0: number, u1: number, v1: number) => onLot(o.lot, o.front, u0, v0, u1, v1);
  return [r(0, 0.02, g.u - g.half, 0.02 + t), r(g.u + g.half, 0.02, w, 0.02 + t), r(0, t, t, d), r(w - t, t, w, d), r(0, d - t, w, d)];
}

export type Solid = Rect & { y0: number; y1: number };
/** The walls of a shop: both sides, and the front with its doorway. The back belongs to the building. */
export function shopWalls(u: Unit): Solid[] {
  const W = frontWidth(u.room, u.front), D = depth(u.room, u.front), r = (a: number, b: number, c: number, d: number, y0 = 0, y1: number = SHOP_H): Solid => ({ ...onLot(u.room, u.front, a, b, c, d), y0, y1 }), m = W / 2, t = 0.15;
  return [r(-t, -0.3, 0, D), r(W, -0.3, W + t, D), r(0, -0.3, m - DOOR.half, 0), r(m + DOOR.half, -0.3, W, 0), r(m - DOOR.half, -0.3, m + DOOR.half, 0, DOOR.high)];
}
const around = (x: number, z: number, r: number): Rect => ({ x0: x - r, z0: z - r, x1: x + r, z1: z + r });
const solids = new WeakMap<Block, Solid[]>();
/** Everything on a block one cannot walk through, furniture not included. */
export function solidsOf(p: Plan, b: Block): Solid[] {
  const hit = solids.get(b);
  if (hit) return hit;
  const out: Solid[] = [];
  for (const o of b.buildings) {
    for (const q of o.parts) if (!q.filler && (q.shape === 'box' || q.shape === 'drum') && q.y0 < 2.2) out.push({ x0: q.x0, z0: q.z0, x1: q.x1, z1: q.z1, y0: q.y0, y1: q.y1 });
    for (const f of fencesOf(o)) out.push({ ...f, y0: 0, y1: FENCE.high });
    for (const u of o.units) out.push(...shopWalls(u));
    if (o.kind === 'home') { const h = HOME_PLOT, t = 0.15, y1 = 2.3; out.push({ x0: h.x0, z0: h.z0, x1: h.x1, z1: h.z0 + t, y0: 0, y1 }, { x0: h.x0, z0: h.z0, x1: h.x0 + t, z1: h.z1, y0: 0, y1 }, { x0: h.x1 - t, z0: h.z0, x1: h.x1, z1: h.z1, y0: 0, y1 }, { x0: h.x0, z0: h.z1 - t, x1: GATE.x - GATE.half, z1: h.z1, y0: 0, y1 }, { x0: GATE.x + GATE.half, z0: h.z1 - t, x1: h.x1, z1: h.z1, y0: 0, y1 }); }
  }
  for (const t of thingsOf(p, b)) {
    if (t.kind === 'tree') out.push({ ...around(t.x, t.z, 0.16 + 0.12 * t.size), y0: 0, y1: 4 });
    else if (t.kind === 'lamp' || t.kind === 'signal') out.push({ ...around(t.x, t.z, 0.09), y0: 0, y1: 5 });
    else if (t.kind === 'bin') out.push({ ...around(t.x, t.z, 0.26), y0: 0, y1: 1 });
    else if (t.kind === 'cart' || t.kind === 'bench') { const along = Math.abs(Math.sin(t.yaw)) < 0.7, [a, c] = t.kind === 'cart' ? [0.95, 0.5] : [0.85, 0.26]; out.push({ x0: t.x - (along ? a : c), x1: t.x + (along ? a : c), z0: t.z - (along ? c : a), z1: t.z + (along ? c : a), y0: 0, y1: t.kind === 'cart' ? 1.1 : 0.46 }); }
    else if (t.kind === 'shelter') { const [dx, dz] = FACE[Math.round((((t.yaw / (Math.PI / 2)) % 4) + 4) % 4) as Front]; for (const s of [-1.9, 1.9]) out.push({ ...around(t.x - dx * 0.5 + dz * s, t.z - dz * 0.5 - dx * s, 0.07), y0: 0, y1: 2.6 }); }
    else if (t.kind === 'pond') out.push({ ...around(t.x, t.z, t.size * 0.86), y0: 0, y1: 0.4 });
  }
  solids.set(b, out);
  return out;
}
