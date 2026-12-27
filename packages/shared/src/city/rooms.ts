import type { NeedsChange } from '../life/health';
import { PLACES, type PlaceKind } from './kinds';
import { YAW, depth, frontWidth, onLot, type Rect, type Unit } from './plan';
import { rolls } from './rand';

export type FurnishKind = 'counter' | 'shelf' | 'display' | 'table' | 'round' | 'chair' | 'stool' | 'sofa' | 'bed' | 'desk' | 'board' | 'plant' | 'fridge' | 'machine' | 'mirror' | 'barber' | 'treadmill' | 'mat' | 'bench' | 'screen' | 'cinema' | 'altar' | 'exhibit' | 'books' | 'lamp' | 'rug' | 'cabinet' | 'model' | 'podium';
/** A thing in a room: the middle of its base, which way it looks, and its size (wide, high, deep). */
export type Furnish = { kind: FurnishKind; x: number; z: number; yaw: number; size: readonly [number, number, number]; tone: number };
/** Where somebody sits, lies or stands. `at` is under the hips when sitting, under the feet when standing. */
export type Spot = { id: string; pose: 'sit' | 'lie' | 'stand'; at: readonly [number, number, number]; yaw: number };
export type Room = { items: Furnish[]; seats: Spot[]; staff: Spot[]; /** Where one stands to order. */ till: { x: number; z: number } };

const SOLID: ReadonlySet<FurnishKind> = new Set(['counter', 'shelf', 'display', 'table', 'round', 'sofa', 'bed', 'desk', 'plant', 'fridge', 'machine', 'barber', 'treadmill', 'bench', 'altar', 'exhibit', 'books', 'cabinet', 'cinema', 'model', 'podium']);
export const isSolid = (k: FurnishKind): boolean => SOLID.has(k);
/** The rectangle a thing stands on. Everything stands square to the walls. */
export function footOf(f: Furnish): Rect { const turned = Math.abs(Math.sin(f.yaw)) > 0.7, [w, , d] = f.size, [a, b] = turned ? [d, w] : [w, d]; return { x0: f.x - a / 2, x1: f.x + a / 2, z0: f.z - b / 2, z1: f.z + b / 2 }; }

