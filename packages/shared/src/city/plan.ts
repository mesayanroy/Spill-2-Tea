import { CITIES, type AreaKind, type City, type CityId, type LandmarkKind } from './cities';
import { CAMPUSES, DECK, NAMES, placeKind, type PlaceKind } from './kinds';
import { dice, mix, pick, rolls, swell, type Roll } from './rand';

/** Heights: pavements and plots lie at zero, as the floor of our house does. The carriageway is a kerb lower. */
export const PAVE = 0, ROAD = -0.14;
/** Height of a ground floor with shops, and how deep a shop goes. */
export const SHOP_H = 3.9, SHOP_D = 8.4;
/** Our plot with its garden wall, and the gate in the south wall. */
export const HOME_PLOT = { x0: -4.15, z0: -4.15, x1: 48.15, z1: 25.65 } as const, GATE = { x: 41, z: 25.5, half: 1.7 } as const;

export type Rect = { x0: number; z0: number; x1: number; z1: number };
/** A street. It runs along its own direction at `at`; `half` is half the carriageway, `walk` the pavement on each side. */
export type Line = { at: number; half: number; walk: number; avenue: boolean };
/** Which way something looks: 0 south (+z), 1 east (+x), 2 north, 3 west. */
export type Front = 0 | 1 | 2 | 3;
export const FACE = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const, YAW = [0, Math.PI / 2, Math.PI, -Math.PI / 2] as const;

export const STYLES = ['plaster', 'old', 'glass', 'strip', 'brick', 'house', 'concrete', 'podium', 'white', 'shed', 'stone', 'plain'] as const;
export type Style = (typeof STYLES)[number];
/** `box` stands upright, `hip` is a tiled roof with four slopes, `dome` and `drum` are round. */
export type Shape = 'box' | 'hip' | 'dome' | 'drum';
export type Part = Rect & { y0: number; y1: number; shape: Shape; style: Style; /** Colours as 0xrrggbb. */ paint: number; trim: number; seed: number; /** Height of one floor. */ floor: number; front: Front;
  /** Stands in for the shops of the ground floor, for as long as these are too far away to be built. */ filler?: boolean };
export type Unit = { id: string; kind: PlaceKind; name: string; front: Front; /** The room, walls not included. */ room: Rect; /** The middle of the doorway, on the edge of the pavement. */ door: { x: number; z: number }; height: number; trim: number };
export type BuildingKind = 'house' | 'flats' | 'row' | 'office' | 'tower' | 'shed' | 'campus' | 'home';
export type Building = { id: string; kind: BuildingKind; lot: Rect; front: Front; floors: number; top: number; floor: number; parts: Part[]; units: Unit[]; walled: boolean; paint: number; trim: number; seed: number; old: boolean; /** A place that has the building to itself. */ place?: PlaceKind };
export type Use = 'towers' | 'offices' | 'market' | 'flats' | 'homes' | 'works' | 'green' | 'campus' | 'fields' | AreaKind;
export type Block = Rect & { i: number; j: number; use: Use; area: Area | null; /** Streets on its south, east, north and west side. */ sides: readonly [Line, Line, Line, Line]; buildings: Building[]; name: string };
export type Area = Rect & { kind: AreaKind; name: string; i0: number; i1: number; j0: number; j1: number };
export type Segment = 'open' | 'bridge' | null;
/** A monument: the middle of it, and how much room it takes. */
export type Mark = { kind: LandmarkKind; name: string; line: string; x: number; z: number; r: number; /** Where one stands to see it. */ view: { x: number; z: number } };
/** Steps down to the river, with or without temples around them. */
export const isGhat = (k: LandmarkKind): boolean => k === 'ghats' || k === 'holy_ghat';
/** How far the great buildings reach from their middle. The rest get 46 metres. */
const VIEW_FROM: Record<LandmarkKind, number> = { marble_hall: 40, river_bridge: 0, clock_tower: 16, ghats: 0, rope_bridge: 0, state_house: 32, four_towers: 20, glass_house: 27, holy_ghat: 0, hill_temple: 36, tiered_temple: 24, forest_institute: 40, palace: 32, lake_statue: 0, fort: 52 };
const REACH: Partial<Record<LandmarkKind, number>> = { forest_institute: 72, palace: 50, fort: 62, lake_statue: 14, tiered_temple: 40, hill_temple: 42 };

const hex = (c: string) => parseInt(c.slice(1), 16);
const STREET = { half: 4.2, walk: 2.8, avenue: false }, AVENUE = { half: 9.5, walk: 4.6, avenue: true };
/** The two streets next to our house in each direction, which every city has. */
const X_FIXED = [-62, 96] as const, Z_FIXED = [-49.35, 32.65] as const;

