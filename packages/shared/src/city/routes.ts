import { ROAD, nearestLine, type Line, type Plan } from './plan';
import { dice } from './rand';

/** Seconds for one round of the traffic lights. East and west drive in the first half, north and south in the second. */
export const ROUND = 30;
const GREEN = 13.2, GAP = 6.9, FIRST = 1.3;
type P = { x: number; z: number };

/** The parts of a street that hang together, as first and last crossing. */
const stretches = new WeakMap<Plan, Map<number, [number, number][]>>();
export function stretchesOf(p: Plan, axis: 0 | 1, k: number): [number, number][] {
  let all = stretches.get(p);
  if (!all) stretches.set(p, (all = new Map()));
  const key = k * 2 + axis, hit = all.get(key);
  if (hit) return hit;
  const along = axis ? p.xs : p.zs, out: [number, number][] = [];
  for (let s = 0, from = -1; s <= along.length - 1; s++) { const open = s < along.length - 1 && !!p.segment(axis, k, s); if (open && from < 0) from = s; if (!open && from >= 0) { out.push([from, s]); from = -1; } }
  all.set(key, out);
  return out;
}

export type CarKind = 'hatch' | 'sedan' | 'suv' | 'taxi' | 'cab' | 'auto' | 'van' | 'bus' | 'truck' | 'scooter' | 'bicycle';
export type Car = { /** The same car always has the same number. */ id: number; kind: CarKind; colour: number; x: number; y: number; z: number; yaw: number; run: number; steer: number; braking: boolean; /** Street and stretch, for a bus: which line it is and which way it goes. */ axis: 0 | 1; line: number; dir: 1 | -1; standing: boolean; /** Seconds until it moves on, while standing. */ wait: number };
export const newCar = (): Car => ({ id: 0, kind: 'hatch', colour: 0, x: 0, y: ROAD, z: 0, yaw: 0, run: 0, steer: 0, braking: false, axis: 0, line: 0, dir: 1, standing: false, wait: 0 });

/** Lanes on one side of a street, as metres from its middle. People drive on the left. */
export const lanesOf = (l: Line): readonly number[] => (l.avenue ? [2.6, 6] : [1.9]);
/** From 0 to 1: pulls away, rolls, and brakes. */
const drive = (u: number): number => { const a = 0.24, v = 1 / (1 - a); return u <= 0 ? 0 : u >= 1 ? 1 : u < a ? (v * u * u) / (2 * a) : u > 1 - a ? 1 - (v * (1 - u) * (1 - u)) / (2 * a) : v * (u - a / 2); };
/** Fewer cars in the small hours. */
const flow = (hour: number): number => (hour < 5 ? 0.22 : hour < 7 ? 0.22 + 0.2 * (hour - 5) : hour < 21 ? 0.68 : hour < 24 ? 0.68 - 0.14 * (hour - 21) : 0.3);

/** Where a car stops before the crossing `s`, coming from the side `dir` points away from. */
const stopAt = (across: Line, dir: 1 | -1, slot: number): number => across.at - dir * (across.half + 5 + slot * GAP);