const cache = new Map<string, Room>();
/** What stands in a shop, a clinic or any other room. The same for everybody, worked out from the room alone. */
export function roomOf(unit: Pick<Unit, 'id' | 'kind' | 'front' | 'room'>): Room {
  const hit = cache.get(unit.id);
  if (hit) return hit;
  const { room: r, front } = unit, W = frontWidth(r, front), D = depth(r, front), out: Room = { items: [], seats: [], staff: [], till: { x: 0, z: 0 } };
  let salt = 0; for (const c of unit.id) salt = (salt * 31 + c.charCodeAt(0)) | 0;
  const roll = rolls(salt);
  /** `u` from one side wall to the other, `v` from the door to the back. `look` 0 faces the street, 1 the side where u grows, 2 the back, 3 the other side. */
  const at = (u: number, v: number) => { const p = onLot(r, front, u, v, u, v); return { x: p.x0, z: p.z0 }; };
  // On fronts to the north and south u runs the same way round, so a quarter turn towards growing u is always the same.
  const turn = (look: number) => { const base = YAW[front], q = at(1, 0), o = at(0, 0), side = Math.atan2(q.x - o.x, q.z - o.z); return look === 0 ? base : look === 2 ? base + Math.PI : look === 1 ? side : side + Math.PI; };
  const put = (kind: FurnishKind, u: number, v: number, look: number, w: number, h: number, d: number, tone = Math.floor(roll() * 5)) => { out.items.push({ kind, ...at(u, v), yaw: turn(look), size: [w, h, d], tone }); };
  const spot = (list: Spot[], pose: Spot['pose'], u: number, v: number, look: number, y = 0) => { const p = at(u, v); list.push({ id: String(list.length), pose, at: [p.x, y, p.z], yaw: turn(look) }); };
  const chair = (u: number, v: number, look: number) => { put('chair', u, v, look, 0.45, 0.86, 0.47); spot(out.seats, 'sit', u, v, look, 0.46); };
  const till = (u: number, v: number) => { out.till = at(u, v); };
  const mid = W / 2;
  switch (PLACES[unit.kind].room) {
    case 'shop': {
      put('counter', 1.35, D - 2.1, 1, 1.9, 0.96, 0.62); spot(out.staff, 'stand', 0.62, D - 2.1, 1); till(2.2, D - 2.1);
      for (let u = 2.6; u + 1.2 <= W - 0.1; u += 1.25) put('shelf', u + 0.6, D - 0.24, 0, 1.18, 2.15, 0.44, Math.floor(roll() * 50));
      for (let v = 1.5; v + 1.2 < D - 0.7; v += 1.25) { put('shelf', W - 0.24, v + 0.6, 3, 1.18, 2.15, 0.44, Math.floor(roll() * 50)); if (v + 1.2 < D - 3.3) put('shelf', 0.24, v + 0.6, 1, 1.18, 2.15, 0.44, Math.floor(roll() * 50)); }
      if (W > 5.6) for (let v = 2.6; v < D - 2.6; v += 2) put('display', mid + 0.35, v, 0, Math.min(1.7, W - 4.4), 0.82, 0.8, Math.floor(roll() * 50));
      put('plant', 0.45, 0.6, 0, 0.42, 1.3, 0.42);
      break;
    }
    case 'cafe': {
      put('counter', mid, D - 1.55, 0, Math.min(4.6, W - 2.6), 1.08, 0.66); put('machine', mid + 1.1, D - 1.5, 0, 0.62, 0.5, 0.5); put('shelf', mid - 1.2, D - 0.24, 0, 1.4, 2.15, 0.4, 3); put('board', mid + 0.8, D - 0.05, 0, 2.2, 1, 0.05); spot(out.staff, 'stand', mid - 0.2, D - 0.85, 0); till(mid - 0.4, D - 2.35);
      for (const [u, v] of [[1.25, 1.5], [W - 1.25, 1.5], [1.25, 3.7], [W - 1.25, 3.7], ...(W > 8 ? [[mid, 2.6]] : [])] as [number, number][]) { put('round', u, v, 0, 0.72, 0.74, 0.72); chair(u - 0.68, v, 1); chair(u + 0.68, v, 3); }
      put('plant', 0.4, D - 0.5, 0, 0.45, 1.5, 0.45); put('lamp', 1.25, 1.5, 0, 0.3, 2.2, 0.3); put('lamp', W - 1.25, 1.5, 0, 0.3, 2.2, 0.3);
      break;
    }
    case 'restaurant': {
      put('counter', mid + 0.6, D - 1.4, 0, Math.min(4.2, W - 3), 1.1, 0.6); put('board', mid + 0.6, D - 0.05, 0, 2.6, 1, 0.05); spot(out.staff, 'stand', mid + 0.6, D - 0.75, 0); spot(out.staff, 'stand', 0.7, D - 2.6, 1); till(mid + 0.4, D - 2.2);
      for (const u of W > 8.6 ? [1.55, mid, W - 1.55] : [1.55, W - 1.55]) for (const v of [1.75, 4.25]) { put('table', u, v, 0, 0.8, 0.75, 1.3); for (const s of [-0.34, 0.34]) { chair(u - 0.72, v + s, 1); chair(u + 0.72, v + s, 3); } put('lamp', u, v, 0, 0.36, 2.2, 0.36); }
      put('plant', 0.4, 0.45, 0, 0.42, 1.4, 0.42); put('plant', W - 0.4, 0.45, 0, 0.42, 1.4, 0.42);
      break;
    }
    case 'stall': {
      put('counter', mid, 2.3, 0, W - 1.6, 1.04, 0.7); put('machine', mid + 0.7, 2.35, 0, 0.7, 0.45, 0.5); put('board', mid, D - 0.05, 0, 2.4, 1, 0.05); put('fridge', 0.5, D - 0.45, 0, 0.72, 1.8, 0.68); put('shelf', W - 1, D - 0.24, 0, 1.4, 2.1, 0.44, 2); spot(out.staff, 'stand', mid - 0.3, 3.1, 0); till(mid, 1.4);
      for (const u of [0.6, W - 0.6]) { put('stool', u, 0.9, 0, 0.36, 0.48, 0.36); spot(out.seats, 'sit', u, 0.9, u < mid ? 1 : 3, 0.48); }
      break;
    }
    case 'care': {
      put('desk', mid, D - 3.4, 0, Math.min(3, W - 3), 1.05, 0.7); spot(out.staff, 'stand', mid, D - 2.7, 0); till(mid, D - 4.3); put('board', mid, D - 0.05, 0, 2, 0.9, 0.05);
      for (let v = 1.3; v < D - 3.6; v += 0.62) { chair(0.45, v, 1); if (W > 7.5) chair(W - 0.45, v, 3); }
      if (unit.kind === 'pharmacy') { for (let u = 0.9; u + 1.2 < W; u += 1.25) put('shelf', u + 0.4, D - 0.24, 0, 1.18, 2.15, 0.44, 20); break; }
      put('cabinet', 0.35, D - 0.6, 1, 0.9, 1.7, 0.45); put('bed', W - 1.2, D - 1.6, 0, 0.92, 0.72, 2); { const p = at(W - 1.2, D - 1.5); out.seats.push({ id: 'bed', pose: 'lie', at: [p.x, 0.74, p.z], yaw: turn(0) }); } spot(out.staff, 'stand', W - 2.2, D - 1.7, 1); put('plant', W - 0.4, 0.5, 0, 0.42, 1.4, 0.42);
      break;
    }
    case 'desk': {
      put('counter', mid, D - 2.2, 0, W - 1.8, 1.08, 0.62); for (let u = 1.8; u < W - 1.2; u += 2.6) { spot(out.staff, 'stand', u, D - 1.4, 0); put('lamp', u, D - 2.2, 0, 0.22, 2.3, 0.22); } till(mid, D - 3.1);
      put('board', mid, D - 0.05, 0, Math.min(4, W - 2), 1.3, 0.05); for (const u of [0.5, W - 0.5]) for (const v of [1.4, 2.05, 2.7]) chair(u, v, u < mid ? 1 : 3);
      put('cabinet', 0.8, D - 0.3, 0, 1.2, 1.9, 0.45); put('plant', W - 0.5, D - 0.5, 0, 0.45, 1.6, 0.45); if (unit.kind === 'property') put('model', mid, 2.7, 0, 1.3, 0.9, 1);
      break;
    }
    case 'salon': {
      for (const [k, v] of [1.6, 3.2, 4.8].entries()) { put('mirror', W - 0.06, v, 3, 1, 1.3, 0.06); put('barber', W - 1.25, v, 1, 0.62, 1.05, 0.66); spot(out.seats, 'sit', W - 1.25, v, 1, 0.55); if (k < 2) spot(out.staff, 'stand', W - 2.1, v + 0.1, 1); }
      put('counter', 1.2, D - 1.6, 0, 1.7, 1, 0.55); spot(out.staff, 'stand', 1.2, D - 0.8, 0); till(1.3, D - 2.4); for (const v of [1.4, 2.05]) chair(0.45, v, 1); put('shelf', 2.8, D - 0.24, 0, 1.2, 2.1, 0.4, 7);
      break;
    }
    case 'gym': {
      for (const u of [1.1, 2.4, 3.7]) { put('treadmill', u, 1.7, 0, 0.8, 1.35, 1.75); spot(out.seats, 'stand', u, 1.75, 0, 0.18); }
      for (const v of [2, 3.6]) { put('mat', W - 1.7, v, 1, 0.7, 0.02, 1.8); spot(out.seats, 'stand', W - 1.7, v, 3, 0.02); }
      put('counter', 1.3, D - 1.5, 0, 1.8, 1, 0.55); spot(out.staff, 'stand', 1.3, D - 0.7, 0); till(1.4, D - 2.3); put('mirror', W - 0.06, 2.8, 3, 3.4, 1.9, 0.06); put('cabinet', mid + 1, D - 0.35, 0, 2, 1, 0.5); put('plant', W - 0.5, D - 0.5, 0, 0.45, 1.6, 0.45);
      break;
    }
    case 'reading': {
      for (let u = 0.1; u + 1.2 < W; u += 1.25) put('books', u + 0.6, D - 0.2, 0, 1.2, 2.5, 0.36, Math.floor(roll() * 50)); for (let v = 1.4; v + 1.25 < D - 0.5; v += 1.25) put('books', W - 0.2, v + 0.6, 3, 1.2, 2.5, 0.36, Math.floor(roll() * 50));
      for (const v of [2.2, 4.8]) { put('table', mid - 0.8, v, 0, 2.6, 0.75, 0.95); put('lamp', mid - 0.8, v, 0, 0.3, 2.2, 0.3); for (const u of [-0.8, 0, 0.8]) { chair(mid - 0.8 + u, v - 0.72, 2); chair(mid - 0.8 + u, v + 0.72, 0); } }
      put('desk', 1.1, D - 1.5, 1, 1.6, 1, 0.6); spot(out.staff, 'stand', 0.5, D - 1.5, 1); till(1.9, D - 1.5);
      break;
    }
    case 'cinema': {
      put('screen', mid, D - 0.06, 0, Math.min(8, W - 2), 2.5, 0.08); put('counter', 1.2, 1.7, 1, 1.8, 1.02, 0.55); spot(out.staff, 'stand', 0.5, 1.7, 1); till(2.1, 1.7);
      for (const v of [2.9, 4, 5.1]) for (let u = 2.9; u < W - 1.2; u += 0.66) { if (Math.abs(u - mid) < 0.3) continue; put('cinema', u, v, 2, 0.58, 0.98, 0.6, 1); spot(out.seats, 'sit', u, v, 2, 0.45); }
      break;
    }
    case 'hotel': {
      put('counter', mid - 1.2, D - 1.7, 0, 2.8, 1.1, 0.62); spot(out.staff, 'stand', mid - 1.2, D - 0.9, 0); till(mid - 1.2, D - 2.6); put('board', mid - 1.2, D - 0.05, 0, 1.8, 0.9, 0.05); put('rug', 2.2, 2.4, 0, 3, 0.012, 2.6);
      for (const v of [1.5, 3.4]) { put('sofa', 1, v, 1, 1.7, 0.8, 0.85); spot(out.seats, 'sit', 1, v - 0.4, 1, 0.44); spot(out.seats, 'sit', 1, v + 0.4, 1, 0.44); } put('round', 2.5, 2.45, 0, 0.7, 0.45, 0.7);
      put('bed', W - 1.4, D - 1.7, 0, 1.6, 0.55, 2.05); { const p = at(W - 1.75, D - 1.6); out.seats.push({ id: 'bed', pose: 'lie', at: [p.x, 0.57, p.z], yaw: turn(0) }); const q = at(W - 1.05, D - 1.6); out.seats.push({ id: 'bed2', pose: 'lie', at: [q.x, 0.57, q.z], yaw: turn(0) }); } put('lamp', W - 2.5, D - 0.5, 0, 0.3, 1.5, 0.3); put('plant', W - 0.5, 0.6, 0, 0.5, 1.7, 0.5);
      break;
    }
    case 'showroom': { // what is for sale, each on a round of its own, and the desk behind them. `tone` is which one, see SHOWN in own.ts.
      const wide = unit.kind === 'cars' ? 2.5 : 1.5, long = unit.kind === 'cars' ? 5 : 2.5; for (const [k, u] of [mid * 0.26, mid * 0.62, W - mid * 0.62, W - mid * 0.26].entries()) put('podium', u, unit.kind === 'cars' ? 4.2 : 3.6, 0, wide, 1.4, long, k);
      put('desk', mid, D - 1.5, 0, 2.6, 1.02, 0.7); spot(out.staff, 'stand', mid, D - 0.75, 0); till(mid, D - 2.4); put('board', mid, D - 0.05, 0, 3.6, 1.1, 0.05); for (const u of [0.6, W - 0.6]) put('plant', u, D - 0.6, 0, 0.5, 1.8, 0.5);
      break;
    }
    default: {
      till(mid, D - 3);
      if (unit.kind === 'temple') { put('altar', mid, D - 1.1, 0, 3, 1.6, 1.1); for (const u of [-3.4, 3.4]) put('lamp', mid + u, D - 1.4, 0, 0.35, 1.5, 0.35); for (const v of [1.8, 3.1, 4.4]) for (const u of [-3.2, -1.6, 1.6, 3.2]) { put('mat', mid + u, v, 2, 0.8, 0.02, 0.8); spot(out.seats, 'sit', mid + u, v, 2, 0.12); } }
      else if (unit.kind === 'school') { put('board', mid, D - 0.05, 0, 4, 1.3, 0.05); put('desk', mid, D - 1.6, 0, 1.6, 0.9, 0.7); spot(out.staff, 'stand', mid, D - 0.9, 0); for (const v of [2, 3.7]) for (let u = 2.2; u < W - 1.6; u += 2.3) { put('table', u, v, 0, 1.2, 0.72, 0.5); chair(u, v - 0.55, 2); } }
      else if (unit.kind === 'mall') { put('round', mid, 3.4, 0, 2.6, 0.5, 2.6, 9); for (const u of [3, W - 3]) for (const v of [2, 5]) { put('bench', u, v, u < mid ? 1 : 3, 1.6, 0.46, 0.5); spot(out.seats, 'sit', u, v, u < mid ? 1 : 3, 0.46); } for (const u of [1, W - 1]) put('plant', u, 1, 0, 0.7, 2.2, 0.7); put('desk', mid, D - 1.4, 0, 2.6, 1.05, 0.7); spot(out.staff, 'stand', mid, D - 0.7, 0); for (let u = 0.6; u + 1.2 < mid - 2; u += 1.25) { put('shelf', u + 0.6, D - 0.24, 0, 1.18, 2.15, 0.44, 11); put('shelf', W - u - 0.6, D - 0.24, 0, 1.18, 2.15, 0.44, 31); } }
      else { for (const [k, u] of [1.8, mid, W - 1.8].entries()) for (const v of [2.3, 5]) put('exhibit', u, v, 0, 0.9, 1.9, 0.9, k * 2 + (v > 3 ? 1 : 0)); put('desk', 1.3, D - 1.2, 0, 1.8, 1, 0.6); spot(out.staff, 'stand', 1.3, D - 0.55, 0); till(1.4, D - 2); put('bench', mid, 3.7, 2, 1.6, 0.46, 0.5); spot(out.seats, 'sit', mid - 0.35, 3.7, 2, 0.46); spot(out.seats, 'sit', mid + 0.35, 3.7, 2, 0.46); }
    }
  }
  cache.set(unit.id, out);
  if (cache.size > 600) cache.delete(cache.keys().next().value!);
  return out;
}

