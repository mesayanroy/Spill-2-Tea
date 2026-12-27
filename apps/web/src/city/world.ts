import { HURRY_SPEED, JUMP, SPRINT_SPEED, WALK_SPEED, lerpAngle, walkFactor, type Pose, type RolePose } from '@s2t/shared';
import { FIRST_CITY, FRONT_DOOR, SECURITY, MODELS, airportOf, cityPlan, flatById, flatsIn, isCity, onRoof, rideOf, roomOf, serviceById, shownIn, unitAt, unitsNear, type CityId, type Flat, type Plan, type Unit } from '@s2t/shared/city';
import * as THREE from 'three';
import { Body, HEAD_LAYER } from '../avatar/Body';
import { join, taken } from '../avatar/moment';
import { hourNow } from '../house/skies';
import { dish, handTools } from '../house/models';
import { partnerPose, sendMove, wish } from '../net/session';
import { axis, down, input } from '../player/input';
import { sharpness, type Quality } from '../quality';
import { get, set } from '../store';
import { live, serverNow } from '../world';
import { driveOut, handsOut, heldOut, seatOf, sharing } from './drives';
import { Drops } from './drops';
import { CityScene } from './engine/engine';
import { U } from './engine/shade';
import { Ground } from './walk';
import { atWheel, drive, ownAt, wheel } from './own';
import { CAPTAIN, Cockpit, YOKE } from './cockpit';
import { SEATS, rideNow, seatIn, tripRide, type Ride } from './rides';
import { Streets, type Ours } from './streets';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = THREE.MathUtils.clamp, UP = new THREE.Vector3(0, 1, 0);
const calmly = matchMedia('(prefers-reduced-motion: reduce)');
type Who = 'me' | 'partner';
const CALM = { at: [0, 0, 0], yaw: 0, clip: 'idle', spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0] } as const satisfies Partial<RolePose>;
/** Height, place along the vehicle and half the width of the bars on two wheels. */
const BARS: Partial<Record<string, readonly [number, number, number]>> = { scooter: [1.02, 0.26, 0.29], bicycle: [1.0, 0.18, 0.24], motorbike: [1.09, 0.33, 0.3], cruiser: [1.22, 0.16, 0.37] };
/** Behind the driver one leans out a little and looks past their shoulder. */
const PILLION = new THREE.Vector3(-0.3, 0.17, -0.12);
/** How far down one looks at the wheel: on two wheels the bars should be in sight. */
const levelOf = (r: Ride): number => (r.open ? -0.3 : r.kind === 'bus' ? -0.2 : -0.05);
/** Everything one sees and does outside, in one picture after another. React only says who we are and when it ends. */
export class World {
  readonly renderer: THREE.WebGLRenderer; readonly camera = new THREE.PerspectiveCamera(68, 1, 0.1, 9500);
  scene!: CityScene; ground!: Ground; plan!: Plan; city: CityId; private streets: Streets; private drops: Drops;
  readonly bodies: Record<Who, Body | null> = { me: null, partner: null }; private home: Record<Who, Body | null>; /** What we last put in the place of the bodies at home. */ private given: Record<Who, Body | null> = { me: null, partner: null }; private wearing = { me: '', partner: '' }; private loads: AbortController[] = [];
  /** The inside of what we ride in, drawn after the world outside, with its own near things. */
  private inside = new THREE.Scene(); private carrier = new THREE.Group(); private insideSun = new THREE.DirectionalLight('#fff', 1); private insideSky = new THREE.HemisphereLight('#fff', '#777', 0.8);
  private lamp = new THREE.PointLight('#ffd9a3', 0, 11, 1.6); private raf = 0; private last = 0; private gone = false; private tools: Record<Who, ReturnType<typeof handTools>>; private plates: Record<Who, THREE.Group>;
  private s = { vx: 0, vz: 0, bob: 0, eye: 1.6, hop: -1, dip: 0, fov: 68, turning: false, stood: 0, near: 0, was: '', turn: 0, seatYaw: 0 }; private calm = new THREE.Vector3();
  /** The eye of the sky view: where it is, and how high. */ readonly sky = { x: 0, z: 0, high: 90, yaw: 0, pitch: -0.7, on: 0 };
  /** The phone: how far zoomed in, and how the arm is held. */ readonly phone = { zoom: 1, yaw: 0.25, pitch: 0.06, high: false };
  rain = 0; wet = 0; ride: (Ride & { seat: number }) | null = null; private started = 0; private slow = { sum: 0, n: 0, scale: 1 }; frames = 0; worst = 0; private visiting = new Set<string>();
  /** Told when the city cannot be shown. */ onFail: () => void = () => {};
  constructor(readonly canvas: HTMLCanvasElement, readonly quality: Quality, readonly lite = false) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low' && !lite, powerPreference: 'high-performance' }); this.renderer.info.autoReset = false;
    this.city = isCity(live.zone) ? live.zone : FIRST_CITY; this.streets = new Streets(quality); this.drops = new Drops(quality === 'low' ? 900 : 2600); this.home = { ...live.body };
    this.tools = { me: handTools(), partner: handTools() }; this.plates = { me: dish(false), partner: dish(false) }; this.insideSun.target.position.set(0, 0, 0); this.carrier.matrixAutoUpdate = false; this.inside.add(this.carrier, this.insideSun, this.insideSun.target, this.insideSky);
    this.open(this.city); this.sky.x = live.me.x; this.sky.z = live.me.z; this.started = performance.now(); this.raf = requestAnimationFrame(this.frame);
  }
  /** Opens a city, and lets go of the one before. */
  private open(id: CityId): void {
    this.scene?.dispose(); this.city = id; this.plan = cityPlan(id); this.ground = new Ground(this.plan); const r = this.riding(), at = r && r.city === id ? new THREE.Vector3(r.x, r.y, r.z) : new THREE.Vector3(live.me.x, live.me.y, live.me.z);
    this.scene = new CityScene(id, this.renderer, this.quality, at); this.scene.onFail = () => { if (!this.gone) this.onFail(); }; this.scene.scene.add(this.streets.group, this.drops.mesh, this.lamp); for (const w of ['me', 'partner'] as const) this.scene.scene.add(...Object.values(this.tools[w]), this.plates[w]);
    this.drawn = false; const { scene } = this; this.put(); void Promise.all([scene.ready, this.streets.ready]).then(() => { if (this.scene === scene) this.drawn = true; });
  }
  /** Everything around the first place is there. */ private drawn = false;
  private put(): void { for (const w of ['me', 'partner'] as const) { const b = this.bodies[w]; if (b) (this.ride && this.seated(w) ? this.carrier : this.scene.scene).add(b.root); } }
  /** Whether one of us sits in the same vehicle as I do. */
  private seated = (w: Who): boolean => !!live.ride.me && !!live.ride[w] && rideOf(live.ride[w])!.id === rideOf(live.ride.me)!.id;
  /** Somebody's body comes, changes its clothes, or goes. */
  dress(who: Who, avatar: string | undefined, look: Parameters<Body['wear']>[0]): void {
    if (avatar && avatar === this.wearing[who]) { this.bodies[who]?.wear(look); this.looks[who] = look; return; }
    this.wearing[who] = avatar ?? ''; this.looks[who] = look; const old = this.bodies[who]; this.bodies[who] = null; old?.dispose(); if (!avatar) return;
    const stop = new AbortController(); this.loads.push(stop);
    Body.load(avatar, who === 'me', stop.signal).then((b) => { if (this.gone || this.wearing[who] !== avatar) { b.dispose(); return; } b.wear(this.looks[who]!); this.bodies[who] = b; this.put(); }).catch((e: Error) => { if (e.name !== 'AbortError') console.error('avatar failed to load', e); });
  }
  private looks: Record<Who, Parameters<Body['wear']>[0] | null> = { me: null, partner: null };
  get ready(): boolean { return !!this.bodies.me && get().cityReady; }
  /** Homes whose floors one can stand on: ours, and one that is only looked at. */
  flats(): Flat[] { const mine = get().life?.flats?.map((f) => f.flat) ?? [], y = live.me.y; if (y > 4) for (const f of flatsIn(this.city)) if (Math.abs(f.y - y) < 2 && Math.hypot((f.roof.x0 + f.roof.x1) / 2 - live.me.x, (f.roof.z0 + f.roof.z1) / 2 - live.me.z) < 40) this.visiting.add(f.id); return [...new Set([...mine, ...this.visiting])].flatMap((id) => { const f = flatById(id); return f && f.city === this.city ? [f] : []; }); }
  private riding = () => rideNow(live.ride.me, live.trip, live.zone, serverNow());
  /** The shop I stand in. */ unit: Unit | null = null;

  // ---- One picture --------------------------------------------------------------------------------------------

  private frame = (now: number): void => {
    if (this.gone) return; this.raf = requestAnimationFrame(this.frame); const raw = Math.min(0.25, (now - this.last) / 1000 || 0.016); this.last = now; if (document.hidden) return;
    const dt = Math.min(raw, 0.05), { renderer, camera, s } = this, me = live.me, clock = serverNow(); this.size(raw);
    for (const w of ['me', 'partner'] as const) if (live.body[w] !== this.bodies[w]) { if (live.body[w] !== this.given[w]) this.home[w] = live.body[w]; this.given[w] = live.body[w] = this.bodies[w]; }
    // Where the journey has come to, and whether that is another city.
    if (atWheel() && this.ride?.own) this.steer(dt, this.flats()); else if (!atWheel()) wheel.id = '';
    const was = this.ride; this.ride = this.riding(); const want = this.ride ? this.ride.city : isCity(live.zone) ? live.zone : this.city; if (want !== this.city) { set({ cityReady: false }); this.open(want); } if (!was !== !this.ride) { if (was && !this.ride && get().view === 'sky') set({ view: 'eyes' }); this.put(); s.near = 0; this.carrier.clear(); this.shell = null; if (this.captain()) { this.shell = (this.deck ??= new Cockpit()).group; this.carrier.add(this.shell); } else if (this.ride && !this.ride.open) { this.shell = this.streets.vehicles.cabin(this.ride.cabin ?? this.ride.kind, this.ride.own ? this.ride.colour : undefined); this.carrier.add(this.shell); } this.put(); } this.board();
    if (this.drawn && !get().cityReady && this.city === (this.ride?.city ?? live.zone)) set({ cityReady: true }); // also after landing in a city that was already there from the air
    const hour = hourNow(), pour = live.forced.rain ?? (live.rain ? 1 : 0); this.rain += (pour - this.rain) * (1 - Math.exp(-dt / 4)); if (performance.now() - this.started < 1500) this.rain = pour; this.wet += ((pour > 0.1 ? 1 : 0) - this.wet) * (1 - Math.exp(-dt / (pour > 0.1 ? 14 : 60)));
    const flats = this.flats(); this.unit = this.ride || me.y > 3 ? null : unitAt(this.plan, me);
    this.follow(flats);
    if (this.ride) this.travel(dt, now); else if (heldOut()) this.rest(dt, now, flats); else this.walk(raw, now, flats);
    this.other(now, dt, flats);
    this.hands(); const { view } = get(); this.look(view, dt);
    // The streets, seen from wherever the eye is now.
    const ours: Ours[] = [], t = live.trip; if (t && (t.city === this.city || this.ride?.id === undefined && live.ride.me.startsWith(t.id))) { const r = this.ride && live.ride.me.startsWith(t.id) ? this.ride : tripRide(t, clock); if (r.city === this.city && (t.kind !== 'flight' || r.going)) ours.push({ ...r, inside: !!this.ride && live.ride.me.startsWith(t.id) && view !== 'sky' }); }
    for (const [id, c] of live.cars) { if (c.slot < 0 ? c.city !== this.city : Math.hypot(camera.position.x - 53, camera.position.z - 13) > 160) continue; const mine = this.ride?.own === id, r = mine ? this.ride! : ownAt(id, now); if (r) ours.push({ ...r, id: [...id].reduce((h, q) => (h * 31 + q.charCodeAt(0)) % 9973, 7), model: c.model, quiet: true, mine, driven: !r.off, inside: mine && !r.open && view !== 'sky' }); }
    for (const q of this.showroom(now)) ours.push(q);
    const driving = !!this.ride?.own && !!atWheel(), eye = camera.position, seats = (['me', 'partner'] as const).flatMap((w) => { const q = live.spot[w] && (w === 'me' || live.partner) ? seatOf(this.plan, live.spot[w], (w === 'me' ? me : live.partner)!) : null; return q ? [{ x: q.at[0], z: q.at[2] }] : []; }), walkers = driving ? [me, { x: me.x + Math.sin(me.yaw) * 4, z: me.z + Math.cos(me.yaw) * 4 }] : this.ride ? [] : [me, ...(live.partner ? [live.partner] : [])];
    this.scene.update(camera, hour, this.rain, this.wet, (clock / 1000) % 1e5); const { night } = this.scene.light.now;
    const bus = this.ride && rideOf(live.ride.me)!.bus !== null ? rideOf(live.ride.me)!.bus! : -1;
    this.streets.update(this.plan, { now: clock / 1000, hour, rain: this.rain, night, at: eye, camera, dt, walkers, ours, seats, me: { x: me.x, y: me.y, z: me.z, yaw: this.ride?.yaw ?? me.yaw, driving }, hide: view !== 'sky' ? bus : -1 });
    const dry = this.ride && !this.ride.open ? { x0: this.ride.x - 1.6, x1: this.ride.x + 1.6, z0: this.ride.z - 1.6, z1: this.ride.z + 1.6 } : this.unit?.room ?? null; this.drops.update(clock / 1000, eye.y < 60 ? this.rain : 0, eye, night, dry); this.light(night); const r = this.unit?.room; if (r) U.indoors.value.set(r.x0 - 0.3, r.z0 - 0.3, r.x1 + 0.3, r.z1 + 0.3); else U.indoors.value.set(1, 1, 0, 0);
    renderer.info.reset(); const [near, far] = (this.ride && !this.ride.open) || view === 'sky' ? [eye.y > 45 ? 1.5 : 0.5, 9500] : [0.1, 9500]; if (camera.near !== near) { camera.near = near; camera.far = far; camera.updateProjectionMatrix(); }
    renderer.autoClear = true; renderer.render(this.scene.scene, camera); if (this.ride && !this.ride.open && view !== 'sky') this.cabin(night);
    this.frames++; live.frames++; if (now - this.started > 4000) this.worst = Math.max(this.worst * 0.999, raw * 1000);
    const k = this.ride ? Math.max(this.ride.cloud, this.ride.veil) : 0; if (Math.abs(k - this.white) > 0.004 || this.above !== (view === 'sky')) { this.white = k; this.above = view === 'sky'; this.onVeil?.(this.above ? (this.ride?.cloud ?? 0) : 0, this.ride?.veil ?? 0, night); }
  };
  private white = 0; private above = false; /** Seen from outside, a cloud and closed eyes lie over the whole picture. */ onVeil: ((cloud: number, veil: number, night: number) => void) | null = null;
  /** Seen from a seat, the cloud is outside of the windows. */
  private mist = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { a: { value: 0 }, light: { value: 1 }, time: { value: 0 } },
    vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform float a, light, time; varying vec2 p;
      float n(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.9, 78.2)), dot(i + vec2(1, 0), vec2(12.9, 78.2)), dot(i + vec2(0, 1), vec2(12.9, 78.2)), dot(i + 1.0, vec2(12.9, 78.2)))) * 43758.5); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
      void main() { float v = n(p * vec2(1.6, 2.6) + vec2(time * 2.6, 0.0)) * 0.6 + n(p * vec2(4.0, 6.0) + vec2(time * 4.4, 3.0)) * 0.4; gl_FragColor = vec4(vec3(0.9, 0.93, 0.96) * (0.86 + 0.16 * v) * light, clamp(a * (0.75 + 0.6 * v), 0.0, 1.0)); }` }));
  /** Sharp when there is time for it, a little softer when there is not. */
  private size(raw: number): void {
    const { canvas, renderer, camera, slow } = this, w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    slow.sum += raw; slow.n++; if (slow.sum > 2.5 && performance.now() - this.started > 6000) { const ms = (slow.sum / slow.n) * 1000; if (ms > 23 && slow.scale > 0.62) slow.scale = Math.max(0.6, slow.scale * 0.88); else if (ms < 17.5 && slow.scale < 1) slow.scale = Math.min(1, slow.scale * 1.04); slow.sum = slow.n = 0; }
    const dpr = this.lite ? 0.4 : Math.min(devicePixelRatio, sharpness(this.quality)) * slow.scale, W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (Math.abs(canvas.width - W) > 2 || Math.abs(canvas.height - H) > 2) { renderer.setPixelRatio(1); renderer.setSize(W, H, false); } const a = w / h; if (Math.abs(camera.aspect - a) > 0.001) { camera.aspect = a; camera.updateProjectionMatrix(); }
  }

  /** The walls around me, when I sit in something that has any. */ private shell: THREE.Group | null = null;
  /** Bodies in a closed vehicle belong to its inside, which is drawn by itself. On two wheels, or seen from above, they are out in the street. */
  private deck: Cockpit | null = null;
  /** Whether I fly the plane I am in. */
  private captain = (): boolean => this.ride?.kind === 'jet' && !!live.trip?.pilot && live.trip.pilot === get().memberId;
  private board(): void { const r = this.ride; if (!r) return; const out = !!r.own && (!!r.open || get().view === 'sky'), to = out ? this.scene.scene : this.inside; if (this.carrier.parent !== to) to.add(this.carrier); if (this.shell) this.shell.visible = !out; }
  /** At the wheel of our own. */
  private steer(dt: number, flats: readonly Flat[]): void {
    const id = atWheel(), a = axis() as ReturnType<typeof axis> & { slow?: number }, thumb = input.stick ? a.slow ?? 1 : 1, k = thumb < 1 ? thumb : 1; this.ground.extra.length = 0; for (const q of this.streets.solids) if (Math.abs((q.x0 + q.x1) / 2 - live.me.x) < 14 && Math.abs((q.z0 + q.z1) / 2 - live.me.z) < 14) this.ground.extra.push(q);
    drive(id, { gas: Math.abs(a.z) < 0.28 ? 0 : a.z * k, turn: input.stick ? -clamp(a.x * k * 1.15, -1, 1) : -a.x, brake: down('Space') }, dt, this.ground, flats);
  }
  private shown_ = { at: 0, list: [] as Ours[] };
  /** What stands on the rounds of a showroom close by. */
  private showroom(now: number): readonly Ours[] { const s = this.shown_; if (now - s.at > 900) { s.at = now; s.list = this.camera.position.y > 60 ? [] : unitsNear(this.plan, { x: this.camera.position.x, z: this.camera.position.z }, 45).filter((u) => u.kind === 'cars' || u.kind === 'bikes').flatMap((u) => shownIn(u).map((q, k): Ours => ({ kind: MODELS[q.model].shape, colour: q.paint, x: q.x, y: 0.075, z: q.z, yaw: q.yaw, pitch: 0, roll: 0, run: k, steer: 0, braking: false, off: true, quiet: true, inside: false, model: q.model, id: k }))); } return s.list; }

  // ---- Being there --------------------------------------------------------------------------------------------

  /** The server put me somewhere. */
  private follow(flats: readonly Flat[]): void { const c = live.correct, me = live.me; if (!c || this.ride) return; me.x = c.x; me.z = c.z; me.y = c.y ?? this.ground.floor({ x: c.x, y: me.y, z: c.z }, flats); if (c.yaw !== undefined && Math.abs(wrap(c.yaw - me.yaw)) > 0.02) { me.yaw = me.look = c.yaw; me.pitch = 0; } live.placed = c.n; live.correct = null; this.s.vx = this.s.vz = 0; }
  private barrier(): void {
    const e = this.ground.extra; e.length = 0; const a = airportOf(this.city); if (a && !live.cleared) e.push({ x0: a.security.x - SECURITY.wide, x1: a.security.x + SECURITY.wide, z0: a.security.z - 0.06, z1: a.security.z + 0.06, y0: 0, y1: 2 });
    for (const q of this.streets.solids) if (Math.abs((q.x0 + q.x1) / 2 - live.me.x) < 9 && Math.abs((q.z0 + q.z1) / 2 - live.me.z) < 9) e.push(q);
  }
  private walk(raw: number, now: number, flats: readonly Flat[]): void {
    const me = live.me, { s } = this, dt = Math.min(raw, 0.05), k = (rate: number) => 1 - Math.exp(-rate * dt), { view } = get(), away = view === 'sky'; s.was = '';
    if (!away) this.turn(view); this.barrier();
    const a = away ? { x: 0, z: 0, hurry: false } : axis(), goal = live.route[0], free = !live.pair && !live.having.me; let hurry = a.hurry, run = !!(a as { run?: boolean }).run && free, slow = (a as { slow?: number }).slow ?? 1;
    if (goal) { const gx = goal.x - me.x, gz = goal.z - me.z; if (Math.hypot(gx, gz) < 0.25) live.route.shift(); else { me.look = lerpAngle(me.look, Math.atan2(gx, gz), k(14)); a.z = Math.cos(wrap(Math.atan2(gx, gz) - me.look)) > 0.9 ? 1 : 0; a.x = 0; hurry = true; run = Math.hypot(gx, gz) > 6; slow = 1; } }
    if (input.hop) { if (free && !away && s.hop < 0 && now - input.hop < 500) s.hop = 0; input.hop = 0; }
    const f = [Math.sin(me.look), Math.cos(me.look)] as const, len = Math.hypot(a.x, a.z) || 1, top = (run && a.z > 0 ? SPRINT_SPEED : hurry ? HURRY_SPEED : WALK_SPEED) * slow * walkFactor(get().life?.needs.energy ?? 100), wx = ((f[0] * a.z - f[1] * a.x) / len) * top, wz = ((f[1] * a.z + f[0] * a.x) / len) * top;
    let floor = me.y - (s.hop >= 0 ? this.up() : 0); const time = Math.min(raw, 0.25), steps = Math.max(1, Math.ceil(time / 0.05 - 0.01));
    for (let n = 1; n <= steps; n++) {
      const h = time / steps, q = 1 - Math.exp(-(run ? 5 : 10) * h); s.vx += (wx - s.vx) * q; s.vz += (wz - s.vz) * q; if (Math.hypot(s.vx, s.vz) < 0.01) s.vx = s.vz = 0;
      const p = { x: me.x, y: floor, z: me.z }, real = this.ground.move(p, s.vx * h, s.vz * h, flats), ask = Math.hypot(s.vx, s.vz) * h; if (ask > 0.0005 && real < ask * 0.6) { s.vx = (p.x - me.x) / h; s.vz = (p.z - me.z) / h; } me.x = p.x; me.z = p.z; floor = p.y;
      if (s.hop >= 0 && (s.hop += h) > JUMP.seconds) { s.hop = -1; s.dip = 1; } me.y = floor + (s.hop >= 0 ? this.up() : 0); if (n < steps) sendMove(now - (1 - n / steps) * time * 1000);
    }
    const pace = Math.hypot(s.vx, s.vz);
    if (pace > 0.15) { let heading = Math.atan2(s.vx, s.vz), sign = 1; if (Math.cos(heading - me.look) < -0.2) { heading += Math.PI; sign = -1; } me.yaw = lerpAngle(me.yaw, heading, k(9)); me.speed = pace * sign; s.turning = false; }
    else { me.speed = 0; const off = wrap(me.look - me.yaw); if (Math.abs(off) > Math.PI / 3 || view === 'selfie' && Math.abs(off) > 0.1) s.turning = true; if (s.turning) { me.yaw = wrap(me.yaw + Math.sign(off) * Math.min(Math.abs(off), 3.2 * dt)); if (Math.abs(off) < 0.05) s.turning = false; } }
    sendMove(now); s.bob += pace * dt * 5.2; s.eye += ((this.bodies.me?.eyeHeight ?? 1.6) - s.eye) * k(8); s.dip *= Math.exp(-9 * dt);
    const fov = 68 + (calmly.matches ? 0 : 5 * THREE.MathUtils.smoothstep(pace, HURRY_SPEED + 0.2, SPRINT_SPEED - 0.2)); s.fov += (fov - s.fov) * k(5); s.near = 0;
    this.camera.position.set(me.x, me.y + s.eye - 0.07 * s.dip + Math.sin(s.bob) * 0.012 * Math.min(1.7, pace), me.z); this.camera.rotation.set(me.pitch, me.look + Math.PI, 0, 'YXZ'); this.lens(s.fov);
    const b = this.bodies.me; if (b) { const back = view === 'eyes' || view === 'camera' ? 0.13 + Math.max(0, -me.pitch) * 0.09 : 0, d = driveOut('me', this.plan, flats, me); b.update(dt, { ...d, x: d.x - Math.sin(me.yaw) * back, z: d.z - Math.cos(me.yaw) * back, talk: live.talk.me }); }
  }
  private up = () => { const u = Math.max(0, this.s.hop) / JUMP.seconds; return 4 * JUMP.height * u * (1 - u); };
  /** The mouse turns the head, or the arm that holds the phone. */
  private turn(view: string): void {
    const me = live.me, z = view === 'camera' ? 1 / this.phone.zoom : 1; if (view === 'selfie') { const p = this.phone, dx = input.dx * 0.0021; p.yaw = p.yaw + dx * 0.6; const over = p.yaw > 0.75 ? p.yaw - 0.75 : p.yaw < -0.75 ? p.yaw + 0.75 : 0; p.yaw -= over; me.look = wrap(me.look + over * 1.5); p.pitch = clamp(p.pitch + input.dy * 0.0016, -0.3, 0.62); } else { me.look = wrap(me.look - input.dx * 0.0021 * z); me.pitch = clamp(me.pitch - input.dy * 0.0021 * z, -1.45, 1.4); } input.dx = input.dy = 0;
  }
  /** Sitting, lying, or in a moment for two. */
  private rest(dt: number, now: number, flats: readonly Flat[]): void {
    const me = live.me, { s, camera } = this, d = driveOut('me', this.plan, flats, me), a = axis(), lying = d.rest?.kind === 'lie', key = `${live.pair?.id ?? ''}|${live.spot.me}|${live.having.me}`, view = get().view, p = sharing() ? live.pair : null, shut = p && !live.spot.me ? taken(p, serverNow()) : 1, k = (rate: number) => 1 - Math.exp(-rate * dt);
    if (s.was !== key) { s.was = key; s.turn = 1; s.seatYaw = d.yaw; live.view.yaw = 0; s.vx = s.vz = 0; me.speed = 0; s.hop = -1; s.stood = now + 600; live.route = []; } // a key still held from walking up does not mean getting up again
    me.look = wrap(me.look + wrap(d.yaw - s.seatYaw)); s.seatYaw = d.yaw; const mate = this.bodies.partner && live.partner ? this.bodies.partner.rig.at('Bip01 Head') : null;
    if (s.turn > 0 && !lying) { const q = p && mate ? { look: p.action === 'photo' ? d.yaw : Math.atan2(mate.x - d.x, mate.z - d.z), pitch: p.action === 'photo' ? 0 : clamp(Math.atan2(mate.y - (d.ground + (live.spot.me ? 1.2 : 1.6)), Math.max(0.35, Math.hypot(mate.x - d.x, mate.z - d.z))), -0.5, 0.4) } : { look: d.yaw, pitch: -0.12 }, near = k(6); me.look = wrap(me.look + wrap(q.look - me.look) * near); me.pitch += (q.pitch - me.pitch) * near; s.turn -= dt; if (Math.abs(input.dx) + Math.abs(input.dy) > 12) s.turn = 0; }
    if (view === 'selfie') this.turn(view); else if (view !== 'sky') { const dx = input.dx * 0.0021, off = wrap(me.look - dx - d.yaw), reach = 1.32; if (lying) live.view.yaw = clamp(live.view.yaw - dx, -1.22, 1.22); me.look = wrap(d.yaw + (Math.abs(off) > reach ? THREE.MathUtils.lerp(off, Math.sign(off) * reach, k(8)) : off)); me.pitch = clamp(me.pitch - input.dy * 0.0021, -1.2, 1.1); input.dx = input.dy = 0; }
    if (!live.spot.me) { me.x = d.x; me.z = d.z; me.y = d.ground; } me.yaw = d.yaw; me.speed = d.speed;
    if (live.spot.me && !live.having.me && !live.pair && view !== 'sky' && (a.x || a.z || live.route[0]) && now - s.stood > 700) { s.stood = now; wish('stand', { x: d.x, z: d.z }); }
    if (!live.spot.me) sendMove(now);
    s.near += clamp((view === 'sky' ? 0 : 1) * shut - s.near, -dt / 0.5, dt / 0.5); const b = this.bodies.me; b?.update(dt, { ...d, talk: p && p.action.startsWith('kiss') ? 0 : live.talk.me });
    const q = THREE.MathUtils.smoothstep(s.near, 0, 1), stand = new THREE.Vector3(d.x, d.ground + (b?.eyeHeight ?? 1.6), d.z), eye = b ? b.eye().add(new THREE.Vector3(Math.sin(me.look), 0, Math.cos(me.look)).multiplyScalar(live.spot.me ? 0.1 : 0.02)) : stand;
    if (mate && p && !p.action.startsWith('kiss')) { const away = eye.clone().sub(mate).setY(0), far = away.length(); if (far < 0.3 && far > 0.001) eye.addScaledVector(away.normalize(), 0.3 - far); }
    if (s.near >= 1) this.calm.lerp(eye, k(9)); else this.calm.copy(eye); camera.position.lerpVectors(stand, this.calm, q);
    if (lying) { const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(clamp(0.95 + me.pitch, -0.2, 1.5), d.yaw + live.view.yaw, 0, 'YXZ')); camera.quaternion.copy(flat); camera.position.copy(b ? b.eye().add(new THREE.Vector3(0, 0.06, 0)) : stand); } else camera.rotation.set(me.pitch, me.look + Math.PI, 0, 'YXZ');
    this.lens(68 - 4 * q);
  }
  /** On the way, in a seat. Everything inside is worked out as if the vehicle stood still, and then moved with it. */
  private travel(dt: number, now: number): void {
    const flies = this.captain(), r = this.ride!, { camera, s } = this, me = live.me, view = get().view; if (r.own && atWheel() && view === 'eyes' && !input.dx && now - this.at.moved > 1200) { const q = Math.exp(-2.2 * dt * Math.min(1, Math.abs(wheel.v) / 4)); this.at.look *= q; me.pitch += (levelOf(r) - me.pitch) * (1 - q); } if (input.dx || input.dy) this.at.moved = now;
    if (view === 'eyes' || view === 'behind' || view === 'camera') { const z = view === 'camera' ? 1 / this.phone.zoom : 1; this.at.look = clamp(wrap(this.at.look - input.dx * 0.0021 * z), -2.2, 2.2); me.pitch = clamp(me.pitch - input.dy * 0.0021 * z, -1.1, 1); input.dx = input.dy = 0; } else if (view === 'selfie') { this.phone.yaw = clamp(this.phone.yaw + input.dx * 0.0012, -0.6, 0.6); this.phone.pitch = clamp(this.phone.pitch + input.dy * 0.0012, -0.2, 0.4); input.dx = input.dy = 0; }
    if (view === 'behind') set({ view: 'eyes' }); // in a seat one looks out, or sees it all from outside
    if (s.was !== live.ride.me) { s.was = live.ride.me; this.at.settling = true; s.stood = -1; this.at.look = r.kind === 'jet' && !flies ? (r.seat ? 0.75 : 1.02) : 0; me.pitch = r.kind === 'jet' ? (flies ? -0.24 : -0.1) : r.own ? levelOf(r) : 0; }
    const M = this.carrier; M.matrix.identity(); M.updateMatrixWorld(true);
    for (const w of ['me', 'partner'] as const) { const b = this.bodies[w]; if (!b) continue; const mine = this.seated(w); if (w === 'partner') b.root.visible = mine && !!live.partner; if (!mine) continue; if (b.root.parent !== M) M.add(b.root); const within = !r.open && view !== 'sky', seat = flies && w === 'me' ? CAPTAIN : seatIn(r, rideOf(live.ride[w])!.seat, within), [x, y, z] = seat, look = w === 'me' ? this.at.look : 0.2 * Math.sin(now / 5200), pose = w === 'me' ? me.pitch : 0; b.update(dt, { x, z, yaw: 0, look, pitch: pose, speed: 0, talk: live.talk[w], rest: { kind: 'sit', at: [x, y + 0.45, z], yaw: 0 }, ground: y, clip: null }); if (r.own && rideOf(live.ride[w])!.seat === 0) this.grip(b, r, seat, within); else if (flies && w === 'me') this.grip(b, r, seat, within, true); }
    const seat = flies ? CAPTAIN : seatIn(r, r.seat, !r.open && view !== 'sky'), head = this.bodies.me?.eye(), eye = head && head.y < seat[1] + 1.38 ? head.add(new THREE.Vector3(0, 0, 0.09)) : new THREE.Vector3(seat[0], seat[1] + 1.24, seat[2] + 0.1); // a body that is still sitting down would look out through the roof
    const off = this.calm.distanceTo(eye); if (off > 0.6 || s.stood === -1) { this.calm.copy(eye); s.stood = 0; } if (off > 0.14) this.at.settling = true; else if (off < 0.015) this.at.settling = false; if (this.at.settling) this.calm.lerp(eye, 1 - Math.exp(-9 * dt)); if (flies) this.deck?.update(r, now); if (r.kind === 'jet' && !flies) { this.calm.x = seat[0] + 0.13; this.calm.z = seat[2] + 0.06; } this.at.eye.copy(this.calm); if (r.open && r.seat) this.at.eye.add(PILLION);
    // Once the body sits, the eye holds still. It used to sway with the sitting body, and the edge of the window with it.
    // Whoever looks out of a window leans towards it.
    const lean = flies ? 0 : r.kind === 'jet' ? THREE.MathUtils.smoothstep(this.at.look, 0.55, 1.15) * (r.seat ? 0.34 : 0.2) : r.kind === 'bus' || r.kind === 'coach' ? THREE.MathUtils.smoothstep(this.at.look, 0.6, 1.2) * 0.12 : 0; this.at.eye.x += lean; this.at.eye.z += lean * 0.35;
    const shake = r.own ? (calmly.matches ? 0 : 0.0015 * Math.min(1, Math.abs(wheel.v) / 8) + 0.03 * wheel.bump) : r.going && !calmly.matches ? (r.kind === 'jet' ? (r.power > 0.5 && r.y < 4 ? 0.006 : 0.0012) : 0.003) : 0, tremble = shake * (Math.sin(now * 0.043) + Math.sin(now * 0.071 + 1));
    M.position.set(r.x, r.y + tremble, r.z); M.rotation.set(-r.pitch, r.yaw, r.roll, 'YXZ'); M.updateMatrix(); M.updateMatrixWorld(true);
    camera.position.copy(this.at.eye).applyMatrix4(M.matrix); camera.quaternion.setFromEuler(new THREE.Euler(me.pitch, this.at.look + Math.PI, 0, 'YXZ')).premultiply(M.quaternion); this.lens(68);
    Object.assign(me, { x: r.x, y: r.own ? Math.max(-0.5, Math.min(0.5, r.y)) : Math.max(0, r.y), z: r.z, yaw: r.yaw, speed: 0 }); me.look = wrap(r.yaw + this.at.look); sendMove(now);
  }
  /** Hands where they belong while driving: on the bars, or on the wheel. */
  private grip(b: Body, r: Ride, seat: readonly [number, number, number], within: boolean, yoke = false): void {
    const [x, y, z] = seat, bars = BARS[r.kind], t = clamp(r.steer, -0.5, 0.5), at = (side: number): [number, number, number] => { if (yoke) return [x + side * YOKE.wide * Math.cos(r.roll * 1.4), YOKE.up + 0.02 - side * YOKE.wide * Math.sin(r.roll * 1.4) * -1, z + YOKE.on - r.pitch * 0.25]; if (r.open && bars) { const [h, f, w] = bars; return [side * w * Math.cos(t), h - y, f - side * w * Math.sin(t)]; } const a = side * 1.25 - t * 1.6, bus = (within ? r.cabin : r.kind) === 'bus', R = bus ? 0.2 : 0.165, up = bus ? 0.98 : 0.82, on = bus ? 0.5 : 0.43; return [x + Math.sin(a) * R, up + Math.cos(a) * R * 0.75, z + on - Math.cos(a) * R * 0.35]; };
    b.touch({ ...CALM, contacts: [{ hand: 'L', to: 'space', offset: at(1), curl: 0.8, elbow: [0.7, -0.6, -0.2], fingers: [-0.25, 0.1, 1], palm: [0, -1, 0.1] }, { hand: 'R', to: 'space', offset: at(-1), curl: 0.8, elbow: [-0.7, -0.6, -0.2], fingers: [0.25, 0.1, 1], palm: [0, -1, 0.1] }] }, 1, b, { x: 0, z: 0, yaw: 0 });
  }
  private at = { moved: 0, look: 0, eye: new THREE.Vector3(), settling: true };
  private other(now: number, dt: number, flats: readonly Flat[]): void {
    const p: Pose | null = get().partner ? partnerPose(now) : null, b = this.bodies.partner; live.partnerAt = now; live.partner = p; if (!b) return;
    if (this.ride && this.seated('partner')) return; if (b.root.parent !== this.scene.scene) this.scene.scene.add(b.root);
    const r = p && live.ride.partner ? rideNow(live.ride.partner, live.trip, live.zone, serverNow()) : null; b.root.visible = !!p && (!live.ride.partner || !!r && r.city === this.city && r.kind !== 'jet'); if (!p || !b.root.visible) return;
    if (r) { const [x, y, z] = seatIn(r, r.seat, false), sin = Math.sin(r.yaw), cos = Math.cos(r.yaw), X = r.x + x * cos + z * sin, Z = r.z - x * sin + z * cos; p.x = X; p.z = Z; b.update(dt, { x: X, z: Z, yaw: r.yaw, look: r.yaw, pitch: 0, speed: 0, talk: live.talk.partner, rest: { kind: 'sit', at: [X, r.y + y + 0.45, Z], yaw: r.yaw }, ground: r.y + y, clip: null }); return; }
    const m = live.pair; b.update(Math.min(dt, 0.1), { ...driveOut('partner', this.plan, flats, p), talk: m?.action.startsWith('kiss') ? 0 : live.talk.partner });
  }
  /** Hands find each other, and what is eaten or drunk sits in them. */
  private hands(): void {
    const { me, partner } = this.bodies, m = live.pair, id = get().memberId, now = serverNow(); if (m && me && partner && live.partner && !live.spot.me) { const [a, b] = m.a === id ? [me, partner] : [partner, me]; join(m, a, b, now, m.action === 'hold_hands' ? (m.a === id ? live.me : live.partner) : null); }
    for (const w of ['me', 'partner'] as const) {
      const b = this.bodies[w], t = this.tools[w], plate = this.plates[w]; for (const o of Object.values(t)) o.visible = false; plate.visible = false; if (!b?.root.visible || this.ride) continue; const r = handsOut(w), q = live.spot[w] ? seatOf(this.plan, live.spot[w], w === 'me' ? live.me : live.partner ?? live.me) : null; if (!r || !q) continue;
      const on = { x: q.at[0], z: q.at[2], yaw: q.yaw }; if (q.pose === 'sit') { on.x += Math.sin(q.yaw) * 0.36; on.z += Math.cos(q.yaw) * 0.36; } if (r.contacts.length) b.touch(r, 1, this.bodies[w === 'me' ? 'partner' : 'me'] ?? b, on);
      const s = serviceById(live.having[w]); if (!s?.prop) continue; const tool = s.prop === 'plate' ? t.spoon : s.prop === 'book' ? t.book : t.cup, hand = b.rig.at('Bip01 R Hand').lerp(b.rig.at('Bip01 R Finger2'), 1.05); tool.visible = true; tool.position.copy(hand); tool.rotation.set(0, q.yaw, 0);
      if (s.prop === 'book') { tool.position.copy(b.rig.at('Bip01 R Hand')).add(b.rig.at('Bip01 L Hand')).multiplyScalar(0.5); tool.position.x += Math.sin(q.yaw) * 0.1; tool.position.z += Math.cos(q.yaw) * 0.1; tool.position.y += 0.05; tool.rotation.set(0.6, q.yaw + Math.PI, 0, 'YXZ'); }
      if (s.prop === 'plate') { const top = this.tableAt(live.spot[w], q); plate.visible = true; plate.rotation.y = q.yaw; if (top) plate.position.copy(top); else plate.position.copy(b.rig.at('Bip01 L Hand')).add(new THREE.Vector3(Math.sin(q.yaw) * 0.06, 0.05, Math.cos(q.yaw) * 0.06)); }
    }
  }
  private tableAt(spot: string, q: { at: readonly number[]; yaw: number }): THREE.Vector3 | null {
    const u = this.plan.unit(spot.split('#')[0] ?? ''); if (!u) return null; const x = q.at[0]! + Math.sin(q.yaw) * 0.5, z = q.at[2]! + Math.cos(q.yaw) * 0.5; for (const f of roomOf(u).items) if ((f.kind === 'table' || f.kind === 'round') && Math.hypot(f.x - x, f.z - z) < 0.75) return new THREE.Vector3(x, f.size[1] + 0.012, z); return null;
  }
  private lens(fov: number): void { const { camera } = this; if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); } }
  /** From above, or through the phone, instead of through my own eyes. */
  private look(view: string, dt: number): void {
    const { camera, sky, phone } = this, me = live.me, own = view === 'sky' || view === 'selfie' || (view === 'behind' && !this.ride); if (own) camera.layers.enable(HEAD_LAYER); else camera.layers.disable(HEAD_LAYER);
    if (view === 'sky') {
      if (!sky.on) { Object.assign(sky, { on: 1, x: me.x - Math.sin(me.look) * (this.ride ? 0 : 26), z: me.z - Math.cos(me.look) * (this.ride ? 0 : 26), yaw: this.ride ? (this.ride.own ? 0 : 0.6) : me.look, pitch: this.ride ? -0.28 : -0.62, high: this.ride?.kind === 'jet' ? 34 : this.ride ? (this.ride.kind === 'bus' ? 22 : this.ride.open ? 4 : 7) : 46 }); }
      sky.yaw = wrap(sky.yaw - input.dx * 0.0021); sky.pitch = clamp(sky.pitch - input.dy * 0.0021, -1.5, 0.35); input.dx = input.dy = 0; const a = axis();
      if (this.ride) { const r = this.ride, far = r.kind === 'jet' ? 30 + sky.high * 0.6 : 5 + sky.high * 0.5, yaw = r.yaw + sky.yaw, y = r.kind === 'jet' ? 4 : 1.2; if (!r.own) sky.high = clamp(sky.high * (1 - a.z * dt), 4, 260); else if (!input.dx && atWheel()) sky.yaw *= Math.exp(-dt * Math.min(1.4, Math.abs(wheel.v) / 6)); camera.position.set(r.x - Math.sin(yaw) * Math.cos(sky.pitch) * far, Math.max(1.2, r.y + y - Math.sin(sky.pitch) * far), r.z - Math.cos(yaw) * Math.cos(sky.pitch) * far); camera.lookAt(r.x, r.y + y, r.z); this.lens(60); return; }
      const v = (6 + sky.high * 0.55) * (a.hurry || (a as { run?: boolean }).run ? 2.6 : 1) * dt, fx = Math.sin(sky.yaw), fz = Math.cos(sky.yaw), edge = this.plan.city.half + 500; sky.x = clamp(sky.x + (fx * a.z - fz * a.x) * v, -edge, edge); sky.z = clamp(sky.z + (fz * a.z + fx * a.x) * v, -edge, edge);
      const y = this.shown.y + (sky.high - this.shown.y) * (1 - Math.exp(-3.5 * dt)); this.shown.y = this.shown.on ? y : me.y + 1.6 + 6; this.shown.on = true; camera.position.set(sky.x, this.shown.y, sky.z); camera.rotation.set(sky.pitch, sky.yaw + Math.PI, 0, 'YXZ'); this.lens(62); return;
    }
    sky.on = 0; this.shown.on = false;
    if (view === 'camera') { this.lens((2 * Math.atan(Math.tan((58 * Math.PI) / 360) / phone.zoom) * 180) / Math.PI); return; }
    if (view === 'selfie') this.selfie();
    if (view === 'behind' && !this.ride) this.behind(dt);
  }
  private shown = { y: 2, on: false }; /** How far behind me the eye stays, set by the wheel, and how far the walls let it. */ readonly trail = { far: 3.4, now: 0.6 };
  /** From behind, looking where I look. Walls push the eye closer, and it glides back when they are gone. */
  private behind(dt: number): void {
    const { camera, trail } = this, me = live.me, dir = camera.getWorldDirection(new THREE.Vector3()), side = new THREE.Vector3(-Math.cos(me.look), 0, Math.sin(me.look)), y0 = camera.position.y + 0.1; camera.position.y = y0;
    const right = this.ground.clear(camera.position.x, y0, camera.position.z, side.x, 0, side.z, 0.35); camera.position.addScaledVector(side, right);
    let far = this.ground.clear(camera.position.x, y0, camera.position.z, -dir.x, -dir.y, -dir.z, trail.far); const low = me.y + 0.25, top = this.unit ? me.y + 3 : Infinity; if (dir.y > 0.01) far = Math.min(far, (y0 - low) / dir.y); if (dir.y < -0.01) far = Math.min(far, (top - y0) / -dir.y);
    trail.now = far < trail.now ? far : trail.now + (far - trail.now) * (1 - Math.exp(-5 * dt)); camera.position.addScaledVector(dir, -Math.max(0.05, trail.now)); if (trail.now < 0.7) camera.layers.disable(HEAD_LAYER);
  }
  /** The phone at the end of my arm, looking back at me, and at the one beside me. */
  private selfie(): void {
    const { camera, phone, bodies: { me: b, partner } } = this; if (!b) return; const riding = !!this.ride, head = (q: Body) => q.eye(), mine = head(b), yaw = riding ? (this.ride!.yaw + phone.yaw) : (sharing() || live.spot.me ? this.s.seatYaw : live.me.look) + phone.yaw, near = partner?.root.visible && live.partner ? head(partner) : null, two = near && near.distanceTo(mine) < 1.5 ? near : null;
    const mid = two ? mine.clone().lerp(two, 0.42) : mine.clone(), far = two ? 0.86 : 0.7, dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), at = mine.clone().addScaledVector(dir, far).add(new THREE.Vector3(0, 0.04 + phone.pitch * 0.55, 0)); if (two) at.lerp(mid.clone().addScaledVector(dir, far), 0.4);
    // Across a table the phone stands at the side, where it has both of us.
    const across = two ? two.clone().sub(mine).setY(0) : null, apart = across?.length() ?? 0, body = b.at.yaw, faced = !!across && apart > 0.5 && (across.x * Math.sin(body) + across.z * Math.cos(body)) / apart > 0.5;
    if (faced && two) { mid.copy(mine).lerp(two, 0.5); const r = this.unit?.room, side = new THREE.Vector3(across!.z, 0, -across!.x).divideScalar(apart).applyAxisAngle(UP, phone.yaw - 0.25), back = Math.max(1.05, apart * 1.28), spare = (k: number) => { const q = mid.clone().addScaledVector(side, k * back); return r ? Math.min(q.x - r.x0, r.x1 - q.x, q.z - r.z0, r.z1 - q.z) : k; }; at.copy(mid).addScaledVector(side, (spare(1) >= spare(-1) ? 1 : -1) * Math.max(0.8, back + Math.min(0, Math.max(spare(1), spare(-1)) - 0.25))).add(new THREE.Vector3(0, 0.1 + phone.pitch * 0.55, 0)); }

    camera.position.copy(at); camera.up.copy(UP); camera.lookAt(mid.x, mid.y - (faced ? 0.16 : 0.07), mid.z); this.lens((faced ? 84 : two ? 74 : 66) / Math.sqrt(phone.zoom));
    if (!faced && !this.ride && !(live.pair && !live.pair.stopAt && live.pair.action !== 'photo')) { const w = b.at.yaw, x = at.x - b.at.x, z = at.z - b.at.z, lx = x * Math.cos(w) - z * Math.sin(w), lz = x * Math.sin(w) + z * Math.cos(w); b.touch({ at: [0, 0, 0], yaw: 0, clip: 'idle', spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], contacts: [{ hand: 'R', to: 'space', offset: [clamp(lx - 0.15, -0.55, 0.2), at.y - (live.me.y - this.up()) - 0.24, lz - 0.07], fingers: [0.2, 0.8, 0.4], palm: [0, 0, 1], curl: 0.45 }] }, 1, partner ?? b, { x: b.at.x, z: b.at.z, yaw: w }); }
    b.regard(at); if (two && partner) partner.regard(at); // everybody looks at the camera
  }
  /** Warm light where the shop is, or under the next street lamp, for whoever stands there. */
  private light(night: number): void { const u = this.unit, { lamp } = this, me = live.me; if (u) { lamp.position.set((u.room.x0 + u.room.x1) / 2, 3.1, (u.room.z0 + u.room.z1) / 2); lamp.intensity = 7; } else { lamp.position.set(me.x + 1.4, me.y + 3.6, me.z + 1.6); lamp.intensity = 5.5 * night; } }
  private cabin(night: number): void {
    const { renderer, camera, inside, scene } = this, near = camera.near, { light } = scene; inside.environment = scene.scene.environment; inside.environmentIntensity = scene.scene.environmentIntensity * 0.55; inside.environmentRotation.copy(scene.scene.environmentRotation); this.insideSun.color.copy(light.sun.color); this.insideSun.intensity = light.sun.intensity * 0.35; this.insideSun.position.copy(light.now.dir); this.insideSky.intensity = 0.5 + 0.4 * (1 - night);
    const r = this.ride!, seat = this.within, M = this.carrier; camera.near = 0.03; camera.far = 60; camera.updateProjectionMatrix();
    seat.projectionMatrix.copy(camera.projectionMatrix); seat.fov = camera.fov; seat.zoom = camera.zoom; M.matrixWorld.clone().invert().multiply(camera.matrixWorld).decompose(seat.position, seat.quaternion, seat.scale);
    const them = r.own ? null : this.streets.aboard(r.kind, this.crewOf(), [0, 1].map((k) => (SEATS[r.kind]?.[k] ?? 1)), seat); if (them) M.add(them);
    renderer.autoClear = false; if (r.cloud > 0.004) { const { uniforms: u } = this.mist.material; u.a!.value = r.cloud * 1.3; u.light!.value = 1 - 0.86 * night; u.time!.value = (performance.now() / 1000) % 600; this.mist.frustumCulled = false; renderer.render(this.mist, camera); }
    renderer.clearDepth(); renderer.render(inside, camera); renderer.autoClear = true; if (them) this.streets.group.add(them); camera.near = near; camera.far = 9500; camera.updateProjectionMatrix();
  }
  /** Our own eyes, in the frame of the vehicle. */ private within = new THREE.PerspectiveCamera();
  /** The same driver and the same people for both of us, all the way. */
  private crewOf(): number { const id = rideOf(live.ride.me)?.id ?? ''; let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % 100_000; }
  /** What the phone sees now, as a picture to keep. Upright for people, across for places. */
  snap(tall: boolean): string {
    const { renderer, camera, canvas } = this; renderer.info.reset(); renderer.render(this.scene.scene, camera); if (this.ride && !this.ride.open) this.cabin(this.scene.light.now.night); const W = canvas.width, H = canvas.height, r = tall ? 3 / 4 : 4 / 3, h = Math.min(H, W / r) * 0.92, w = h * r, out = document.createElement('canvas'), big = Math.min(1100, Math.max(w, h)); out.width = Math.round(tall ? big * r : big); out.height = Math.round(tall ? big : big / r); const c = out.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(canvas, (W - w) / 2, (H - h) / 2, w, h, 0, 0, out.width, out.height); return out.toDataURL('image/jpeg', 0.86);
  }
  /** What a picture of this place would be called. */
  placeName(): string { const { plan } = this, me = live.me; if (this.ride) return this.ride.kind === 'jet' ? 'In the air' : `On the way, ${plan.city.name}`; if (me.y > 2 && onRoof(me.x, me.z, 1)) return 'On our roof'; if (this.unit) return `${this.unit.name}, ${plan.city.name}`; const mark = plan.marks.find((m) => Math.hypot(m.x - me.x, m.z - me.z) < m.r + 60); if (mark) return `${mark.name}, ${plan.city.name}`; if (Math.hypot(FRONT_DOOR.x - me.x, FRONT_DOOR.z - me.z) < 30) return 'In front of our house'; const u = unitsNear(plan, me, 8)[0]; return u ? `Near ${u.name}, ${plan.city.name}` : plan.city.name; }
  get streetsNear() { return this.streets.near; }
  dispose(): void {
    this.gone = true; this.deck?.dispose(); cancelAnimationFrame(this.raf); for (const l of this.loads) l.abort(); for (const w of ['me', 'partner'] as const) { if (live.body[w] === this.given[w]) live.body[w] = this.home[w]; this.bodies[w]?.dispose(); } this.streets.dispose(); this.drops.dispose(); this.mist.geometry.dispose(); this.mist.material.dispose(); this.scene.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); // a browser gives out only a few of these
  }
}
