import type { PlaceKind } from './kinds';
import { YAW, type Block, type Plan, type Unit } from './plan';
import { airportOf } from './places';
import { dice } from './rand';
import { roomOf } from './rooms';
import { ROUND } from './routes';
import { loungeSeats } from './solids';
import { sidesOf, thingsOf } from './street';

type P = { x: number; z: number };
export type Role = 'street' | 'jogger' | 'shop' | 'waiter' | 'doctor' | 'pilot' | 'security' | 'police' | 'worker' | 'office';
export type Doing = 'walk' | 'jog' | 'stand' | 'look' | 'sit' | 'talk' | 'phone' | 'wave' | 'serve';
/** Somebody about. `who` from 0 to 1 picks which face of that role, `t` is seconds into what they do, or metres gone by the pace of walking. */
export type Someone = { id: number; role: Role; who: number; act: Doing; x: number; y: number; z: number; yaw: number; t: number; size: number; /** Nobody to bump into, like whoever stands behind a counter. */ fixed: boolean };
export const someone = (): Someone => ({ id: 0, role: 'street', who: 0, act: 'walk', x: 0, y: 0, z: 0, yaw: 0, t: 0, size: 1, fixed: false });
export type Beast = { id: number; kind: 'dog' | 'cow' | 'cat' | 'pigeon' | 'bird'; coat: number; act: 'walk' | 'run' | 'stand' | 'lie' | 'eat' | 'fly'; x: number; y: number; z: number; yaw: number; t: number };
export const beast = (): Beast => ({ id: 0, kind: 'dog', coat: 0, act: 'stand', x: 0, y: 0, z: 0, yaw: 0, t: 0 });
/** The pace the pictures of walking and jogging are made for, in metres a second. */
export const PACE = { walk: 1.25, jog: 2.6 } as const;

const TURN = 0.8, QUARTER = (Math.PI / 2) * TURN;
/** A point on a rectangle with round corners, `s` metres along it, clockwise as seen from above (east along the north side first). */
export function onLoop(x0: number, z0: number, x1: number, z1: number, s: number, out: { x: number; z: number; yaw: number }): void {
  const w = x1 - x0 - 2 * TURN, d = z1 - z0 - 2 * TURN, L = 2 * (w + d) + 4 * QUARTER; s = ((s % L) + L) % L;
  for (let k = 0; k < 4; k++) {
    const l = k % 2 ? d : w;
    if (s < l) { const a = TURN + s; if (k === 0) { out.x = x0 + a; out.z = z0; out.yaw = Math.PI / 2; } else if (k === 1) { out.x = x1; out.z = z0 + a; out.yaw = 0; } else if (k === 2) { out.x = x1 - a; out.z = z1; out.yaw = -Math.PI / 2; } else { out.x = x0; out.z = z1 - a; out.yaw = Math.PI; } return; }
    s -= l;
    if (s < QUARTER) { const u = s / TURN, cx = k === 0 || k === 1 ? x1 - TURN : x0 + TURN, cz = k === 1 || k === 2 ? z1 - TURN : z0 + TURN, a = Math.PI / 2 - u - (k * Math.PI) / 2; // turning right, from the heading before to the one after
      out.yaw = a; out.x = cx + Math.cos(a) * TURN; out.z = cz - Math.sin(a) * TURN; return; }
    s -= QUARTER;
  }
}
export const loopLength = (x0: number, z0: number, x1: number, z1: number): number => 2 * (x1 - x0 + z1 - z0 - 4 * TURN) + 4 * QUARTER;