/** Something to have or to have done, away from home. The server reads price and effect from here. */
export type Service = { id: string; name: string; line: string; at: readonly PlaceKind[]; price: number; seconds: number; gives: NeedsChange; how: 'sit' | 'stand' | 'lie'; /** What one holds meanwhile. */ prop: 'cup' | 'plate' | 'glass' | 'book' | null; /** Counts as eating or watching together, when both do. */ care: 'eat' | 'tea' | 'watch' | 'quiet' | 'sport' | null };
type Row = readonly [id: string, name: string, line: string, price: number, seconds: number, gives: NeedsChange];
const make = (at: readonly PlaceKind[], how: Service['how'], prop: Service['prop'], care: Service['care'], rows: readonly Row[]): Service[] => rows.map(([id, name, line, price, seconds, gives]) => ({ id, name, line, at, price, seconds, gives, how, prop, care }));
export const SERVICES: readonly Service[] = [
  ...make(['cafe'], 'sit', 'cup', 'tea', [['coffee', 'Filter coffee', 'Strong, sweet, in a steel cup', 12, 14, { energy: 10, mood: 3 }], ['cappuccino', 'Cappuccino', 'With a heart on it', 16, 14, { energy: 9, mood: 4 }], ['masala_chai', 'Masala chai', 'Ginger first, then cardamom', 8, 12, { energy: 6, mood: 4 }]]),
  ...make(['cafe'], 'sit', 'plate', 'eat', [['cheese_toast', 'Chilli cheese toast', 'Cut in two, for two', 20, 14, { food: 18, mood: 2 }], ['walnut_cake', 'Walnut cake', 'One slice, two forks', 18, 12, { food: 12, mood: 5 }]]),
  ...make(['restaurant', 'mall'], 'sit', 'plate', 'eat', [['thali', 'Thali', 'A bit of everything', 38, 18, { food: 45, energy: 6 }], ['biryani', 'Biryani', 'Open the pot at the table', 48, 18, { food: 50, mood: 5 }], ['fish_curry', 'Fish curry and rice', 'As somebody’s mother makes it', 44, 18, { food: 48, fitness: 1 }], ['paneer', 'Paneer and naan', 'Straight from the oven', 36, 16, { food: 42, mood: 3 }]]),
  ...make(['stall'], 'sit', 'plate', 'eat', [['kathi_roll', 'Kathi roll', 'Eaten with both hands', 16, 10, { food: 24, mood: 2 }], ['chaat', 'Chaat', 'Sour, sweet and loud', 10, 9, { food: 14, mood: 4 }], ['dosa', 'Masala dosa', 'Longer than the plate', 18, 11, { food: 28, energy: 3 }], ['momos', 'Momos', 'Mind the red one', 14, 10, { food: 22, mood: 2 }]]),
  ...make(['juice'], 'sit', 'glass', 'tea', [['mango_lassi', 'Mango lassi', 'Thick enough for a spoon', 12, 10, { food: 10, mood: 4 }], ['lime_soda', 'Lime soda', 'Salted, sweet, or both', 8, 8, { energy: 6, mood: 2 }], ['sugarcane', 'Sugar cane juice', 'Pressed while you wait', 8, 8, { energy: 9 }]]),
  ...make(['bakery', 'sweets'], 'stand', 'plate', 'eat', [['warm_bun', 'A warm bun', 'Eaten on the spot', 7, 7, { food: 10, mood: 2 }]]),
  ...make(['pharmacy'], 'stand', 'glass', null, [['vitamins', 'Vitamins and advice', 'Take one, drink water, sleep more', 18, 7, { energy: 8, fitness: 1 }]]),
  ...make(['clinic', 'hospital'], 'lie', null, null, [['check_up', 'Check-up', 'Heart, lungs, and a talk', 45, 16, { energy: 16, hygiene: 6, fitness: 3, mood: 3 }]]),
  ...make(['hospital'], 'lie', null, null, [['full_care', 'A day of care', 'Rest, a drip, and good soup', 110, 24, { energy: 45, food: 25, hygiene: 20, fitness: 5, mood: 6 }]]),
  ...make(['salon'], 'sit', null, null, [['hair_wash', 'Hair and head massage', 'You may fall asleep', 28, 16, { hygiene: 32, mood: 7 }]]),
  ...make(['studio'], 'stand', null, 'sport', [['class', 'A class', 'Half an hour that feels like two', 20, 20, { fitness: 12, energy: -12, hygiene: -8, mood: 4 }]]),
  ...make(['library'], 'sit', 'book', 'quiet', [['read', 'Read for a while', 'The chair by the lamp', 0, 16, { mood: 5 }]]),
  ...make(['museum'], 'stand', null, 'quiet', [['tour', 'Look around', 'Slowly, and twice', 10, 14, { mood: 6 }]]),
  ...make(['cinema'], 'sit', null, 'watch', [['film', 'See the film', 'Row two, in the middle', 26, 30, { mood: 12, energy: 4 }]]),
  ...make(['temple'], 'sit', null, 'quiet', [['sit_quietly', 'Sit quietly', 'Shoes off, phone away', 0, 14, { mood: 6, energy: 3 }]]),
  ...make(['hotel'], 'lie', null, null, [['nap', 'A room for the afternoon', 'White sheets, thick curtains', 60, 20, { energy: 50, hygiene: 15, mood: 4 }]]),
  ...make(['school'], 'sit', null, null, [['evening_class', 'Evening class', 'A new word for everything', 14, 16, { mood: 4 }]]),
  ...make(['police', 'fire'], 'stand', null, null, [['open_day', 'Say hello', 'They show you around', 0, 8, { mood: 2 }]]),
];
export const serviceById = (id: string): Service | undefined => SERVICES.find((s) => s.id === id);
export const servicesAt = (kind: PlaceKind): Service[] => SERVICES.filter((s) => s.at.includes(kind));
