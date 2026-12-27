import { cityPlan, depth, frontWidth, isGhat, type Plan, type Rect } from './plan';
import type { CityId } from './cities';
import { LOWER, ROOMS, ROOM_IDS } from '../house/plan';
import { GARAGE, ROOF, TERMINAL, airportOf, flatsIn, type Flat } from './places';
import { PAURI, ROPE, flatSpots, onFlat } from './outside';
import { footOf, isSolid, roomOf } from './rooms';
import { solidsOf, type Solid } from './street';

type P = { x: number; z: number };
const box = (x0: number, z0: number, x1: number, z1: number, y0 = -4, y1 = 30): Solid => ({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), y0, y1 });

/** The fence around the airfield: two corners each. The only way through is the terminal. */
export function airfieldFence(id: CityId): [P, P][] {
  const a = airportOf(id); if (!a) return [];
  const area = cityPlan(id).areas.find((q) => q.kind === 'airport')!, W = TERMINAL.half, s = area.z1 - 1, t = a.terminal.z1 - 3, w = area.x0 + 1, e = area.x1 - 1, n = area.z0 + 1, l = a.x - W - 9, r = a.x + W + 9, p = (x: number, z: number): P => ({ x, z });
  return [[p(w, n), p(e, n)], [p(e, n), p(e, s)], [p(e, s), p(r, s)], [p(r, s), p(r, t)], [p(r, t), p(a.x + W, t)], [p(a.x - W, t), p(l, t)], [p(l, t), p(l, s)], [p(l, s), p(w, s)], [p(w, s), p(w, n)]];
}
/** The three gates of the security check, from its middle, and half the width of each. */
export const SECURITY = { gates: [-4.8, 0, 4.8], half: 0.48, wide: 7.2 } as const;
function airportSolids(id: CityId): Solid[] {
  const a = airportOf(id); if (!a) return [];
  const W = TERMINAL.half, { x } = a, zF = a.terminal.z1, zB = a.terminal.z0, out: Solid[] = airfieldFence(id).map(([p, q]) => box(Math.min(p.x, q.x) - 0.1, Math.min(p.z, q.z) - 0.1, Math.max(p.x, q.x) + 0.1, Math.max(p.z, q.z) + 0.1)), put = (x0: number, z0: number, x1: number, z1: number) => { out.push(box(x0, z0, x1, z1)); };
  put(x - W, zF - 0.15, x - 4.5, zF + 0.1); put(x + 4.5, zF - 0.15, x + W, zF + 0.1); put(x - W - 0.1, zB, x - W + 0.1, zF); put(x + W - 0.1, zB, x + W + 0.1, zF); put(x - W, zB - 0.15, a.gate.x - 1.8, zB + 0.1); put(a.gate.x + 1.8, zB - 0.15, x + W, zB + 0.1);
  const desk = (cx: number, cz: number, w: number) => { put(cx - w / 2, cz - 0.45, cx + w / 2, cz + 0.45); };
  desk(a.tickets.x, a.tickets.z - 2.6, 13); desk(a.tickets.x + 21, a.tickets.z - 2.6, 7); desk(a.arrivals.x + 6, a.arrivals.z - 5, 6);
  const { gates, half, wide } = SECURITY, sx = a.security.x, sz = a.security.z; let from = x - W; for (const g of gates) { put(from, sz - 0.12, sx + g - half, sz + 0.12); from = sx + g + half; } put(from, sz - 0.12, x + W, sz + 0.12); void wide;
  for (const g of gates) if (g < 4) put(sx + g + 1.4, sz - 3, sx + g + 2.3, sz + 3);
  for (let u = x - W + 8; u < x + W; u += 15.4) for (const z of [zF - 7, zF - TERMINAL.depth * 0.5, zB + 7]) if (z !== zF - TERMINAL.depth * 0.5 || Math.abs(u - a.security.x) >= 6) put(u - 0.35, z - 0.35, u + 0.35, z + 0.35);
  for (let u = x - W + 6; u < x + W - 6; u += 3.4) for (const z of [zB + 5.4, zB + 9.2]) if (Math.abs(u - a.gate.x) >= 3.4) out.push(box(u - 1.28, z - 0.26, u + 1.28, z + 0.3, 0, 0.9));
  for (const [u, z] of [[-W + 3, zF - 3], [W - 3, zF - 3], [-7, zF - 3], [7, zF - 3], [-W + 3, zB + 2.5], [W - 3, zB + 2.5]] as const) put(x + u - 0.5, z - 0.5, x + u + 0.5, z + 0.5);
  put(a.gate.x + 2, zB + 1.6, a.gate.x + 3.6, zB + 2.2);
  // The bridge to the plane.
  const door = a.stand.z + 14.4, side = a.stand.x + 2.35; put(a.gate.x + 1.65, door - 1.3, a.gate.x + 1.8, zB); put(a.gate.x - 1.8, door + 1.4, a.gate.x - 1.65, zB); put(side, door - 1.45, a.gate.x + 1.8, door - 1.3); put(side, door + 1.3, a.gate.x - 1.7, door + 1.45); put(side - 0.2, door - 1.3, side, door + 1.3);
  return out;
}
/** Where one sits by the window of the terminal while waiting. */
export function loungeSeats(id: CityId): (P & { yaw: number })[] {
  const a = airportOf(id); if (!a) return [];
  const out: (P & { yaw: number })[] = [], W = TERMINAL.half; for (let u = a.x - W + 6; u < a.x + W - 6; u += 3.4) for (const z of [a.terminal.z0 + 5.4, a.terminal.z0 + 9.2]) if (Math.abs(u - a.gate.x) >= 3.4) for (let q = 0; q < 4; q++) out.push({ x: u - 0.96 + q * 0.64, z: z - 0.06, yaw: Math.PI });
  return out;
}