function lines(city: City, axis: 0 | 1): Line[] {
  const { half, seed } = city, pitch = axis ? 98 : 136, fixed = [...(axis ? Z_FIXED : X_FIXED)];
  const banks = axis ? [] : city.areas.filter((a) => a.kind === 'river').flatMap((a) => [a.x0, a.x1]);
  const musts = [-half, ...banks, ...fixed, half].sort((a, b) => a - b), at: { at: number; avenue: boolean }[] = [];
  musts.forEach((m, k) => {
    at.push({ at: m, avenue: banks.includes(m) || Math.abs(m) === half || (axis === 0 && m === 96) });
    const next = musts[k + 1];
    if (next === undefined || (banks.includes(m) && banks.includes(next)) || (m === fixed[0] && next === fixed[1])) return;
    const n = Math.max(1, Math.round((next - m) / pitch));
    for (let q = 1; q < n; q++) at.push({ at: m + ((next - m) * (q + (dice(seed, axis, k, q) - 0.5) * 0.34)) / n, avenue: false });
  });
  const zero = at.findIndex((l) => l.at === fixed[1]) + (axis ? 2 : 0);
  return at.map((l, k) => {
    const near = [at[k - 1], at[k + 1]].some((o) => o?.avenue), avenue = l.avenue || (!near && (k - zero) % 4 === 0);
    return { at: l.at, ...(avenue ? AVENUE : STREET) };
  });
}
const nearest = (list: readonly Line[], v: number): number => { let best = 0; for (let k = 1; k < list.length; k++) if (Math.abs(list[k]!.at - v) < Math.abs(list[best]!.at - v)) best = k; return best; };
/** Index of the last line at or before `v`. */
export function lineBefore(list: readonly Line[], v: number): number {
  let lo = 0, hi = list.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (list[m]!.at <= v) lo = m; else hi = m - 1; }
  return lo;
}

/** The next kind of shop in the order that is not too wide for what is left of the street front. */
function fits(from: number, room: number): PlaceKind { for (let k = 0; k < DECK.length; k++) { const d = DECK[(from + k) % DECK.length]!; if (placeKind(d).width <= room + 0.2) return d; } return 'flowers'; }

/** Turns measures along a street front (`u` from one end, `v` into the plot) into a rectangle on the map. */
export function onLot(r: Rect, front: Front, u0: number, v0: number, u1: number, v1: number): Rect {
  switch (front) {
    case 0: return { x0: r.x0 + u0, x1: r.x0 + u1, z0: r.z1 - v1, z1: r.z1 - v0 };
    case 2: return { x0: r.x1 - u1, x1: r.x1 - u0, z0: r.z0 + v0, z1: r.z0 + v1 };
    case 1: return { x0: r.x1 - v1, x1: r.x1 - v0, z0: r.z1 - u1, z1: r.z1 - u0 };
    case 3: return { x0: r.x0 + v0, x1: r.x0 + v1, z0: r.z0 + u0, z1: r.z0 + u1 };
  }
}
export const frontWidth = (r: Rect, f: Front): number => (f % 2 ? r.z1 - r.z0 : r.x1 - r.x0);
export const depth = (r: Rect, f: Front): number => (f % 2 ? r.x1 - r.x0 : r.z1 - r.z0);