/** How lively a street is at an hour, from 0 to 1. */
export const lively = (hour: number): number => { const h = ((hour % 24) + 24) % 24; return h < 5 ? 0.05 : h < 8 ? 0.05 + 0.2 * (h - 5) : h < 17 ? 0.65 + 0.02 * (h - 8) : h < 21 ? 1 : 1 - 0.3 * (h - 21); };
const WALKERS: Partial<Record<Block['use'], number>> = { homes: 8, flats: 10, market: 18, offices: 14, towers: 15, green: 6, square: 12, campus: 9, works: 2, park: 8 };
/** Everybody within reach of a point, as the clock has it. They keep to pavements and paths, and cross when the light says so. Returns how many; `now` in seconds. */
export function peopleNear(p: Plan, now: number, hour: number, rain: number, at: P, radius: number, out: Someone[]): number {
  let n = 0; const [ci, cj] = p.at(at.x, at.z), { seed } = p.city, busy = lively(hour) * (1 - 0.6 * rain), q = { x: 0, z: 0, yaw: 0 }, room = out.length;
  const put = (id: number, role: Role, act: Doing, x: number, z: number, yaw: number, t: number, y = 0, fixed = false) => { if (n >= room || Math.hypot(x - at.x, z - at.z) > radius) return; const o = out[n++]!; o.id = id; o.role = role; o.who = dice(seed, id, 5); o.act = act; o.x = x; o.y = y; o.z = z; o.yaw = yaw; o.t = t; o.size = 0.95 + 0.1 * dice(seed, id, 6); o.fixed = fixed; };
  for (let i = ci - 2; i <= ci + 2; i++) for (let j = cj - 2; j <= cj + 2; j++) {
    if (!p.has(i, j)) continue; const b = p.block(i, j); if (Math.hypot(Math.max(b.x0 - at.x, 0, at.x - b.x1), Math.max(b.z0 - at.z, 0, at.z - b.z1)) > radius + 6) continue;
    const base = i * 100_000 + j * 1000, sides = sidesOf(p, b), open = sides.every((s) => s.open), w = sides.map((s) => s.walk), count = WALKERS[b.use] ?? 0;
    for (let k = 0; k < count; k++) {
      const id = base + k, r = dice(seed, id, 1), jogs = r > 0.9 && (hour < 10 || hour > 16); if (dice(seed, id, 2) > busy) continue;
      const wide = Math.min(...w) > 4, lane = [0.55, 1.05, 1.75, 2.35][Math.floor(dice(seed, id, 3) * (wide ? 4 : 2))]!, back = r % 0.02 < 0.01, speed = jogs ? 2.3 + 0.6 * r : 0.95 + 0.5 * dice(seed, id, 4), s = dice(seed, id, 7) * 900 + now * speed;
      if (open && b.use !== 'park') { const x0 = b.x0 - lane, x1 = b.x1 + lane, z0 = b.z0 - lane, z1 = b.z1 + lane; onLoop(x0, z0, x1, z1, back ? -s : s, q); put(id, jogs ? 'jogger' : b.use === 'works' ? 'worker' : b.use === 'offices' || b.use === 'towers' ? (r < 0.35 ? 'office' : 'street') : 'street', jogs ? 'jog' : 'walk', q.x, q.z, back ? q.yaw + Math.PI : q.yaw, s / (jogs ? PACE.jog : PACE.walk)); }
      else { // no way round: up and down one side
        const some = sides.filter((o) => o.open); if (!some.length) continue; const side = some[Math.floor(dice(seed, id, 8) * some.length)]!, L = side.to - side.from - 6, u = s % (2 * L), there = u < L, a = side.from + 3 + (there ? u : 2 * L - u), c = side.at(a, side.walk - lane), along = side.front % 2 ? (there ? 0 : Math.PI) : there ? Math.PI / 2 : -Math.PI / 2;
        put(id, jogs ? 'jogger' : 'street', jogs ? 'jog' : 'walk', c.x, c.z, along, s / (jogs ? PACE.jog : PACE.walk));
      }
    }
    if (b.use === 'green' || b.use === 'park') { // along the paths of the garden
      const mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2;
      for (let k = 0; k < (b.use === 'park' ? 10 : 6); k++) { const id = base + 100 + k, r = dice(seed, id, 1), jogs = r > 0.6; if (dice(seed, id, 2) > busy) continue; const s = dice(seed, id, 7) * 500 + now * (jogs ? 2.4 : 1.1), across = k % 2 === 0; onLoop(across ? b.x0 + 3 : mx - 1, across ? mz - 1 : b.z0 + 3, across ? b.x1 - 3 : mx + 1, across ? mz + 1 : b.z1 - 3, s, q); put(id, jogs ? 'jogger' : 'street', jogs ? 'jog' : 'walk', q.x, q.z, q.yaw, s / (jogs ? PACE.jog : PACE.walk)); }
    }
    let k = 200;
    for (const t of thingsOf(p, b)) { k++; // resting on benches, waiting for the bus, at a cart
      if (t.kind === 'bench' && dice(seed, base + k, Math.floor(now / 700)) < 0.3 * busy) { const e = dice(seed, base + k, 3) < 0.5 ? -0.4 : 0.4; put(base + k, 'street', 'sit', t.x + Math.cos(t.yaw) * e, t.z - Math.sin(t.yaw) * e, t.yaw, now + k, 0.01, true); }
      else if (t.kind === 'shelter') for (let m = 0; m < 3; m++) { if (dice(seed, base + k * 4 + m, Math.floor(now / 400 + m * 0.3)) > 0.7 * busy) continue; const e = -1.2 + m * 1.1, d = 0.75; put(base + k * 4 + m + 300, 'street', m % 2 ? 'phone' : 'stand', t.x + Math.cos(t.yaw) * e + Math.sin(t.yaw) * d, t.z - Math.sin(t.yaw) * e + Math.cos(t.yaw) * d, t.yaw + (dice(seed, base + k, m) - 0.5) * 1.4, now + k, 0, true); }
      else if (t.kind === 'cart' && busy > 0.2) put(base + k, 'shop', 'stand', t.x - Math.sin(t.yaw) * 0.75, t.z - Math.cos(t.yaw) * 0.75, t.yaw, now + k, 0, true);
    }
    for (const o of b.buildings) for (const u of o.units) if (Math.hypot(Math.max(u.room.x0 - at.x, 0, at.x - u.room.x1), Math.max(u.room.z0 - at.z, 0, at.z - u.room.z1)) < Math.min(radius, 34)) n = inside(u, now, hour, out, n);
  }
  n = crossing(p, now, busy, at, radius, out, n);
  return airside(p, now, at, radius, out, n);
}
/** Three or four at every crossing of two avenues, who go over when the cars are held, and wait for the next time. */
function crossing(p: Plan, now: number, busy: number, at: P, radius: number, out: Someone[], n: number): number {
  const { seed } = p.city, round = Math.floor(now / ROUND), into = now - round * ROUND;
  for (let i = 0; i < p.xs.length; i++) { const a = p.xs[i]!; if (!a.avenue || Math.abs(a.at - at.x) > radius + 14) continue; for (let j = 0; j < p.zs.length; j++) { const b = p.zs[j]!; if (!b.avenue || Math.abs(b.at - at.z) > radius + 14 || !p.segment(0, i, j) || !p.segment(1, j, i) || !p.segment(0, i, j - 1) || !p.segment(1, j, i - 1)) continue;
    for (let k = 0; k < 6; k++) { const id = 7_000_000 + i * 5000 + j * 10 + k; if (dice(seed, id, 1) > busy || n >= out.length) continue;
      const over = k % 2 as 0 | 1, half = over ? a.half : b.half, wide = 2 * half + 1.6, go = (over ? 0 : ROUND / 2) + 0.6 + dice(seed, id, 2) * 1.6, speed = wide / 10.4, u = Math.min(1, Math.max(0, ((into - go) * speed) / wide)), there = (round + k) % 2 === 0, d = (there ? u : 1 - u) * wide - wide / 2, side = (over ? b.half : a.half) + 1.5 + dice(seed, id, 3) * 1.6, s = k < 3 ? 1 : -1, moving = u > 0 && u < 1;
      const o = out[n++]!; o.id = id; o.role = 'street'; o.who = dice(seed, id, 5); o.act = moving ? 'walk' : k === 4 ? 'phone' : 'stand'; o.x = over ? a.at + d : a.at + s * side; o.z = over ? b.at + s * side : b.at + d; const ahead = over ? (there ? Math.PI / 2 : -Math.PI / 2) : there ? 0 : Math.PI; o.yaw = u >= 1 ? ahead + Math.PI * Math.min(1, Math.max(0, (into - go - 11.4) / 0.7)) : ahead; o.y = 0; o.t = moving ? (u * wide) / PACE.walk : now + k; o.size = 1; o.fixed = false; if (moving) o.y = -0.14 * Math.min(1, Math.max(0, (half - Math.abs(d)) / 0.25)); } } }
  return n;
}
const STAFF: Partial<Record<PlaceKind, Role>> = { cafe: 'waiter', restaurant: 'waiter', stall: 'waiter', juice: 'waiter', hotel: 'office', bank: 'office', property: 'office', post: 'office', library: 'office', school: 'office', museum: 'security', clinic: 'doctor', hospital: 'doctor', pharmacy: 'doctor', police: 'police', fire: 'worker', station: 'office', cinema: 'shop' };
const FULL: Partial<Record<PlaceKind, number>> = { cafe: 0.5, restaurant: 0.45, stall: 0.5, juice: 0.35, cinema: 0.3, library: 0.35, salon: 0.34, station: 0.4, temple: 0.3, school: 0.4, mall: 0.4, hotel: 0.3, bank: 0.3, clinic: 0.4, hospital: 0.4 };
/** Whether a guest of the place sits there now. The server gives such a seat to nobody. */
export function guestOn(unitId: string, kind: PlaceKind, seat: number, pose: string, now: number, hour: number): number | null {
  if (pose === 'lie' || (pose === 'stand' && kind !== 'studio')) return null; let h = 0; for (let k = 0; k < unitId.length; k++) h = (h * 31 + unitId.charCodeAt(k)) | 0;
  const turn = Math.floor(now / 660 + dice(h, seat, 1)); return dice(h, seat, turn) < (FULL[kind] ?? 0.25) * (0.35 + 0.65 * lively(hour)) ? Math.floor(dice(h, seat, turn + 1) * 1e6) : null;
}
function inside(u: Unit, now: number, hour: number, out: Someone[], n: number): number {
  const { staff, seats } = roomOf(u), role = STAFF[u.kind] ?? 'shop'; let k = 0;
  const put = (o: Omit<Someone, 'size' | 'fixed'>) => { if (n < out.length) Object.assign(out[n++]!, o, { size: 1, fixed: true }); };
  for (const s of staff) { const h = 8_000_000 + Math.floor(u.door.x * 7 + u.door.z * 13) * 40 + k++, w = (now + h * 3) % 40; put({ id: h, role, who: dice(h, 5), act: w < 5 ? 'wave' : w < 22 || role === 'security' || role === 'police' ? 'stand' : 'serve', x: s.at[0], y: s.at[1], z: s.at[2], yaw: s.yaw, t: w < 5 ? w : now + k * 3 }); }
  for (const [i, s] of seats.entries()) { const g = guestOn(u.id, u.kind, i, s.pose, now, hour); if (g === null) continue; put({ id: 9_000_000 + g, role: u.kind === 'studio' ? 'jogger' : 'street', who: dice(g, 2), act: s.pose === 'stand' ? (s.at[1] > 0.1 ? 'jog' : 'stand') : 'sit', x: s.at[0], y: s.pose === 'sit' ? s.at[1] - 0.45 : s.at[1], z: s.at[2], yaw: s.yaw, t: now + (g % 50) }); }
  return n;
}
/** The terminal: people at the counters, travellers by the window, a crew on its way, and those who check. */
function airside(p: Plan, now: number, at: P, radius: number, out: Someone[], n: number): number {
  const a = airportOf(p.city.id); if (!a || Math.hypot(a.x - at.x, a.terminal.z0 + 20 - at.z) > radius + 90) return n; const { seed } = p.city;
  const put = (id: number, role: Role, act: Doing, x: number, z: number, yaw: number, t = now + id, y = 0, fixed = true) => { if (n >= out.length || Math.hypot(x - at.x, z - at.z) > radius) return; Object.assign(out[n++]!, { id: 6_000_000 + id, role, who: dice(seed, id, 41), act, x, y, z, yaw, t, size: 1, fixed }); };
  for (let k = 0; k < 5; k++) put(k, 'office', (Math.floor(now / 17) + k) % 3 ? 'serve' : 'stand', a.tickets.x - 4.8 + k * 2.4, a.tickets.z - 3.6, 0); put(9, 'office', 'stand', a.tickets.x + 21, a.tickets.z - 3.6, 0); put(10, 'office', 'stand', a.arrivals.x + 6, a.arrivals.z - 6, 0); put(11, 'office', 'stand', a.gate.x + 2.8, a.gate.z - 2.2, 0);
  for (const [k, g] of [-3.2, 2.1, 6.5].entries()) put(12 + k, 'security', 'stand', a.security.x + g, a.security.z - 1.6, 0);
  for (let k = 0; k < 7; k++) { const line = k < 4 ? 0 : 1; put(20 + k, 'street', k % 3 ? 'stand' : 'phone', a.tickets.x + (line ? 2.6 : -2.4) + (k % 2) * 0.12, a.tickets.z - 0.9 + (line ? k - 4 : k) * 1.05, Math.PI); }
  for (const [k, s] of loungeSeats(p.city.id).entries()) { const g = dice(seed, k, 43, Math.floor(now / 900)); if (g < 0.34) put(40 + k, 'street', g < 0.1 ? 'talk' : 'sit', s.x, s.z, s.yaw, now + k * 7, 0.01); }
  // Travellers with places to be, and a crew of three.
  const q = { x: 0, z: 0, yaw: 0 }, T = a.terminal; for (let k = 0; k < 12; k++) { const crew = k < 3, s = (crew ? -k * 1.1 : dice(seed, k, 47) * 300) + now * 1.2, far = !crew && k % 2; onLoop(far ? T.x0 + 12 : a.x - 3 + (k % 3) * 0.4, far ? T.z0 + 13 : a.terminal.z1 - 18.6, far ? a.x + 40 : T.x1 - 20, far ? a.security.z - 5 : a.terminal.z1 - 14.5, s, q); put(300 + k, crew ? 'pilot' : 'street', 'walk', q.x, q.z, q.yaw, s / PACE.walk, 0, false); }
  return n;
}