/** What is left of a rectangle after others have been cut out of it. */
function minus(r: Rect, holes: readonly Rect[]): Rect[] {
  let parts = [r]; for (const h of holes) parts = parts.flatMap((q) => { if (h.x0 >= q.x1 || h.x1 <= q.x0 || h.z0 >= q.z1 || h.z1 <= q.z0) return [q]; const z0 = Math.max(q.z0, h.z0), z1 = Math.min(q.z1, h.z1); return [{ ...q, z1: z0 }, { ...q, z0: z1 }, { x0: q.x0, x1: h.x0, z0, z1 }, { x0: h.x1, x1: q.x1, z0, z1 }].filter((o) => o.x1 - o.x0 > 0.01 && o.z1 - o.z0 > 0.01); });
  return parts;
}
const marks = new WeakMap<Plan, Solid[]>();
/** What there is only once: water, the great buildings, the airport, our own house. */
export function placesSolid(p: Plan): Solid[] {
  const hit = marks.get(p); if (hit) return hit;
  const out: Solid[] = [];
  for (const m of p.marks) {
    const at = (x0: number, z0: number, x1: number, z1: number, y0?: number, y1?: number) => { out.push(box(m.x + x0, m.z + z0, m.x + x1, m.z + z1, y0, y1)); };
    switch (m.kind) {
      case 'marble_hall': at(-44, -27, 44, 27); break;
      case 'clock_tower': at(-8.4, -7.6, 8.4, 7.6); break;
      case 'state_house': at(-47, -16, 47, 12.5); at(-16, 12, 16, 26); break;
      case 'glass_house': at(-33.2, -8.2, 33.2, 8.2); at(-8.2, -23.2, 8.2, 23.2); break;
      case 'four_towers': for (const x of [-1, 1]) for (const z of [-1, 1]) at(x * 6.7, z * 6.7, x * 13.4, z * 13.4); break;
      case 'river_bridge': for (const s of [-1, 1]) at(-m.r - 26, s * 14, m.r + 26, s * 15); break;
      case 'rope_bridge': { const t = m.r - ROPE.inset, { wide: w, from, to, run } = ROPE; for (const s of [-1, 1]) { at(-t, s * w, t, s * (w + 0.15)); for (const e of [-1, 1]) at(e * t - 1.3, s * w, e * t + 1.3, s * 3.6); } for (const e of [-1, 1]) { at(e * (t + to), -w, e * (t + to + 0.15), w + run, -4, 13); at(e * (t + from - 0.15), w, e * (t + from), w + run, -4, 13); at(e * t, -w - 0.15, e * (t + to), -w); } break; }
      case 'ghats': break;
      case 'holy_ghat': { // rails along the footbridges and around the island, open where they meet
        const { island: i, bridge: b, clock: c, temples } = PAURI, t = 0.12;
        for (const q of b.at) for (const s of [-1, 1]) at(-1.6, q + s * b.half - t / 2, i.x1, q + s * b.half + t / 2);
        let from: number = -i.half; for (const q of [...b.at, i.half + b.half]) { at(i.x1 - t, from, i.x1, Math.min(i.half, q - b.half)); from = q + b.half; }
        at(i.x0, -i.half, i.x0 + t, i.half); for (const s of [-1, 1]) at(i.x0, s * i.half - t / 2, i.x1, s * i.half + t / 2);
        at(c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r); for (const q of temples) at(q.x - q.half, q.z - q.half, q.x + q.half, q.z + q.half);
        break;
      }
      case 'hill_temple': at(-39, -39, 39, 26); at(-9, 26, 9, 33); break;
      case 'tiered_temple': at(-17, -17, 17, 14.5); break;
      case 'forest_institute': at(-56, -12, -7, 12); at(7, -12, 56, 12); at(-7, -12, 7, 4); for (const s of [-1, 1]) { at(s * 57 - 7, -26, s * 57 + 7, 14); at(s * 11 - 4, 12, s * 11 + 4, 16); } break;
      case 'palace': at(-38, -14, 38, 14); at(-9, 13, 9, 19); break;
      case 'lake_statue': at(-9, -9, 9, 9); break;
      case 'fort': at(-50, -46, 50, 34); for (const s of [-1, 1]) at(s * 30 - 21, 33, s * 30 + 21, 42); break;
    }
  }
  for (const w of p.areas) if (w.kind === 'river' || w.kind === 'lake') { // everything wet, except bridges, steps and landings
    const long = w.kind === 'river' ? 500 : 0, dry: Rect[] = [];
    if (long) {
      for (let k = 0; k < p.zs.length; k++) { const l = p.zs[k]!; if (p.segment(1, k, w.i0) === 'bridge') dry.push({ x0: w.x0 - 1, x1: w.x1 + 1, z0: l.at - l.half - l.walk + 0.2, z1: l.at + l.half + l.walk - 0.2 }); }
      for (const m of p.marks) { if (isGhat(m.kind)) dry.push({ x0: m.x - 11.6, x1: w.x1 + 1, z0: m.z - m.r, z1: m.z + m.r }); if (m.kind === 'holy_ghat') { const { island: i, bridge: b } = PAURI; dry.push({ x0: m.x + i.x0, x1: m.x + i.x1, z0: m.z - i.half, z1: m.z + i.half }, ...b.at.map((q) => ({ x0: m.x + b.to - 1, x1: m.x + b.from, z0: m.z + q - b.half, z1: m.z + q + b.half }))); } if (m.kind === 'rope_bridge') { const t = m.r - ROPE.inset, z = m.z + ROPE.wide + ROPE.run; for (const e of [-1, 1]) dry.push(...[box(m.x + e * (t + 0.2), z, m.x + e * (m.r + 2), z + ROPE.landing), box(m.x + e * (t + ROPE.from), z - 3, m.x + e * (t + ROPE.to), z)]); } }
    }
    for (const r of minus({ x0: w.x0 - 0.3, x1: w.x1 + 0.3, z0: w.z0 - long, z1: w.z1 + long }, dry)) out.push({ ...r, y0: -6, y1: 1 });
  }
  out.push(...airportSolids(p.city.id));
  {
    const g = GARAGE, t = 0.2; for (const [x0, z0, x1, z1] of [[g.x0, g.z0, g.x1, g.z0 + t], [g.x0, g.z0, g.x0 + t, g.z1], [g.x1 - t, g.z0, g.x1, g.z1], [g.x0, g.z1 - t, g.door.x0, g.z1], [g.door.x1, g.z1 - t, g.x1, g.z1]] as const) out.push(box(x0, z0, x1, z1, 0, g.high));
    out.push(box(g.x1 - 1, 12.6, g.x1 - t, 17.6, 0, 1.1)); // the bench with the tools
    for (const id of ROOM_IDS) if (!LOWER.has(id)) for (const [x0, z0, x1, z1] of ROOMS[id]) out.push(box(x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2, 0, 2.9));
    const s = ROOF.stairs, l = ROOF.lantern, y = ROOF.y; out.push(box(l.x0, l.z0, l.x1, l.z1, y, y + 2), box(s.x1, s.z0, s.x1 + 0.08, s.z1, -4, 8), box(s.x0 - 0.08, ROOF.top, s.x0, s.z1 - 0.9, -4, 8), box(s.x0, s.z0 - 0.08, s.x1, s.z0, -4, 8));
    // Railings: every edge of the decks that is not the edge of another deck, or where the stairs arrive.
    const on = (x: number, z: number) => ROOF.decks.some((d) => x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1) || (x > s.x0 && x < s.x1 && z > s.z0 && z < ROOF.top), step = 0.35;
    for (const d of ROOF.decks) { for (let x = d.x0; x < d.x1 - 0.01; x += step) for (const [z, o] of [[d.z0, -0.12], [d.z1, 0.12]] as const) if (!on(x + step / 2, z + o)) out.push(box(x, z - 0.04, Math.min(d.x1, x + step), z + 0.04, y - 0.5, y + 1.05)); for (let z = d.z0; z < d.z1 - 0.01; z += step) for (const [x, o] of [[d.x0, -0.12], [d.x1, 0.12]] as const) if (!on(x + o, z + step / 2)) out.push(box(x - 0.04, z, x + 0.04, Math.min(d.z1, z + step), y - 0.5, y + 1.05)); }
    out.push(box(34.8, 17.1, 35.8, 18.9, y, y + 0.8));
  }
  for (const f of flatsIn(p.city.id)) out.push(...flatSolids(f));
  marks.set(p, out);
  return out;
}
/** Walls and furniture of a flat, and the railing around its roof. */
export function flatSolids(f: Flat): Solid[] {
  const out: Solid[] = flatSpots(f).walls.map((w) => { const a = onFlat(f, { x: w.x0, z: w.z0 }), b = onFlat(f, { x: w.x1, z: w.z1 }); return box(a.x, a.z, b.x, b.z, f.y, f.y + 3); }), r = f.roof, t = 0.3;
  for (const [x0, z0, x1, z1] of [[r.x0, r.z0, r.x1, r.z0 + t], [r.x0, r.z1 - t, r.x1, r.z1], [r.x0, r.z0, r.x0 + t, r.z1], [r.x1 - t, r.z0, r.x1, r.z1]] as const) out.push(box(x0, z0, x1, z1, f.y - 0.4, f.y + 1.1));
  // Behind and beside the flat are tanks and pipes. One stays in front of it.
  const W = frontWidth(f.home, f.front), D = depth(f.home, f.front); for (const e of [-1, 1]) { const a = onFlat(f, { x: e * W / 2, z: -D }), b = onFlat(f, { x: e * (W / 2 + 12), z: -D + 0.3 }); out.push(box(a.x, a.z, b.x, b.z, f.y, f.y + 3)); }
  return out;
}