export class Plan {
  readonly city: City; readonly xs: readonly Line[]; readonly zs: readonly Line[]; readonly areas: readonly Area[];
  private blocks = new Map<number, Block>();
  private campus = new Map<number, PlaceKind>();
  private bridges = new Set<number>();
  private squares = new Set<number>();
  readonly marks: readonly Mark[];
  /** The block with our house, or in other cities the one in the same place. */
  readonly centre: { i: number; j: number };
  constructor(id: CityId) {
    const c = (this.city = CITIES[id]);
    this.xs = lines(c, 0); this.zs = lines(c, 1);
    this.centre = { i: nearest(this.xs, X_FIXED[0]), j: nearest(this.zs, Z_FIXED[0]) };
    this.areas = c.areas.map((a) => {
      const [i0, i1, j0, j1] = [nearest(this.xs, a.x0), nearest(this.xs, a.x1), nearest(this.zs, a.z0), nearest(this.zs, a.z1)], l = this.xs[i0]!, r = this.xs[i1]!, t = this.zs[j0]!, b = this.zs[j1]!;
      return { kind: a.kind, name: a.name, i0, i1, j0, j1, x0: l.at + l.half + l.walk, x1: r.at - r.half - r.walk, z0: t.at + t.half + t.walk, z1: b.at - b.half - b.walk };
    });
    if (this.areas.some((a) => a.kind === 'river')) {
      const all = this.zs.map((l, k) => k).filter((k) => this.zs[k]!.avenue && Math.abs(this.zs[k]!.at) < c.half * 0.85), mark = c.landmarks.find((l) => l.kind === 'river_bridge');
      for (const k of all.filter((_, n) => n % 3 === 1)) this.bridges.add(k);
      if (mark) { const k = all.sort((a, b) => Math.abs(this.zs[a]!.at - mark.z) - Math.abs(this.zs[b]!.at - mark.z))[0]!; this.bridges.add(k); }
    }
    // Monuments that do not stand in a park or on the river get a square of their own.
    const river = this.areas.find((a) => a.kind === 'river');
    this.marks = c.landmarks.map((l): Omit<Mark, 'view'> => {
      if (river && (l.kind === 'river_bridge' || l.kind === 'rope_bridge')) { const at = [...this.bridges].map((k) => this.zs[k]!.at).sort((a, b) => Math.abs(a - l.z) - Math.abs(b - l.z))[0] ?? l.z, j = nearest(this.zs, l.z); return { ...l, x: (river.x0 + river.x1) / 2, z: l.kind === 'river_bridge' ? at : (this.zs[j]!.at + this.zs[j + 1]!.at) / 2, r: (river.x1 - river.x0) / 2 }; }
      if (river && isGhat(l.kind)) { const j = lineBefore(this.zs, l.z); return { ...l, x: river.x1, z: (this.zs[j]!.at + this.zs[j + 1]!.at) / 2, r: (this.zs[j + 1]!.at - this.zs[j]!.at) / 2 - 12 }; }
      if (l.kind === 'lake_statue') return { ...l, r: REACH[l.kind]! };
      const [i, j] = this.at(l.x, l.z); let best = [i, j] as [number, number];
      if (!this.areaAt(i, j)) { if (i === this.centre.i && j === this.centre.j) best = [i + 1, j]; this.squares.add(this.key(best[0], best[1])); }
      const [bi, bj] = best; return { ...l, x: (this.xs[bi]!.at + this.xs[bi + 1]!.at) / 2, z: (this.zs[bj]!.at + this.zs[bj + 1]!.at) / 2, r: REACH[l.kind] ?? 46 };
    }).map((m): Mark => {
      const shore = this.areas.find((a) => a.kind === 'lake');
      const view = m.kind === 'river_bridge' || m.kind === 'rope_bridge' ? { x: river!.x1 + 6, z: m.z + 26 } : isGhat(m.kind) ? { x: m.x + 2.2, z: m.z } : m.kind === 'lake_statue' ? { x: (shore?.x1 ?? m.x + 80) + 3, z: m.z } : { x: m.x, z: m.z + VIEW_FROM[m.kind] };
      return { ...m, view };
    });
    for (const m of CAMPUSES) {
      let best = -1, far = Infinity;
      for (let i = 0; i < this.xs.length - 1; i++) for (let j = 0; j < this.zs.length - 1; j++) {
        const key = this.key(i, j), d = Math.hypot((this.xs[i]!.at + this.xs[i + 1]!.at) / 2 - m.x, (this.zs[j]!.at + this.zs[j + 1]!.at) / 2 - m.z);
        if (d < far && !this.areaAt(i, j) && !this.campus.has(key) && !this.squares.has(key) && (i !== this.centre.i || j !== this.centre.j)) { far = d; best = key; }
      }
      this.campus.set(best, m.kind);
    }
  }
  private key = (i: number, j: number): number => i * 1000 + j;
  /** The place that has a block to itself: the hospital, the mall, the coach station. */
  campusFor(kind: PlaceKind): Unit | null { for (const [k, v] of this.campus) if (v === kind) return this.block(Math.floor(k / 1000), k % 1000).buildings[0]?.units[0] ?? null; return null; }
  /** The block with our house. It is there in every city. */
  isHome(b: { i: number; j: number }): boolean { return b.i === this.centre.i && b.j === this.centre.j; }
  areaAt(i: number, j: number): Area | null { return this.areas.find((a) => i >= a.i0 && i < a.i1 && j >= a.j0 && j < a.j1) ?? null; }
  /** Whether there is a street along line `k` between the crossings `s` and `s + 1`. `axis` 0 are the streets at a fixed x. */
  segment(axis: 0 | 1, k: number, s: number): Segment {
    const [across, along] = axis ? [this.zs, this.xs] : [this.xs, this.zs];
    if (s < 0 || k < 0 || k >= across.length || s >= along.length - 1) return null;
    const [a, b] = axis ? [this.areaAt(s, k - 1), this.areaAt(s, k)] : [this.areaAt(k - 1, s), this.areaAt(k, s)];
    if (a?.kind === 'river' || b?.kind === 'river') return axis ? (this.bridges.has(k) ? 'bridge' : null) : 'open';
    return a && a === b ? null : 'open';
  }
  /** The block a point lies in, counted from the middle of the streets around it. */
  at(x: number, z: number): [number, number] { return [Math.min(this.xs.length - 2, lineBefore(this.xs, x)), Math.min(this.zs.length - 2, lineBefore(this.zs, z))]; }
  has = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < this.xs.length - 1 && j < this.zs.length - 1;