/** Puts one car where it is. A row of cars stands between two crossings, or is on its way to the next pair. */
function place(p: Plan, c: Car, axis: 0 | 1, k: number, s0: number, s1: number, row: number, lane: number, slot: number, into: number, dir: 1 | -1, s: number, roll: number, bus: boolean, at: P, radius: number): boolean {
  const { city } = p, line = (axis ? p.zs : p.xs)[k]!, cross = axis ? p.xs : p.zs, N = s1 - s0, loop = 2 * N, m = dir === 1 ? s - s0 : loop - 1 - (s - s0), next = (m + 1) % loop, turnBack = (dir === 1 && next === N) || (dir === -1 && next === 0);
  const u = (into - FIRST - slot * 0.75) / (GREEN - 1.6), g = drive(u), off = lanesOf(line)[lane]!;
  const from = stopAt(cross[dir === 1 ? s + 1 : s]!, dir, slot);
  let along: number, side = -dir * off, heading = dir === 1 ? 0 : Math.PI, steer = 0;
  if (!turnBack) { const to = stopAt(cross[dir === 1 ? s + 2 : s - 1]!, dir, slot); along = from + (to - from) * g; } else {
    // At the end of the street: around, and back on the other side.
    const back = -dir as 1 | -1, to = stopAt(cross[dir === 1 ? s : s + 1]!, back, slot), end = from + dir * (2 + slot * GAP), arc = Math.PI * off, long = Math.abs(end - from) + arc + Math.abs(to - end), d = g * long, a = Math.abs(end - from);
    if (d < a) along = from + dir * d; else if (d < a + arc) { const w = (d - a) / off; along = end + dir * Math.sin(w) * off; side = -dir * off * Math.cos(w); heading += axis ? w : -w; steer = -0.5; } else { along = end - dir * (d - a - arc); side = dir * off; heading += Math.PI; }
  }
  // `heading` 0 is along growing numbers of the street's own direction.
  if (axis) { c.x = along; c.z = line.at + side; c.yaw = Math.PI / 2 - heading; } else { c.z = along; c.x = line.at - side; c.yaw = heading; }
  if (Math.hypot(c.x - at.x, c.z - at.z) > radius) return false;
  const kind = dice(city.seed, k * 512 + s0, row, 64 + lane * 8 + slot);
  c.kind = bus ? 'bus' : kind < 0.2 ? 'hatch' : kind < 0.36 ? 'sedan' : kind < 0.48 ? 'suv' : kind < 0.6 ? city.taxi : kind < 0.72 ? 'auto' : kind < 0.78 ? 'van' : kind < 0.82 ? 'truck' : kind < 0.95 ? 'scooter' : line.avenue ? 'scooter' : 'bicycle';
  c.id = ((axis * 64 + k) * 64 + (s0 & 63)) * 1024 + row * 8 + lane * 4 + slot; c.colour = Math.floor(roll * 1e6); c.y = ROAD; c.run = along * (heading > 1 ? -1 : 1); c.steer = steer; c.braking = (g > 0.8 && g < 1) || g === 0 || g >= 1;
  c.axis = axis; c.line = k; c.dir = dir; c.standing = u <= 0 || u >= 1; c.wait = u <= 0 ? FIRST + slot * 0.75 - into : u >= 1 ? ROUND - into + FIRST + slot * 0.75 : 0;
  if (c.kind === 'bicycle' || c.kind === 'scooter') { const lean = (slot % 2 ? 1 : -1) * 0.5; if (axis) c.z += lean; else c.x += lean; }
  return true;
}
/** Where a certain bus is, by its number. `now` in seconds, as everywhere on the streets. */
export function busAt(p: Plan, id: number, now: number, c: Car = newCar()): Car | null {
  const slot = id & 3, lane = (id >> 2) & 1, row = (id >> 3) & 127, top = Math.floor(id / 1024), s0 = top & 63, k = (top >> 6) & 63, axis = (top >> 12) as 0 | 1, line = (axis ? p.zs : p.xs)[k], run = line && stretchesOf(p, axis, k).find(([a]) => a === s0);
  if (!run) return null;
  const N = run[1] - s0, loop = 2 * N, t = now / ROUND + (axis ? 0 : 0.5), round = Math.floor(t), m = (row + round) % loop, dir = m < N ? 1 : -1;
  return place(p, c, axis, k, s0, run[1], row, lane, slot, (t - round) * ROUND, dir, dir === 1 ? s0 + m : s0 + loop - 1 - m, 0.5, true, { x: 0, z: 0 }, Infinity) ? c : null;
}

/**
 * Everything on wheels near a point, at a moment. With each green light a row of up to three cars rolls on to the next
 * crossing and waits there. So nobody ever meets in the middle, and nothing has to be sent: it is a sum of the clock.
 */
