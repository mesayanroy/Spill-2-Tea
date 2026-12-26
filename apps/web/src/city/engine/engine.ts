import { cityPlan, type CityId, type Plan, type Unit } from '@s2t/shared/city';
import * as THREE from 'three';
import type { Quality } from '../../quality';
import type { Ask } from './city.worker';
import { GroundPainter } from './ground';
import type { Layers } from './detail';
import { letters } from './glyphs';
import { FarShadow, Light } from './light';
import { MassPainter, type Masses } from './masses';
import { PIECE, type Ground, type Piece } from './pack';
import { NearPainter, clock } from './near';
import { U, grain } from './shade';
import type { Special } from './special';
import { Trees } from './trees';

export type Level = { shadow: number; reach: number; every: number; farShadow: number; trees: [number, number]; detail: number; far: number };
export const LEVELS: Record<Quality, Level> = {
  low: { shadow: 1024, reach: 26, every: 3, farShadow: 1024, trees: [22, 80], detail: 70, far: 3200 },
  medium: { shadow: 2048, reach: 38, every: 2, farShadow: 2048, trees: [42, 150], detail: 130, far: 9500 },
  high: { shadow: 4096, reach: 52, every: 1, farShadow: 4096, trees: [60, 210], detail: 170, far: 9500 },
};
type Omitted<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
/** Talks to the worker: one question, one answer. */
class Workshop {
  private worker = new Worker(new URL('./city.worker.ts', import.meta.url), { type: 'module' }); private next = 1; private open = new Map<number, (v: unknown) => void>();
  /** The worker could not start, or stopped for good. */ onStop: () => void = () => {};
  constructor() { this.worker.onerror = (e) => { console.error('the city workshop stopped:', e.message); this.onStop(); }; this.worker.onmessage = ({ data }: MessageEvent<{ id: number; data: unknown }>) => { this.open.get(data.id)?.(data.data); this.open.delete(data.id); }; }
  ask<T>(q: Omitted<Ask, 'id'>): Promise<T> { const id = this.next++; return new Promise((yes) => { this.open.set(id, yes as (v: unknown) => void); this.worker.postMessage({ ...q, id }); }); }
  get waiting(): number { return this.open.size; }
  close(): void { this.worker.terminate(); this.open.clear(); }
}
type Near = { meshes: THREE.Mesh[]; block: [number, number] | null };
type Shown = { piece: Piece; masses: { mesh: THREE.Mesh; twin: THREE.Mesh; m: Masses }[]; ground: THREE.Mesh; balls: [THREE.Mesh, THREE.Mesh] | null; centre: THREE.Vector2; reach: number };