  /** How built-up it is around a point: what a block there is used for. */
  private use(i: number, j: number, x: number, z: number): Use {
    const { city } = this, area = this.areaAt(i, j);
    if (area) return area.kind;
    if (this.campus.has(this.key(i, j))) return 'campus';
    if (this.squares.has(this.key(i, j))) return 'square';
    if (i === this.centre.i && j === this.centre.j) return 'homes';
    const core = Math.hypot(x - city.core.x, z - city.core.z), home = Math.hypot(x - 20, z - 10), out = Math.max(Math.abs(x), Math.abs(z)) / city.half, wild = swell(city.seed, x, z, 620), roll = dice(city.seed, i, j, 3);
    if (roll < 0.045) return 'green';
    if (core < city.core.r * 0.62) return city.tall > 14 ? 'towers' : 'offices';
    if (core < city.core.r) return roll < 0.75 ? 'offices' : 'market';
    if (home < 210) return 'homes';
    if (out > 0.9 && wild < 0.7) return 'fields';
    if (x > 0 === (wild > 0.5) && out > 0.62 && wild > 0.56) return 'works';
    if (wild < 0.36) return 'homes';
    return wild < 0.72 ? 'flats' : 'market';
  }
  block(i: number, j: number): Block {
    const key = this.key(i, j), hit = this.blocks.get(key);
    if (hit) return hit;
    const w = this.xs[i]!, e = this.xs[i + 1]!, n = this.zs[j]!, s = this.zs[j + 1]!;
    const r: Rect = { x0: w.at + w.half + w.walk, x1: e.at - e.half - e.walk, z0: n.at + n.half + n.walk, z1: s.at - s.half - s.walk };
    const use = this.use(i, j, (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2), b: Block = { ...r, i, j, use, area: this.areaAt(i, j), sides: [s, e, n, w], buildings: [], name: '' };
    b.name = b.area?.name ?? (use === 'green' ? `${pick(NAMES, dice(this.city.seed, i, j, 9))} Garden` : '');
    if (!b.area && use !== 'green' && use !== 'square') this.fill(b);
    this.blocks.set(key, b);
    if (this.blocks.size > 9000) this.blocks.delete(this.blocks.keys().next().value!);
    return b;
  }

  /** Lots along the streets, avenues first, then the building on each. */
  private fill(b: Block) {
    const { city } = this, roll = rolls(city.seed, b.i, b.j, 1), kind = this.campus.get(this.key(b.i, b.j));
    if (kind) { this.build(b, b, this.front(b), 'campus', roll, kind); return; }
    const inner: Rect = { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1 }, home = this.isHome(b);
    const busy = b.use === 'market' || b.use === 'offices' || b.use === 'towers';
    for (const f of [1, 3] as const) { // a strip of its own along an avenue on the east or west
      if (!b.sides[f].avenue && !(busy && roll() < 0.5)) continue;
      if (inner.x1 - inner.x0 < 60) continue;
      const d = 22 + roll() * 5, strip = f === 1 ? { ...inner, x0: inner.x1 - d } : { ...inner, x1: inner.x0 + d };
      if (home && f === 1) strip.x0 = 58;
      if (f === 1) inner.x1 = strip.x0; else inner.x0 = strip.x1;
      this.along(b, strip, f, roll);
    }
    const deep = inner.z1 - inner.z0, middle = home ? HOME_PLOT.z0 : inner.z0 + deep * (0.46 + roll() * 0.08);
    this.along(b, { ...inner, z1: middle }, 2, roll);
    if (home) {
      const s = { ...inner, z0: middle };
      this.along(b, { ...s, x1: HOME_PLOT.x0 }, 0, roll); // to the east stands our garage
      b.buildings.push({ id: `${city.id}:${b.i}:${b.j}:home`, kind: 'home', lot: { ...HOME_PLOT }, front: 0, floors: 1, top: 3.4, floor: 3.4, parts: [], units: [], walled: false, paint: 0xe9dcc3, trim: 0x5a4636, seed: 1, old: false });
    } else this.along(b, { ...inner, z0: middle }, 0, roll);
  }
  private front = (b: Block): Front => ([0, 1, 3, 2] as const).find((f) => b.sides[f].avenue) ?? 0;

  /** Cuts a strip of land into lots of a width that suits its use. */
  private along(b: Block, r: Rect, front: Front, roll: Roll) {
    const long = frontWidth(r, front), d = depth(r, front), avenue = b.sides[front].avenue;
    if (long < 8 || d < 9) return;
    const [lo, hi] = ({ homes: [20, 28], flats: [24, 36], market: [11, 19], offices: [24, 40], towers: [40, 62], works: [34, 60], fields: [26, 44] } as Record<string, [number, number]>)[avenue && b.use === 'homes' ? 'market' : b.use] ?? [24, 34];
    const n = Math.max(1, Math.round(long / (lo + (hi - lo) * roll()))), cuts = [0];
    for (let k = 1; k < n; k++) cuts.push((long * (k + (roll() - 0.5) * 0.3)) / n);
    cuts.push(long);
    for (let k = 0; k < n; k++) {
      const lot = onLot(r, front, cuts[k]!, 0, cuts[k + 1]!, d), x = roll();
      const kind: BuildingKind | null = b.use === 'towers' ? (d > 26 && x < 0.62 ? 'tower' : 'office') : b.use === 'offices' ? (x < 0.6 ? 'office' : 'row') : b.use === 'market' ? 'row' : b.use === 'works' ? 'shed'
        : b.use === 'fields' ? (x < 0.4 ? 'house' : null) : avenue ? (x < 0.7 || b.use === 'homes' ? 'row' : 'flats') : b.use === 'flats' ? (x < 0.82 ? 'flats' : 'house') : x < 0.93 ? 'house' : null;
      if (kind) this.build(b, lot, front, kind, roll);
    }
  }

  private build(b: Block, lot: Rect, front: Front, kind: BuildingKind, roll: Roll, place?: PlaceKind) {
    const { city } = this, n = b.buildings.length, w = frontWidth(lot, front), d = depth(lot, front), avenue = b.sides[front].avenue, old = roll() < city.old * (kind === 'row' || kind === 'house' ? 1 : 0.15);
    const paint = hex(pick(city.walls, roll())), trim = hex(pick(city.trims, roll())), seed = mix(city.seed, b.i, b.j, n) % 65536;
    const o: Building = { id: `${city.id}:${b.i}:${b.j}:${n}`, kind, lot: { x0: lot.x0, z0: lot.z0, x1: lot.x1, z1: lot.z1 }, front, floors: 1, top: 0, floor: 3.2, parts: [], units: [], walled: false, paint, trim, seed, old, ...(place ? { place } : {}) };
    const put = (u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, style: Style, more: Partial<Part> = {}) => { if (u1 - u0 > 0.3 && v1 - v0 > 0.3 && y1 > y0) o.parts.push({ ...onLot(lot, front, u0, v0, u1, v1), y0, y1, shape: 'box', style, paint, trim, seed, floor: o.floor, front, ...more }); };
    /** Shops along the front, a solid ground floor behind them, and what stands in for them from afar. */
    const shops = (u0: number, u1: number, v0: number, back: number, kinds?: readonly PlaceKind[]) => {
      const wide = u1 - u0, depthIn = Math.min(SHOP_D, back - v0 - 1);
      let u = u0;
      for (let k = 0; u1 - u > 4.4; k++) {
        const key = Math.abs(b.i * 5 + b.j * 11 + front * 7 + n * 3 + k), left = u1 - u, kindHere = kinds?.[k] ?? (b.i === this.centre.i + 1 && b.j === this.centre.j + 1 && !n && !k ? 'cafe' : null) ?? /* a café on the first corner from our gate */ fits(key, left), want = placeKind(kindHere).width, size = left < want + 4.4 ? left : want;
        const room = onLot(lot, front, u + 0.15, v0 + 0.3, u + size - 0.15, v0 + depthIn), mid = onLot(lot, front, u + size / 2, v0, u + size / 2, v0), names = placeKind(kindHere).names;
        const alone = kindHere === 'post' || kindHere === 'police' || kindHere === 'fire', first = pick(NAMES, dice(seed, k, 5)), last = pick(names, dice(seed, k, 6));
        o.units.push({ id: `${o.id}:${k}`, kind: kindHere, name: alone ? last : `${first} ${last}`, front, room, door: { x: mid.x0, z: mid.z0 }, height: SHOP_H - 0.35, trim: hex(placeKind(kindHere).colour) });
        u += size;
      }
      put(u0, v0 + depthIn, u1, back, 0, SHOP_H, 'plain');
      put(u0, v0, u0 + wide, v0 + depthIn, 0, SHOP_H, 'podium', { filler: true });
    };
    const hut = (u0: number, u1: number, v0: number, v1: number, y: number) => { // stairs to the roof, and a tank
      const a = u0 + (u1 - u0) * (0.12 + 0.5 * roll()), c = v0 + (v1 - v0) * (0.3 + 0.35 * roll());
      put(a, c, Math.min(u1 - 0.4, a + 3.4), Math.min(v1 - 0.4, c + 4), y, y + 2.7, 'plain');
    };
    switch (kind) {
      case 'house': {
        const s = Math.min(6.5, d * 0.2), g = Math.min(2.8, w * 0.11), back = d - Math.min(4, d * 0.13), two = roll() < 0.68, tile = roll() < (city.hills > 0.5 ? 0.6 : 0.28), f = (o.floor = old ? 3.8 : 3.25);
        o.floors = two ? 2 : 1; o.walled = true;
        const style: Style = old ? 'old' : 'house', cut = 0.55 + roll() * 0.2, flip = roll() < 0.5, [a0, a1] = flip ? [w - g - (w - 2 * g) * cut, w - g] : [g, g + (w - 2 * g) * cut];
        put(g, s + 2.2, w - g, back, 0, f, style);
        put(a0, s, a1, s + 2.3, 0, f, style); // the front room stands forward
        if (two) { put(a0, s, a1, back - (back - s) * 0.18, f, 2 * f, style); if (!tile) hut(a0, a1, s, back, 2 * f); }
        o.top = f * o.floors;
        if (tile) o.parts.push({ ...onLot(lot, front, a0 - 0.6, s - 0.6, a1 + 0.6, (two ? back - (back - s) * 0.18 : back) + 0.6), y0: o.top, y1: o.top + 2.3, shape: 'hip', style: 'plain', paint: 0xa5553a, trim, seed, floor: f, front });
        break;
      }
      case 'flats': {
        const s = avenue ? 0.4 : 4.5, floors = (o.floors = Math.round(4 + roll() * (city.tall > 14 ? 6 : 3))), f = (o.floor = 3.1), back = d - Math.max(2.5, d * 0.1), g = Math.min(2.4, w * 0.08), base = avenue ? SHOP_H : 3, h = base + (floors - 1) * f, style: Style = roll() < 0.8 ? 'plaster' : 'concrete';
        o.walled = !avenue;
        if (avenue) shops(g, w - g, s, back); else put(g, s, w - g, back, 0, base, style);
        if (w > 27 && roll() < 0.6) { const m = w * 0.5, slot = 1.6 + roll(); put(g, s, m - slot, back, base, h, style); put(m + slot, s + roll() * 1.5, w - g, back, base, h - f * Math.floor(roll() * 2), style); put(m - slot, s + (back - s) * 0.35, m + slot, back - 2, base, h + 2.8, 'plain'); }
        else put(g, s, w - g, back, base, h, style);
        o.top = h; hut(g, w - g, s, back, h);
        break;
      }
      case 'row': {
        const floors = (o.floors = Math.round(2 + roll() * (b.use === 'market' ? 3 : 2.4))), f = (o.floor = old ? 3.7 : 3.2), back = d - Math.max(1.5, d * 0.08), style: Style = old ? 'old' : roll() < 0.62 ? 'plaster' : roll() < 0.6 ? 'concrete' : 'brick', h = SHOP_H + (floors - 1) * f;
        shops(0, w, 0, back);
        put(0, 0, w, back - (floors > 3 ? 2 : 0), SHOP_H, h, style);
        o.top = h; hut(0, w, 0, back, h);
        break;
      }
      case 'office': {
        const floors = (o.floors = Math.round(5 + roll() * Math.min(9, city.tall * 0.5))), f = (o.floor = 3.6), g = 1.2, back = d - 2, h = SHOP_H + (floors - 1) * f, style: Style = roll() < 0.45 ? 'strip' : roll() < 0.6 ? 'glass' : 'concrete', deep = Math.min(back, 30);
        shops(g, w - g, 0.6, deep);
        if (roll() < 0.4 && floors > 6) { const m = SHOP_H + 2 * f; put(g, 0.6, w - g, deep, SHOP_H, m, style); put(g + 3, 3.4, w - g - 3, deep - 2, m, h, style); } else put(g, 0.6, w - g, deep, SHOP_H, h, style);
        o.top = h; put(w * 0.35, deep * 0.4, w * 0.62, deep * 0.72, h, h + 3.4, 'plain');
        break;
      }
      case 'tower': {
        const f = (o.floor = 3.7), floors = (o.floors = Math.round(city.tall * (0.45 + 0.55 * roll()))), g = 1.5, deep = Math.min(d - 2, 36), base = SHOP_H + f * 2, h = SHOP_H + floors * f, style: Style = roll() < 0.68 ? 'glass' : roll() < 0.5 ? 'strip' : 'concrete';
        shops(g, w - g, 0.8, deep);
        put(g, 0.8, w - g, deep, SHOP_H, base, 'podium');
        const tw = Math.min(w - 2 * g - 6, 24 + roll() * 12), a = (w - tw) / 2, v0 = 4, v1 = Math.min(deep - 2, v0 + 18 + roll() * 8), step = h * (0.62 + roll() * 0.25);
        if (roll() < 0.5) { put(a, v0, a + tw, v1, base, step, style); put(a + 3, v0 + 2.5, a + tw - 3, v1 - 2.5, step, h, style); } else put(a, v0, a + tw, v1, base, h, style);
        o.top = h; put(a + tw * 0.3, v0 + 5, a + tw * 0.7, v1 - 5, h, h + 5, 'plain');
        break;
      }
      case 'shed': {
        const g = 3.5, h = 6 + roll() * 4; o.floors = 1; o.walled = true; o.top = h;
        put(g, 8, w - g, d - 4, 0, h, 'shed'); put(g, 4.5, g + Math.min(12, w * 0.35), 8, 0, 3.4, 'concrete');
        break;
      }
      case 'campus': this.campusOf(o, put, shops, w, d, roll); break;
      case 'home': break;
    }
    b.buildings.push(o);
  }

  private campusOf(o: Building, put: (u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, style: Style, more?: Partial<Part>) => void, shops: (u0: number, u1: number, v0: number, back: number, kinds?: readonly PlaceKind[]) => void, w: number, d: number, roll: Roll) {
    const mid = w / 2, own = o.place!;
    const hall = (half: number, v0: number, back: number) => { shops(mid - half, mid + half, v0, back, [own]); const u = o.units.at(-1)!; u.name = `${pick(NAMES, roll())} ${pick(placeKind(own).names, roll())}`; };
    const small = (v: number) => Math.min(v, w * 0.44);
    switch (own) {
      case 'hospital': {
        o.floor = 3.6; o.floors = 7; const H = { paint: 0xf1f1ec, trim: 0x2f6a8a }; const h = SHOP_H + 6 * o.floor, v = Math.min(16, d * 0.22), t = Math.min(v + 16, d - 8);
        hall(9, v, t); put(mid - small(34), v + 1, mid - 9, t, 0, SHOP_H, 'white', H); put(mid + 9, v + 1, mid + small(34), t, 0, SHOP_H, 'white', H);
        put(mid - small(34), v + 1, mid + small(34), t, SHOP_H, h - 7.2, 'white', H); put(mid - 11, v - 0.6, mid + 11, t + 3, SHOP_H, h, 'white', H); put(mid - 4, v + 6, mid + 4, v + 11, h, h + 3.4, 'plain');
        if (d - t > 20) put(mid - small(26), t, mid - small(12), d - 6, 0, SHOP_H + 3 * o.floor, 'white', H);
        o.top = h; o.paint = 0xf1f1ec; o.trim = 0x2f6a8a; break;
      }
      case 'school': {
        o.floor = 3.5; o.floors = 3; const h = SHOP_H + 2 * o.floor, v = Math.min(14, d * 0.2), t = v + 12, side = small(38);
        hall(8, v, t); put(mid - side, v, mid - 8, t, 0, SHOP_H, 'brick'); put(mid + 8, v, mid + side, t, 0, SHOP_H, 'brick');
        put(mid - side, v, mid + side, t, SHOP_H, h, 'brick'); put(mid - 5, v - 1.2, mid + 5, v + 6, SHOP_H, h + 3.6, 'brick');
        if (d - t > 24) { put(mid - side, t, mid - side + 11, d - 8, 0, h - o.floor, 'brick'); put(mid + side - 11, t, mid + side, d - 8, 0, h - o.floor, 'brick'); }
        o.top = h; o.walled = true; o.paint = 0xb5654a; break;
      }
      case 'mall': {
        o.floor = 5; o.floors = 4; const h = SHOP_H + 15, s = small(46), t = d - 5; hall(11, 5, t); put(mid - s, 6, mid - 11, t, 0, SHOP_H, 'podium'); put(mid + 11, 6, mid + s, t, 0, SHOP_H, 'podium');
        put(mid - s, 5, mid + s, t, SHOP_H, h, 'podium'); put(mid - 13, 3.4, mid + 13, t - 6, SHOP_H, h + 3, 'glass'); o.top = h; break;
      }
      case 'station': {
        o.floors = 2; o.floor = 4; hall(9, 6, 20); put(mid - 24, 7, mid - 9, 19, 0, SHOP_H, 'concrete'); put(mid + 9, 7, mid + 24, 19, 0, SHOP_H, 'concrete'); put(mid - 24, 6, mid + 24, 20, SHOP_H, SHOP_H + 4, 'strip'); o.top = SHOP_H + 4; break;
      }
      case 'bank': { // a front of columns under a gable, and the vaults behind it
        o.floors = 2; o.floor = 4.2; const L = { paint: 0xe6ddc9, trim: 0x2a4a7a }, v = Math.min(15, d * 0.2), t = v + 17, s = small(25), h = SHOP_H + 4.6; hall(6.4, v, t);
        put(mid - s, v + 1, mid - 6.4, t, 0, h, 'stone', L); put(mid + 6.4, v + 1, mid + s, t, 0, h, 'stone', L); put(mid - 6.4, v, mid + 6.4, t, SHOP_H, h, 'stone', L);
        for (const e of [-8.6, -5.2, -2.6, 2.6, 5.2, 8.6]) put(mid + e - 0.55, v - 4.4, mid + e + 0.55, v - 3.3, 0, h, 'plain', { ...L, shape: 'drum' });
        put(mid - 10, v - 5, mid + 10, v + 1, h, h + 1.3, 'plain', L); o.parts.push({ ...onLot(o.lot, o.front, mid - 10.4, v - 5.4, mid + 10.4, v + 3), y0: h + 1.3, y1: h + 4.4, shape: 'hip', style: 'plain', paint: 0xcfc4ac, trim: 0x2a4a7a, seed: o.seed, floor: 4, front: o.front });
        put(mid - 5, v + 5, mid + 5, v + 15, h, h + 2, 'plain', { ...L, shape: 'drum' }); put(mid - 4.6, v + 5.4, mid + 4.6, v + 14.6, h + 2, h + 6.4, 'plain', { paint: 0x4f7a6a, trim: 0x2a4a7a, shape: 'dome' });
        o.top = h + 6; o.paint = 0xe6ddc9; o.trim = 0x2a4a7a; break;
      }
      case 'cars': case 'bikes': { // a hall of glass on the street, and the workshop beside it
        o.floors = 2; o.floor = 4; const half = own === 'cars' ? 13 : 10, v = Math.min(13, d * 0.2), t = v + 14, L = own === 'cars' ? { paint: 0xe9ecec, trim: 0x22394a } : { paint: 0xf0e6da, trim: 0x7a2f22 }; hall(half, v, t);
        put(mid - half, v, mid + half, t, SHOP_H, SHOP_H + 4.4, 'glass', L); put(mid - half - 1.6, v - 3.2, mid + half + 1.6, t + 0.6, SHOP_H + 4.4, SHOP_H + 5, 'plain', L);
        for (const e of [-1, 1]) put(mid + e * (half + 0.7) - 0.3, v - 2.6, mid + e * (half + 0.7) + 0.3, v - 2, 0, SHOP_H + 4.4, 'plain', L);
        const s = small(half + 18); if (s > half + 7) { put(mid + half + 1.2, v + 1, mid + s, t, 0, 5.6, 'shed', L); put(mid - s, v + 1, mid - half - 1.2, t, 0, 5.6, 'shed', L); }
        o.top = SHOP_H + 5; o.paint = L.paint; o.trim = L.trim; break;
      }
      default: { // the temple: a hall, and behind it the tall tower
        o.floors = 1; const v = Math.min(18, d * 0.26); o.paint = 0xe6d3b0; o.trim = 0xb5742f;
        hall(7, v, v + 15); put(mid - 7, v, mid + 7, v + 15, SHOP_H, SHOP_H + 1.2, 'stone', { paint: o.paint });
        let y = 0; for (let k = 0; k < 7; k++) { const s = 6.4 - k * 0.78; put(mid - s, v + 21.5 - s, mid + s, v + 21.5 + s, y, y + (k ? 2.5 : 5.2), 'stone', { paint: o.paint }); y += k ? 2.5 : 5.2; }
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const r = 2.2 - k * 0.42, c = mid + s * 9.6; put(c - r, v + 11 - r, c + r, v + 11 + r, k ? 1.9 + k * 1.5 : 0, 3.4 + k * 1.5, 'stone', { paint: o.paint }); }
        o.top = y; o.walled = true; break;
      }
    }
  }

