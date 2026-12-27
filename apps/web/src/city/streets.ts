import { MODELS, beast, beastsNear, isModel, newCar, outline, peopleNear, planeInSky, someone, trafficNear, type Beast, type Car, type Plan, type Solid, type Someone } from '@s2t/shared/city';
import * as THREE from 'three';
import type { Quality } from '../quality';
import { Animals, type Animal } from './life/animals';
import { CAST, Crowd, type Act, type Figure, type Role } from './life/crowd';
import { VEHICLES, Vehicles, type Vehicle, type VehicleKind } from './life/vehicles';

type P = { x: number; z: number };
const PEOPLE: Record<Quality, [count: number, reach: number]> = { low: [60, 70], medium: [150, 130], high: [230, 190] }, CARS: Record<Quality, [count: number, reach: number]> = { low: [36, 190], medium: [90, 420], high: [130, 640] };
const PAINT = [0xf2f1ec, 0xe9e7e0, 0xc9ccce, 0x9aa0a4, 0x5b6166, 0x2c3034, 0x7d2a27, 0xa63a2f, 0x23415f, 0x3f6d8c, 0x5c7a5a, 0xb48a4a, 0x6a4a3a, 0xd7c9a8] as const, TWO = [0x8c2f2b, 0x24455f, 0x2b2f33, 0xd9d5c9, 0x4c7a6d, 0xc58a2c] as const;
const colourOf = (c: Car): number => (c.kind === 'taxi' ? 0xf2b719 : c.kind === 'auto' ? 0x2f7d4a : c.kind === 'cab' ? 0xf4f2ec : c.kind === 'bus' ? [0xc23a2b, 0x2f6fa3, 0x3c8a5a][Math.abs(c.id >> 10) % 3]! : c.kind === 'truck' ? [0xc4662d, 0x2f6c8c, 0x8a8f3a][Math.abs(c.colour) % 3]! : (c.kind === 'scooter' || c.kind === 'bicycle' ? TWO : PAINT)[Math.abs(c.colour) % (c.kind === 'scooter' || c.kind === 'bicycle' ? TWO : PAINT).length]!);
const OF: Partial<Record<Role, number[]>> = {}; CAST.forEach((c, i) => { (OF[c.role] ??= []).push(i); });
const castOf = (role: Role, who: number): number => { const list = OF[role] ?? OF.street!; return list[Math.min(list.length - 1, Math.floor(who * list.length))]!; };
const smooth = (a: number, b: number, v: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const nobody = (): Figure => ({ who: 0, act: 'stand', x: 0, y: 0, z: 0, yaw: 0, t: 0, size: 1 }), nothing = (): Vehicle => ({ kind: 'hatch', colour: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, run: 0, steer: 0, braking: false });

/** The vehicles of the two of us, and those that only stand there. `inside` is drawn as a cabin instead, `quiet` has nobody in it but us, `mine` I am in, `driven` one of us steers. */
export type Ours = Vehicle & { inside: boolean; quiet?: boolean; mine?: boolean; driven?: boolean; model?: string };
/** Two in five seats of a bus are taken, always by the same people. */
const taken = (h: number, i: number): boolean => ((h >>> (i % 23)) + i * 7) % 5 < 2;

/** Everybody and everything that lives in the streets by itself, drawn around one place. It is a sum of the clock, so both of us see the same. */
export class Streets {
  readonly group = new THREE.Group(); private crowd: Crowd | null = null; private animals: Animals | null = null; readonly vehicles = new Vehicles(); private gone = false;
  private some: Someone[]; private figures: Figure[]; private cars: Car[]; private list: Vehicle[]; private beasts: Beast[] = Array.from({ length: 70 }, beast);
  private habit = new Map<number, { act: Act; t: number; was: Act; wasT: number; since: number; aside: number; seen: number }>(); private giving = new Map<number, { aside: number; back: number; seen: number; queue?: boolean }>();
  private mine = nothing(); private frame = 0; /** How many cars and people are close, for the ear. */ readonly near = { cars: 0, carAt: { x: 0, z: 0 }, people: 0, birds: 0 };
  /** What moves about can be bumped into, and so can those who stay at their place. */
  readonly solids: Solid[] = [];
  readonly ready: Promise<void>;
  constructor(private quality: Quality) {
    this.some = Array.from({ length: PEOPLE[quality][0] }, someone); this.figures = Array.from({ length: PEOPLE[quality][0] + 70 }, nobody); this.cars = Array.from({ length: CARS[quality][0] }, newCar); this.list = Array.from({ length: CARS[quality][0] + 4 }, nothing);
    this.group.add(this.vehicles.group);
    this.ready = Promise.all([Crowd.load().then((c) => { if (this.gone) { c.dispose(); return; } this.crowd = c; this.group.add(c.group); }), Animals.load().then((a) => { if (this.gone) { a.dispose(); return; } this.animals = a; this.group.add(a.group); }), this.vehicles.ready]).then(() => undefined, (e: unknown) => { console.error('city: the streets stay empty', e); });
  }
  /** `ours` are the vehicles of the two of us, `inside` the kind one sits in and which is drawn as a cabin instead. `walkers` are those people step aside for. */
  update(plan: Plan, o: { now: number; hour: number; rain: number; night: number; at: P & { y: number }; camera: THREE.PerspectiveCamera; dt: number; walkers: readonly P[]; ours: readonly Ours[]; /** Where I am, and whether I am at the wheel: then nobody drives or walks through me. */ me: P & { y: number; yaw: number; driving: boolean }; seats: readonly P[]; /** The bus one sits in, which is drawn from the inside instead. */ hide: number }): void {
    const { now, hour, rain, at, camera, dt } = o, { quality } = this, high = Math.max(0, at.y - 30), far = Math.max(0, 1 - high / 500), f = ++this.frame; this.solids.length = 0;
    const n = trafficNear(plan, now, hour, at, CARS[quality][1] + Math.min(400, high * 1.6), this.cars); let v = 0, p = 0; this.near.cars = 0; let best = 1e9;
    for (let k = 0; k < n; k++) {
      const c = this.cars[k]!, give = this.yield(c, o.ours, dt, f); if (!give) continue; const own = c.id === o.hide, l = own ? this.mine : this.slot(v++), sin = Math.sin(c.yaw), cos = Math.cos(c.yaw), kind = c.kind as VehicleKind;
      l.kind = kind; l.colour = colourOf(c); l.x = c.x + cos * give.aside - sin * give.back; l.y = c.y; l.z = c.z - sin * give.aside - cos * give.back; l.yaw = c.yaw; l.pitch = l.roll = 0; l.run = c.run - give.back; l.steer = c.steer; l.braking = c.braking || give.back > 0.3; l.id = c.id;
      const d = Math.hypot(l.x - at.x, l.z - at.z); if (d < 34) { this.near.cars++; if (d < best && !c.standing) { best = d; this.near.carAt.x = l.x; this.near.carAt.z = l.z; } }
      if (own) continue; if (o.me.y < 3 && Math.hypot(l.x - o.me.x, l.z - o.me.z) < 16 && !(o.me.driving && !c.standing && Math.cos(c.yaw - o.me.yaw) < 0.3)) this.solid(l); if (d < 70 + high) p = this.crew(l, k, d, p, c.kind);
    }
    for (const r of o.ours) { if (!r.inside) { Object.assign(this.slot(v++), nothingOff, r); if (r.kind !== 'jet' && !r.mine && o.me.y < 3 && Math.hypot(r.x - o.me.x, r.z - o.me.z) < 16) this.solid(r); } if (r.kind !== 'jet' && !r.inside && !r.quiet) p = this.crew(r, 9000, Math.hypot(r.x - at.x, r.z - at.z), p, r.kind); }
    const jet = planeInSky(plan.city.id, now); if (jet) Object.assign(this.slot(v++), nothingOff, { kind: 'jet', colour: 0xb5533c, x: jet.x, y: jet.y, z: jet.z, yaw: jet.yaw, pitch: jet.pitch, roll: jet.roll, run: 0 });
    this.vehicles.draw(this.list, v, camera, o.night);

    const reach = PEOPLE[quality][1], m = far > 0 && at.y < 220 ? peopleNear(plan, now, hour, rain, at, reach + high * 0.5, this.some) : 0; this.near.people = 0;
    for (let k = 0; k < m && p < this.figures.length; k++) {
      const s = this.some[k]!; if (s.fixed && o.seats.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < 0.45)) continue; // that is our place
      if (o.me.driving && Math.hypot(s.x - o.me.x, s.z - o.me.z) < 3) { const dx = s.x - o.me.x, dz = s.z - o.me.z, sin = Math.sin(o.me.yaw), cos = Math.cos(o.me.yaw); if (Math.abs(dx * cos - dz * sin) < 1.1 && Math.abs(dx * sin + dz * cos) < 2.6) continue; }
      const g = this.figures[p++]!, h = this.manners(s, o.walkers, now, dt, f), left = Math.max(0, 1 - (now - h.since) / 0.4); g.who = castOf(s.role, s.who); g.act = s.act; g.x = s.x + Math.cos(s.yaw) * h.aside; g.y = s.y; g.z = s.z - Math.sin(s.yaw) * h.aside; g.yaw = s.yaw; g.t = s.t; g.size = s.size;
      if (left > 0) { g.was = h.was; g.wasT = h.wasT; g.left = left; } else g.left = 0;
      const d = Math.hypot(s.x - at.x, s.z - at.z); if (d < 16) this.near.people++; if (s.fixed && d < 4 && Math.abs(s.y) < 0.5) this.solids.push({ x0: s.x - 0.14, x1: s.x + 0.14, z0: s.z - 0.14, z1: s.z + 0.14, y0: s.y, y1: s.y + 1.7 });
    }
    this.crowd?.draw(this.figures, p, camera);
    const b = beastsNear(plan, now, hour, at, 90, this.beasts); this.near.birds = 0; for (let k = 0; k < b; k++) if (this.beasts[k]!.kind === 'bird' || this.beasts[k]!.kind === 'pigeon') this.near.birds++; this.animals?.draw(this.beasts as Animal[], b, camera);
    if (f % 600 === 0) { for (const [id, h] of this.habit) if (f - h.seen > 300) this.habit.delete(id); for (const [id, g] of this.giving) if (f - g.seen > 300) this.giving.delete(id); }
  }
  /** Busy crossings need more room than quiet ones, so the list grows. */
  private slot(k: number): Vehicle { return (this.list[k] ??= nothing()); }
  private solid(l: Vehicle & { model?: string }): void { if (l.model && isModel(l.model)) { const m = MODELS[l.model], w = m.half[0]; for (const d of outline(m)) { const x = l.x + Math.sin(l.yaw) * d, z = l.z + Math.cos(l.yaw) * d; this.solids.push({ x0: x - w, x1: x + w, z0: z - w, z1: z + w, y0: -1, y1: m.small ? 1.1 : 1.6 }); } return; } const s = VEHICLES[l.kind], a = Math.abs(Math.sin(l.yaw)), b = Math.abs(Math.cos(l.yaw)), x = (s.length * a + s.width * b) / 2, z = (s.length * b + s.width * a) / 2; this.solids.push({ x0: l.x - x, x1: l.x + x, z0: l.z - z, z1: l.z + z, y0: -1, y1: s.height }); }
  /** Whoever drives, and in a bus those who ride along. */
  private crew(l: Vehicle, k: number, d: number, p: number, kind: VehicleKind): number {
    const { seats } = VEHICLES[kind], sin = Math.sin(l.yaw), cos = Math.cos(l.yaw), h = Math.abs((l.id ?? k) * 2654435761) >>> 0;
    const put = (i: number, act: Act, role: Role, who: number, t: number) => { if (p >= this.figures.length) return; const [x, y, z] = seats[i]!, g = this.figures[p++]!; g.who = castOf(role, who); g.act = act; g.x = l.x + x * cos + z * sin; g.y = l.y + y; g.z = l.z - x * sin + z * cos; g.yaw = l.yaw; g.t = t; g.size = 1; g.left = 0; };
    put(0, kind === 'scooter' || kind === 'auto' ? 'ride' : kind === 'bicycle' ? 'cycle' : 'drive', kind === 'truck' ? 'worker' : 'street', (h % 97) / 97, kind === 'bicycle' ? l.run : (h % 40) / 4);
    if ((kind === 'bus' || kind === 'coach') && d < 45) for (let i = 1; i < seats.length; i++) if (taken(h, i)) put(i, 'sit', 'street', ((h + i * 37) % 89) / 89, i * 1.7 + performance.now() / 1000);
    return p;
  }
  /** Those who ride with us, as seen from inside: worked out in the frame of the vehicle, which stands still for them. `camera` is ours in that frame. */
  aboard(kind: VehicleKind, id: number, ours: readonly number[], camera: THREE.PerspectiveCamera): THREE.Object3D | null {
    if (!this.crowd) return null; const { seats } = VEHICLES[kind], h = Math.abs(id * 2654435761) >>> 0, now = performance.now() / 1000; let n = 0;
    const put = (i: number, act: Act, role: Role, who: number, t: number) => { const [x, y, z] = seats[i]!, g = (this.beside[n++] ??= nobody()); g.who = castOf(role, who); g.act = act; g.x = x; g.y = y; g.z = z; g.yaw = 0; g.t = t; g.size = 1; g.left = 0; };
    if (kind !== 'jet') put(0, kind === 'auto' ? 'ride' : 'drive', 'street', (h % 97) / 97, (h % 40) / 4);
    if (seats.length > 8) for (let i = 1; i < seats.length; i++) if (!ours.includes(i) && (kind === 'jet' ? !taken(h, i) : taken(h, i))) put(i, 'sit', 'street', ((h + i * 37) % 89) / 89, i * 1.7 + now);
    this.crowd.draw(this.beside, n, camera); return this.crowd.group;
  }
  private beside: Figure[] = [];
  /** Makes way for the car that one of us sits in: to the side on its own street, and a wait before the crossing. Null for a car that would be inside ours. */
  private yield(c: Car, ours: readonly Ours[], dt: number, f: number): { aside: number; back: number } | null {
    let g = this.giving.get(c.id), aside = 0, back = 0;
    for (const r of ours) {
      if (r.kind === 'jet' || r.quiet && !r.driven) continue; const dx = c.x - r.x, dz = c.z - r.z, far = Math.hypot(dx, dz); if (far > 75) continue;
      const along = Math.abs(Math.cos(c.yaw - r.yaw)) > 0.7, sin = Math.sin(r.yaw), cos = Math.cos(r.yaw), ahead = dx * sin + dz * cos, off = dx * cos - dz * sin;
      if (r.driven) { // somebody drives here who may stop anywhere: those behind wait, and nobody ends up inside
        const long = (VEHICLES[c.kind as VehicleKind].length + VEHICLES[r.kind].length) / 2, wide = (VEHICLES[c.kind as VehicleKind].width + VEHICLES[r.kind].width) / 2, same = Math.cos(c.yaw - r.yaw) > 0.7;
        if (same && Math.abs(off) < wide + 0.5) { if (!g) this.giving.set(c.id, (g = { aside: 0, back: 0, seen: f })); if (ahead < -long * 0.7) g.queue = true; else if (ahead > 42) g.queue = false; if (g.queue && ahead + long + 2.4 > 0) back = Math.max(back, ahead + long + 2.4); }
        const a = (ahead * (along ? 1 : 0)) - (along ? (g?.back ?? 0) * Math.sign(Math.cos(c.yaw - r.yaw)) : 0); if (along ? Math.abs(a) < long * 0.94 && Math.abs(off) < wide * 0.92 : Math.abs(ahead) < 2.2 && Math.abs(off) < long) return null;
      }
      if (along) { if (Math.abs(off) < 9) { aside = Math.max(aside, 0.95 * (1 - smooth(26, 50, Math.abs(ahead)))); if (Math.cos(c.yaw - r.yaw) > 0 && Math.abs(off - 0.4) < 1.9 && Math.abs(ahead) < 4 && !r.driven && VEHICLES[c.kind as VehicleKind].width > 1.2 && (g?.aside ?? 0) < 0.4) return null; } }
      else { const s = Math.sin(c.yaw), z = Math.cos(c.yaw), to = -(dx * s + dz * z), cross = Math.abs(ahead); // metres until its way meets ours, and ours until it meets its
        const len = VEHICLES[c.kind as VehicleKind].length / 2, b = g?.back ?? 0; if (ahead > -7 && cross < 46 && to + b > 9 + len * 0.2) back = Math.max(back, Math.max(0, 10.5 + len - to)); }
    }
    if (!g) { if (!aside && !back) return NONE; this.giving.set(c.id, (g = { aside: 0, back: 0, seen: f })); }
    g.seen = f; g.aside += (aside - g.aside) * (1 - Math.exp(-2.4 * dt)); g.back += Math.max(-7 * dt, Math.min(16 * dt, back - g.back)); if (!aside && !back && !g.queue && g.aside < 0.01 && g.back < 0.01) this.giving.delete(c.id);
    return g;
  }
  /** One act melts into the next, and somebody in the way is walked around. */
  private manners(s: Someone, walkers: readonly P[], now: number, dt: number, f: number) {
    let h = this.habit.get(s.id); if (!h) this.habit.set(s.id, (h = { act: s.act, t: s.t, was: s.act, wasT: s.t, since: -9, aside: 0, seen: f }));
    if (h.act !== s.act) { h.was = h.act; h.wasT = h.t; h.act = s.act; h.since = now; } h.t = s.t; h.seen = f;
    let want = 0; if (!s.fixed && (s.act === 'walk' || s.act === 'jog')) for (const w of walkers) { const dx = w.x - s.x, dz = w.z - s.z, ahead = dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw), off = dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw), k = 1 - smooth(0.9, 2.6, Math.abs(ahead)); if (k > 0 && Math.abs(off) < 0.85) want = (off - (off > h.aside ? 1 : -1) * 0.85) * k; }
    h.aside += (want - h.aside) * (1 - Math.exp(-7 * dt)); return h;
  }
  dispose(): void { this.gone = true; this.crowd?.dispose(); this.animals?.dispose(); this.vehicles.dispose(); this.group.removeFromParent(); }
}
const NONE = { aside: 0, back: 0 }, nothingOff: Partial<Vehicle> = { pitch: 0, roll: 0, steer: 0, braking: false, off: false, id: undefined };