export function trafficNear(p: Plan, now: number, hour: number, at: P, radius: number, out: Car[]): number {
  let n = 0;
  const busy = flow(hour), { city } = p;
  for (const axis of [0, 1] as const) {
    const lines = axis ? p.zs : p.xs, cross = axis ? p.xs : p.zs, [here, there] = axis ? [at.z, at.x] : [at.x, at.z], t = now / ROUND + (axis ? 0 : 0.5), round = Math.floor(t), into = (t - round) * ROUND;
    for (let k = 0; k < lines.length; k++) {
      const line = lines[k]!;
      if (Math.abs(line.at - here) > radius) continue;
      for (const [s0, s1] of stretchesOf(p, axis, k)) {
        const N = s1 - s0, loop = 2 * N;
        const lo = Math.max(s0, nearestLine(cross, there - radius) - 2), hi = Math.min(s1 - 1, nearestLine(cross, there + radius) + 1);
        for (let s = lo; s <= hi; s++) for (const dir of [1, -1] as const) {
          // Down one side and back up the other: a stretch is a loop of 2N places, and a row moves on by one with each round.
          const m = dir === 1 ? s - s0 : loop - 1 - (s - s0), row = (((m - round) % loop) + loop) % loop;
          const lanes = lanesOf(line);
          for (let lane = 0; lane < lanes.length; lane++) for (let slot = 0; slot < (line.avenue ? 3 : 2); slot++) {
            const roll = dice(city.seed + axis, k * 512 + s0, row, lane * 8 + slot), bus = line.avenue && lane === 1 && slot === 0 && row % 4 === 1 && N > 5;
            if (!bus && roll > busy * (line.avenue ? 1 : 0.62) * (slot === 2 ? 0.7 : 1)) continue;
            const c = (out[n] ??= newCar());
            if (!place(p, c, axis, k, s0, s1, row, lane, slot, into, dir, s, roll, bus, at, radius)) continue;
            n++;
          }
        }
      }
    }
  }
  return n;
}
/** Which way may be crossed on foot now: 1 while east and west drive, so the streets running north and south can be crossed. */
export const walkSign = (now: number): 0 | 1 | null => { const into = ((now / ROUND) % 1) * ROUND; return into < GREEN - 1 ? 1 : into >= ROUND / 2 && into < ROUND / 2 + GREEN - 1 ? 0 : null; };

export type Way = { points: P[]; /** Metres from the start to each point. */ marks: number[]; length: number };
export function wayOf(points: P[]): Way { const marks = [0]; for (let k = 1; k < points.length; k++) marks.push(marks[k - 1]! + Math.hypot(points[k]!.x - points[k - 1]!.x, points[k]!.z - points[k - 1]!.z)); return { points, marks, length: marks.at(-1)! }; }
/** The same way with its corners rounded, so that whatever drives along it steers instead of turning on the spot. */
export function rounded(points: readonly P[], radius: number, step = 1): Way {
  const out: P[] = [points[0]!];
  for (let k = 1; k < points.length - 1; k++) {
    const a = points[k - 1]!, b = points[k]!, c = points[k + 1]!, l1 = Math.hypot(b.x - a.x, b.z - a.z), l2 = Math.hypot(c.x - b.x, c.z - b.z), ux = (b.x - a.x) / l1, uz = (b.z - a.z) / l1, vx = (c.x - b.x) / l2, vz = (c.z - b.z) / l2, turn = Math.acos(Math.min(1, Math.max(-1, ux * vx + uz * vz)));
    if (turn < 0.02) { out.push(b); continue; }
    const cut = Math.min(radius * Math.tan(turn / 2), l1 * 0.48, l2 * 0.48), r = cut / Math.tan(turn / 2), side = Math.sign(ux * vz - uz * vx), cx = b.x - ux * cut - uz * r * side, cz = b.z - uz * cut + ux * r * side, n = Math.max(3, Math.ceil((r * turn) / step)), from = Math.atan2(b.z - uz * cut - cz, b.x - ux * cut - cx);
    for (let q = 0; q <= n; q++) { const w = from + (side * turn * q) / n; out.push({ x: cx + Math.cos(w) * r, z: cz + Math.sin(w) * r }); }
  }
  out.push(points.at(-1)!);
  return wayOf(out);
}
/** Position and heading after `d` metres. */
export function onWay(w: Way, d: number): { x: number; z: number; yaw: number; bend: number } {
  const { points: q, marks } = w;
  if (q.length < 2) return { ...(q[0] ?? { x: 0, z: 0 }), yaw: 0, bend: 0 };
  const find = (v: number) => { let lo = 1, hi = q.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (marks[m]! < v) lo = m + 1; else hi = m; } return lo; };
  const head = (k: number) => { const a = q[Math.max(0, k - 1)]!, b = q[Math.min(q.length - 1, Math.max(1, k))]!; return Math.atan2(b.x - a.x, b.z - a.z); }, turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  /** The heading glides from the middle of one short stretch to the middle of the next. */
  const yawAt = (v: number) => { const k = find(v), a = marks[k - 1]!, l = marks[k]! - a || 1, f = (v - a) / l, here = head(k), reach = Math.min(1, 1.5 / l); return f < reach / 2 && k > 1 ? here - turn(head(k - 1), here) * (0.5 - f / reach) : f > 1 - reach / 2 && k < q.length - 1 ? here + turn(here, head(k + 1)) * (0.5 - (1 - f) / reach) : here; };
  const u = Math.min(w.length, Math.max(0, d)), k = find(u), a = q[k - 1]!, b = q[k]!, f = (u - marks[k - 1]!) / (marks[k]! - marks[k - 1]! || 1), yaw = yawAt(u);
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, yaw, bend: turn(yaw, yawAt(Math.min(w.length, u + 3))) };
}