  /** Every shop and other room one can walk into on a block. */
  units(i: number, j: number): Unit[] { return this.has(i, j) ? this.block(i, j).buildings.flatMap((b) => b.units) : []; }
  unit(id: string): Unit | null {
    const [city, i, j] = id.split(':');
    if (city !== this.city.id || !/^\d+$/.test(i ?? '') || !/^\d+$/.test(j ?? '')) return null;
    return this.units(Number(i), Number(j)).find((u) => u.id === id) ?? null;
  }
}
const plans = new Map<CityId, Plan>();
export const cityPlan = (id: CityId): Plan => { let p = plans.get(id); if (!p) plans.set(id, (p = new Plan(id))); return p; };
/** How high the ground is: a kerb lower on the carriageway. */
export function groundY(p: Plan, x: number, z: number): number {
  const road = (list: readonly Line[], v: number, axis: 0 | 1, o: number) => {
    const k = nearestLine(list, v), l = list[k]!, d = l.half - Math.abs(v - l.at);
    if (d <= -0.12) return 0;
    const s = lineBefore(axis ? p.xs : p.zs, o);
    return p.segment(axis, k, s) || p.segment(axis, k, s - 1) && Math.abs((axis ? p.xs : p.zs)[s]!.at - o) < 12 ? Math.min(1, (d + 0.12) / 0.24) : 0;
  };
  return ROAD * Math.max(road(p.xs, x, 0, z), road(p.zs, z, 1, x));
}
export function nearestLine(list: readonly Line[], v: number): number { const k = lineBefore(list, v); return k + 1 < list.length && list[k + 1]!.at - v < v - list[k]!.at ? k + 1 : k; }