/** Everything one can bump into near a point: what a block holds, with the furniture of its shops, and what there is only once. */
export function solidsNear(p: Plan, at: P, reach: number, out: Solid[] = []): Solid[] {
  out.length = 0; const [i, j] = p.at(at.x, at.z), near = (s: Rect) => s.x1 > at.x - reach && s.x0 < at.x + reach && s.z1 > at.z - reach && s.z0 < at.z + reach;
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) if (p.has(a, b)) {
    const block = p.block(a, b); for (const s of solidsOf(p, block)) if (near(s)) out.push(s);
    for (const o of block.buildings) for (const u of o.units) if (near(u.room)) for (const f of roomOf(u).items) if (isSolid(f.kind)) { const r = footOf(f); if (near(r)) out.push({ ...r, y0: 0, y1: Math.max(0.5, f.size[1]) }); }
  }
  for (const s of placesSolid(p)) if (near(s)) out.push(s);
  return out;
}

const hits = (list: readonly Solid[], p: P, y: number, r: number) => list.some((s) => p.x > s.x0 - r && p.x < s.x1 + r && p.z > s.z0 - r && p.z < s.z1 + r && s.y0 < y + 1.6 && s.y1 > y + 0.3);
/** The nearest place where somebody can stand, starting with the one asked for. */
export function standNear(p: Plan, at: P, y: number, first = 0): P {
  const list = solidsNear(p, at, 5);
  for (const d of [0, 0.4, 0.8, 1.3, 1.9, 2.6, 3.5]) for (let k = 0; k < (d ? 12 : 1); k++) { const a = first + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6), q = { x: at.x + Math.sin(a) * d, z: at.z + Math.cos(a) * d }; if (!hits(list, q, y, 0.26)) return q; }
  return { ...at };
}