/** One city, drawn. It knows nothing of players, money or the server: only where the eye is, and what time it is. */
export class CityScene {
  readonly scene = new THREE.Scene(); readonly plan: Plan; readonly light: Light; readonly trees: Trees;
  private shop = new Workshop(); private masses: MassPainter; private ground: GroundPainter; private shadow: FarShadow; private pieces = new Map<number, Shown>(); private noise = grain();
  private queue: { key: number; pi: number; pj: number; d: number }[] = []; private busy = 0; private version = 0; private sorted = -1; private gone = false; private world = new THREE.Group();
  private close = new NearPainter(); private blocks = new Map<string, Near>(); private rooms = new Map<string, Near>(); private wanted = ''; private jobs = 0; private lettered = false; private special: THREE.Mesh[] = [];
  /** Resolves when everything around the first place is there. */
  readonly ready: Promise<void>; /** Told when the city around us cannot be built. */ onFail: () => void = () => {}; private outer: THREE.Mesh | null = null; private first = 0; private tell: () => void = () => {};
  constructor(readonly id: CityId, private renderer: THREE.WebGLRenderer, quality: Quality, private start: THREE.Vector3, readonly drawn = false, readonly level = LEVELS[quality]) {
    this.plan = cityPlan(id); U.grain.value = this.noise; this.masses = new MassPainter(drawn); this.ground = new GroundPainter(drawn); this.trees = new Trees(renderer.getContext().getContextAttributes()?.antialias ?? false, drawn, ...level.trees); this.light = new Light(this.scene, level.reach, level.shadow, level.every); this.shadow = new FarShadow(level.farShadow);
    this.scene.add(this.world, this.trees.group); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
    this.ready = new Promise((yes) => { this.tell = yes; }); this.shop.onStop = () => { if (!this.gone && !this.plenty) this.onFail(); };
    const { xs, zs } = this.plan, NI = Math.ceil((xs.length - 1) / PIECE), NJ = Math.ceil((zs.length - 1) / PIECE);
    for (let pi = 0; pi < NI; pi++) for (let pj = 0; pj < NJ; pj++) { const x0 = xs[pi * PIECE]!.at, x1 = xs[Math.min(xs.length - 1, pi * PIECE + PIECE)]!.at, z0 = zs[pj * PIECE]!.at, z1 = zs[Math.min(zs.length - 1, pj * PIECE + PIECE)]!.at; this.queue.push({ key: pi * 100 + pj, pi, pj, d: Math.hypot(Math.max(x0 - start.x, 0, start.x - x1), Math.max(z0 - start.z, 0, start.z - z1)) }); }
    this.queue.sort((a, b) => a.d - b.d); this.first = Math.max(1, this.queue.filter((q) => q.d < 420).length);
    // Letters need the typefaces of the page, so close-up things wait a moment longer than the rest.
    void letters().then(({ glyphs, texture }) => { if (this.gone) { texture.dispose(); return; } this.close.letters.value = texture; void this.shop.ask({ what: 'open', city: id, glyphs }).then(() => { this.lettered = true; return this.shop.ask<Special[] | null>({ what: 'special' }); }).then((list) => { if (this.gone) return; for (const o of list ?? []) { const meshes = this.close.meshes(o.layers); for (const m of meshes) { this.world.add(m); if (m.castShadow) this.shadow.scene.add(this.close.twin(m)); } this.special.push(...meshes); } this.version++; }); });
    void this.shop.ask({ what: 'open', city: id, glyphs: { faces: {} } }); void this.shop.ask<Ground | null>({ what: 'outskirts' }).then((g) => { if (!this.gone && g) this.world.add((this.outer = this.ground.mesh(g))); });
    this.feed();
  }
  get plenty(): boolean { return this.pieces.size >= this.first; }
  get complete(): boolean { return !this.queue.length && !this.busy; }
  private feed(): void {
    while (this.busy < 2 && this.queue.length && !this.gone) { const q = this.queue.shift()!; this.busy++; void this.shop.ask<Piece | null>({ what: 'piece', pi: q.pi, pj: q.pj }).then((p) => { this.busy--; if (this.gone) return; if (p) this.show(q.key, p); else if (!this.plenty) this.onFail(); this.feed(); if (this.plenty) this.tell(); }); }
  }
  private show(key: number, piece: Piece): void {
    const [x0, z0, x1, z1] = piece.box, reach = Math.hypot(x1 - x0, z1 - z0) / 2, sphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, 10, (z0 + z1) / 2), reach + 20);
    const masses = piece.masses.map((m) => { const mesh = this.masses.mesh(m), twin = this.masses.twin(mesh); this.world.add(mesh); this.shadow.scene.add(twin); return { mesh, twin, m }; }), ground = this.ground.mesh(piece.ground), balls = this.trees.far(piece.greens.trees, sphere);
    this.world.add(ground); if (balls) { this.world.add(balls[0]); this.shadow.scene.add(balls[1]); }
    this.pieces.set(key, { piece, masses, ground, balls, centre: new THREE.Vector2((x0 + x1) / 2, (z0 + z1) / 2), reach }); this.version++;
    for (const n of this.blocks.values()) if (n.block && n.meshes.length && Math.floor(n.block[0] / PIECE) === piece.pi && Math.floor(n.block[1] / PIECE) === piece.pj) this.mark(n.block, true);
  }
  private *near(eye: THREE.Vector3, by: number) { for (const p of this.pieces.values()) { const [x0, z0, x1, z1] = p.piece.box; if (eye.x > x0 - by && eye.x < x1 + by && eye.z > z0 - by && eye.z < z1 + by) yield p.piece.greens; } }
  /** Builds what is close and forgets what is far. A few things at a time, the closest first. */
  private around(eye: THREE.Vector3): void {
    if (!this.lettered) return; const { plan } = this, R = Math.max(0, this.level.detail - Math.max(0, eye.y - 25) * 0.9), RR = eye.y > 9 ? 0 : 30, key = `${Math.round(eye.x / 5)},${Math.round(eye.z / 5)},${Math.round(eye.y / 8)}`;
    if (key === this.wanted && !this.pending.length) return;
    if (key !== this.wanted) {
      this.wanted = key; this.pending = []; const keep = new Set<string>(), [ci, cj] = plan.at(eye.x, eye.z), gap = (r: { x0: number; z0: number; x1: number; z1: number }) => Math.hypot(Math.max(r.x0 - eye.x, 0, eye.x - r.x1), Math.max(r.z0 - eye.z, 0, eye.z - r.z1));
      for (let i = ci - 4; i <= ci + 4; i++) for (let j = cj - 4; j <= cj + 4; j++) { if (!plan.has(i, j)) continue; const b = plan.block(i, j), d = gap(b); if (d < R * 1.25) keep.add(`${i},${j}`); if (d < R && !this.blocks.has(`${i},${j}`)) this.pending.push({ d, key: `${i},${j}`, i, j }); if (d < RR) for (const u of b.buildings.flatMap((o) => o.units)) { const e = gap(u.room); if (e < RR * 1.2) keep.add(u.id); if (e < RR && !this.rooms.has(u.id)) this.pending.push({ d: e + 8, key: u.id, unit: u }); } }
      for (const set of [this.blocks, this.rooms]) for (const [k, n] of set) if (!keep.has(k)) { this.drop(n); set.delete(k); }
      this.pending.sort((a, b) => a.d - b.d);
    }
    while (this.jobs < 2 && this.pending.length) {
      const q = this.pending.shift()!, set = q.unit ? this.rooms : this.blocks; if (set.has(q.key)) continue; const n: Near = { meshes: [], block: q.unit ? null : [q.i!, q.j!] }; set.set(q.key, n); this.jobs++;
      void this.shop.ask<Layers | null>(q.unit ? { what: 'room', unit: q.unit.id } : { what: 'block', i: q.i!, j: q.j! }).then((l) => { this.jobs--; if (this.gone || !l || set.get(q.key) !== n) return; n.meshes = this.close.meshes(l); for (const m of n.meshes) this.world.add(m); if (n.block) this.mark(n.block, true); });
    }
  }
  private pending: { d: number; key: string; i?: number; j?: number; unit?: Unit }[] = [];
  /** Whether all that should be close is there. */
  get settled(): boolean { return this.lettered && this.special.length + (this.plan.marks.length ? 0 : 1) > 0 && !this.pending.length && !this.jobs; }
  private drop(n: Near): void { for (const m of n.meshes) { this.world.remove(m); m.geometry.dispose(); } if (n.block && n.meshes.length) this.mark(n.block, false); }
  /** Where the real thing stands, its stand-in for the distance steps back. */
  private mark([i, j]: [number, number], near: boolean): void {
    const shown = this.pieces.get(Math.floor(i / PIECE) * 100 + Math.floor(j / PIECE)); if (!shown) return;
    for (const { mesh, m } of shown.masses) { if (m.shape !== 'box') continue; for (const o of this.plan.block(i, j).buildings) for (const k of m.of[o.id] ?? []) m.trim[k * 4 + 3] = !near ? 0 : m.a[k * 4 + 3]! >= 64 ? 255 : 128; mesh.geometry.getAttribute('boxT').needsUpdate = true; }
  }
  /** Before every picture. `hour` by the house clock, `rain` from 0 to 1, `time` in seconds. */
  update(camera: THREE.PerspectiveCamera, hour: number, rain: number, wet: number, time: number): void {
    const eye = camera.position; U.wet.value = wet; this.light.update(camera, hour, rain, time); U.lamps.value = 1; U.haze.value = (1 / 7600) * (1 + rain * 1.6);
    const far = this.level.far + eye.y * 4;
    for (const p of this.pieces.values()) {
      const d = Math.max(0, Math.hypot(p.centre.x - eye.x, p.centre.y - eye.z) - p.reach), on = d < far; p.ground.visible = on;
      for (const { mesh, m } of p.masses) { mesh.visible = on; (mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = d > 700 ? m.main : m.count; }
      if (p.balls) p.balls[0].visible = d < 1500 + eye.y * 3 && on;
    }
    clock.value = time % 30; this.around(eye);
    this.trees.update(eye, time, () => this.near(eye, this.level.trees[1]), this.version !== this.sorted); this.sorted = this.version;
    if (this.light.sun.intensity > 0.02) this.shadow.update(this.renderer, eye, this.light.now.dir, this.complete ? this.version : Math.floor(this.version / 8));
  }
  dispose(): void {
    this.gone = true; this.shop.close(); this.outer?.geometry.dispose(); for (const n of [...this.blocks.values(), ...this.rooms.values()]) for (const m of n.meshes) m.geometry.dispose(); for (const m of this.special) m.geometry.dispose(); this.close.dispose(); for (const p of this.pieces.values()) { for (const { mesh } of p.masses) mesh.geometry.dispose(); p.ground.geometry.dispose(); p.balls?.[0].geometry.dispose(); }
    this.trees.dispose(); this.masses.dispose(); this.ground.dispose(); this.light.dispose(); this.shadow.dispose(); this.noise.dispose(); this.scene.clear();
  }
}