/** Dogs, cows and cats of the streets, dogs out for a walk, pigeons on the squares and birds overhead. */
export function beastsNear(p: Plan, now: number, hour: number, at: P, radius: number, out: Beast[]): number {
  let n = 0; const [ci, cj] = p.at(at.x, at.z), { seed, hills } = p.city, day = hour > 5.6 && hour < 19.2, q = { x: 0, z: 0, yaw: 0 };
  const put = (id: number, kind: Beast['kind'], act: Beast['act'], x: number, z: number, yaw: number, t: number, y = 0, reach = radius) => { if (n >= out.length || Math.hypot(x - at.x, z - at.z) > reach) return; const o = out[n++]!; o.id = id; o.kind = kind; o.coat = Math.floor(dice(seed, id, 3) * 100); o.act = act; o.x = x; o.y = y; o.z = z; o.yaw = yaw; o.t = t; };
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
    if (!p.has(i, j)) continue; const b = p.block(i, j), base = i * 10_000 + j * 50, sides = sidesOf(p, b); if (b.use === 'river' || b.use === 'lake' || b.use === 'airport') continue;
    for (const s of sides) if (s.open) {
      const id = base + s.front, r = dice(seed, id, 51), spot = s.at(s.from + 9 + (s.to - s.from - 18) * dice(seed, id, 52), s.walk - 0.42), yaw = YAW[s.front] + (dice(seed, id, 53) - 0.5) * 2.4, u = (now / 47 + dice(seed, id, 54)) % 1;
      if (r < 0.22) put(id, 'dog', u < 0.6 || !day ? 'lie' : 'stand', spot.x, spot.z, yaw, now + id); else if (r < 0.22 + 0.16 * hills + (b.use === 'fields' ? 0.4 : 0.03)) put(id, 'cow', u < 0.4 ? 'eat' : u < 0.6 ? 'stand' : 'lie', spot.x, spot.z, YAW[s.front] + Math.PI / 2, now + id); else if (r > 0.94) put(id, 'cat', u < 0.7 ? 'lie' : 'stand', spot.x, spot.z, yaw, now + id);
    }
    if (sides.every((s) => s.open) && b.use !== 'fields') { const id = base + 9, r = dice(seed, id, 55); if (r < 0.5) { const s = dice(seed, id, 56) * 500 + now * 1.3; onLoop(b.x0 - 0.8, b.z0 - 0.8, b.x1 + 0.8, b.z1 + 0.8, s, q); if ((now / 60 + r * 7) % 1 < 0.75) put(id, 'dog', 'walk', q.x, q.z, q.yaw, s); } }
    if (day && (b.use === 'square' || b.use === 'green' || b.use === 'campus')) { const mx = (b.x0 + b.x1) / 2 + 6, mz = (b.z0 + b.z1) / 2 - 7; for (let k = 0; k < 12; k++) { const id = base + 20 + k, a = dice(seed, id, 57) * 6.28 + now * 0.02, d = 0.6 + 2.6 * dice(seed, id, 58), w = (now / 6 + dice(seed, id, 59)) % 1; put(id, 'pigeon', w < 0.6 ? 'eat' : 'walk', mx + Math.cos(a) * d, mz + Math.sin(a) * d, a * 3 + k, now + k); } }
  }
  if (day) for (let f = 0; f < 3; f++) { // flocks on their rounds
    const gx = Math.floor(at.x / 500) * 500 + 500 * dice(seed, f, 61), gz = Math.floor(at.z / 500) * 500 + 500 * dice(seed, f, 62), r = 90 + 60 * dice(seed, f, 63), w = (now * (7 + f)) / r;
    for (let k = 0; k < 7; k++) { const a = w - k * 0.028 - (k % 2) * 0.012, d = r + (k % 2 ? 1 : -1) * k * 1.1; put(900 + f * 10 + k, 'bird', 'fly', gx + Math.cos(a) * d, gz + Math.sin(a) * d, -a, now + k * 0.13, 34 + f * 13 + 3 * Math.sin(w * 2 + k * 0.5), 420); }
  }
  return n;
}