/** The shortest way along the streets, on the left side, from the kerb near one point to the kerb near another. */
export function roadRoute(p: Plan, from: P, to: P): Way {
  const NX = p.xs.length, NZ = p.zs.length, enter = (q: P) => {
    // The closest piece of open street.
    let best: { axis: 0 | 1; k: number; s: number; d: number } | null = null;
    for (const axis of [0, 1] as const) { const lines = axis ? p.zs : p.xs, cross = axis ? p.xs : p.zs, [here, there] = axis ? [q.z, q.x] : [q.x, q.z]; for (let k = 0; k < lines.length; k++) for (let s = 0; s < cross.length - 1; s++) { if (Math.abs(lines[k]!.at - here) > (best?.d ?? 400) || !p.segment(axis, k, s)) continue; const a = cross[s]!.at, b = cross[s + 1]!.at, d = Math.hypot(lines[k]!.at - here, Math.max(0, a - there, there - b)); if (!best || d < best.d) best = { axis, k, s, d }; } }
    return best ?? { axis: 1 as const, k: nearestLine(p.zs, 32), s: nearestLine(p.xs, -62), d: 0 };
  };
  const A = enter(from), B = enter(to), node = (i: number, j: number) => i * NZ + j, ends = (e: typeof A): [number, number][] => (e.axis ? [[e.s, e.k], [e.s + 1, e.k]] : [[e.k, e.s], [e.k, e.s + 1]]);
  const spot = (e: typeof A, q: P): P => { const l = (e.axis ? p.zs : p.xs)[e.k]!, cross = e.axis ? p.xs : p.zs, v = Math.min(cross[e.s + 1]!.at - 16, Math.max(cross[e.s]!.at + 16, e.axis ? q.x : q.z)); return e.axis ? { x: v, z: l.at } : { x: l.at, z: v }; };
  const start = spot(A, from), goal = spot(B, to), pos = (i: number, j: number): P => ({ x: p.xs[i]!.at, z: p.zs[j]!.at }), far = (a: P, b: P) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
  let middle: P[] = [start, goal];
  if (A.axis !== B.axis || A.k !== B.k || A.s !== B.s) {
    const cost = new Map<number, number>(), prev = new Map<number, number>(), open: [number, number][] = [];
    for (const [i, j] of ends(A)) { const c = far(start, pos(i, j)); cost.set(node(i, j), c); open.push([c, node(i, j)]); }
    const last = new Map(ends(B).map(([i, j]) => [node(i, j), far(goal, pos(i, j))])); let best = Infinity, found = -1;
    while (open.length) {
      let m = 0; for (let k = 1; k < open.length; k++) if (open[k]![0] < open[m]![0]) m = k;
      const [f, c] = open.splice(m, 1)[0]!; if (f >= best) break;
      const i = Math.floor(c / NZ), j = c % NZ, g = cost.get(c)!; if (last.has(c) && g + last.get(c)! < best) { best = g + last.get(c)!; found = c; }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= NX || b >= NZ || !p.segment(di ? 1 : 0, di ? j : i, di ? Math.min(i, a) : Math.min(j, b))) continue;
        const next = g + far(pos(i, j), pos(a, b)) * ((di ? p.zs[j]! : p.xs[i]!).avenue ? 0.85 : 1) + 6, key = node(a, b);
        if (next < (cost.get(key) ?? Infinity)) { cost.set(key, next); prev.set(key, c); open.push([next + 0.85 * far(pos(a, b), goal), key]); }
      }
    }
    const list: P[] = []; for (let c: number | undefined = found; c !== undefined && c >= 0; c = prev.get(c)) list.unshift(pos(Math.floor(c / NZ), c % NZ));
    middle = [start, ...list, goal];
  }
  // Drop what lies on a straight line, then move everything into the left lane.
  const line = middle.filter((q, k) => { const a = middle[k - 1], b = middle[k + 1]; return !a || !b || Math.abs((q.x - a.x) * (b.z - q.z) - (q.z - a.z) * (b.x - q.x)) > 1; }), out: P[] = [];
  const lane = (a: P, b: P): [number, number] => { const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, [dx, dz] = [(b.x - a.x) / l, (b.z - a.z) / l], w = Math.abs(dx) > 0.5 ? p.zs[nearestLine(p.zs, a.z)]! : p.xs[nearestLine(p.xs, a.x)]!, o = lanesOf(w)[0]!; return [dz * o, -dx * o]; };
  line.forEach((q, k) => { const a = line[k - 1], b = line[k + 1], [ix, iz] = a ? lane(a, q) : [0, 0], [ox, oz] = b ? lane(q, b) : [0, 0]; out.push({ x: q.x + (a && b ? ix + ox : ix || ox), z: q.z + (a && b ? iz + oz : iz || oz) }); });
  return rounded(out, 7);
}
export const DRIVE_SPEED = 15;
/** How far along the way after `t` seconds: a gentle start, steady driving, a gentle stop. */
export function driven(length: number, t: number, speed = DRIVE_SPEED): number {
  const a = 2.6, ramp = Math.min(speed / a, Math.sqrt(length / a)), v = a * ramp, total = length / v + ramp;
  if (t <= 0) return 0; if (t >= total) return length;
  return t < ramp ? 0.5 * a * t * t : t > total - ramp ? length - 0.5 * a * (total - t) ** 2 : v * (t - ramp / 2);
}
export const driveSeconds = (length: number, speed = DRIVE_SPEED): number => { const a = 2.6, ramp = Math.min(speed / a, Math.sqrt(length / a)); return length / (a * ramp) + ramp; };
/** The pavement beside a place on a street, for whoever gets out on the left. */
export function kerbBeside(p: Plan, q: { x: number; z: number; yaw: number }): { x: number; z: number; yaw: number } {
  const along = Math.abs(Math.sin(q.yaw)) > 0.7, line = along ? p.zs[nearestLine(p.zs, q.z)]! : p.xs[nearestLine(p.xs, q.x)]!, [lx, lz] = [Math.cos(q.yaw), -Math.sin(q.yaw)], off = line.half + 1.5;
  return along ? { x: q.x, z: line.at + Math.sign(lz) * off, yaw: q.yaw } : { x: line.at + Math.sign(lx) * off, z: q.z, yaw: q.yaw };
}
