import { GARAGE_PLACES, MODELS, PAINTS, ROAD, isCity, isModel, outline, ownRide, type CityId, type Flat, type Model } from '@s2t/shared/city';
import { partnerPose } from '../net/session';
import { live } from '../world';
import type { Ride } from './rides';
import type { VehicleKind } from './life/vehicles';
import type { Ground } from './walk';

/** One of our own vehicles, or one lent for a job, as the server tells it. */
export type CarView = { model: string; paint: number; owner: string; lent: string; slot: number; city: string; x: number; z: number; yaw: number; speed: number; steer: number };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** What I am driving. My own browser works out how it moves, the server looks whether that can be, and my partner sees it a moment later. */
export const wheel = { id: '', x: 0, y: 0, z: 0, yaw: 0, v: 0, steer: 0, pitch: 0, roll: 0, run: 0, braking: false, /** How hard it has just hit something, 0 to 1. */ bump: 0 };
export const atWheel = (): string => { const r = ownRide(live.ride.me); return r?.seat === 0 ? r.id : ''; };
export const modelNow = (id: string): Model | null => { const c = live.cars.get(id); return c && isModel(c.model) ? MODELS[c.model] : null; };

type Pedals = { /** 1 ahead, -1 back. */ gas: number; /** 1 to the left. */ turn: number; brake: boolean };
/** One step at the wheel: a simple car on two axles, with grip that lets it turn less the faster it goes. */
export function drive(id: string, p: Pedals, dt: number, ground: Ground, flats: readonly Flat[]): void {
  const m = modelNow(id), c = live.cars.get(id), w = wheel; if (!m || !c) return;
  if (w.id !== id) Object.assign(w, { id, x: c.x, z: c.z, y: ROAD, yaw: c.yaw, v: 0, steer: 0, pitch: 0, roll: 0, braking: false, bump: 0 });
  const put = live.correct; if (put) { Object.assign(w, { x: put.x, z: put.z, yaw: put.yaw ?? w.yaw, v: 0 }); live.placed = put.n; live.correct = null; }
  const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; for (let k = 0; k < n; k++) step(w, m, p, h, ground, flats);
  w.run += w.v * dt; w.bump *= Math.exp(-5 * dt);
}
function step(w: typeof wheel, m: Model, p: Pedals, h: number, ground: Ground, flats: readonly Flat[]): void {
  const back = Math.min(5, m.top * 0.3); w.braking = p.brake || (p.gas < 0 && w.v > 0.4);
  if (p.brake) w.v -= Math.sign(w.v) * Math.min(Math.abs(w.v), m.brake * 1.15 * h);
  else if (p.gas > 0) w.v += w.v < 0 ? m.brake * h : m.pull * p.gas * Math.max(0, 1 - (w.v / m.top) ** 2) * h;
  else if (p.gas < 0) w.v = w.v > 0.2 ? Math.max(0, w.v + m.brake * p.gas * h) : Math.max(-back, w.v + m.pull * 0.7 * p.gas * h);
  else w.v -= Math.sign(w.v) * Math.min(Math.abs(w.v), (0.7 + Math.abs(w.v) * 0.06) * h);
  const most = Math.min(0.62, Math.atan((m.base * (m.small ? 7.5 : 6.5)) / Math.max(4, w.v * w.v))); w.steer += clamp(p.turn * most - w.steer, -1.6 * h, 1.6 * h);
  const from = { x: w.x, z: w.z, yaw: w.yaw }, turn = (w.v / m.base) * Math.tan(w.steer); w.yaw = wrap(w.yaw + turn * h); w.x += Math.sin(w.yaw) * w.v * h; w.z += Math.cos(w.yaw) * w.v * h;
  const [half] = m.half, along = outline(m);
  for (let k = 0; k < 4; k++) { // its circles, out of whatever they stand in
    let dx = 0, dz = 0, spin = 0, hits = 0; for (const d of along) { const s = Math.sin(w.yaw), c = Math.cos(w.yaw), q = { x: w.x + s * d, y: 0, z: w.z + c * d }, x = q.x, z = q.z; ground.push(q, 0, half); const ox = q.x - x, oz = q.z - z; if (Math.hypot(ox, oz) < 1e-4) continue; hits++; if (Math.hypot(ox, oz) > Math.hypot(dx, dz)) { dx = ox; dz = oz; } spin += (d * (c * ox - s * oz)) / (m.half[1] * m.half[1] * 1.6); }
    if (!hits) break; w.x += dx; w.z += dz; w.yaw = wrap(w.yaw + clamp(spin / hits, -0.03, 0.03));
    if (k === 3) { Object.assign(w, from); w.bump = Math.max(w.bump, Math.min(1, Math.abs(w.v) / 9)); w.v *= -0.12; return; }
  }
  const s = Math.sin(w.yaw), c = Math.cos(w.yaw), floor = (d: number) => ground.floor({ x: w.x + s * d, y: 0.1, z: w.z + c * d }, flats), f = floor(m.base / 2), r = floor(-m.base / 2);
  if (Math.min(f, r, floor(0)) < -0.3 || Math.max(f, r) > 0.7 || Math.max(Math.abs(w.x), Math.abs(w.z)) > ground.plan.city.half + 38) { Object.assign(w, from); w.bump = Math.max(w.bump, Math.min(1, Math.abs(w.v) / 9)); w.v *= -0.12; return; }
  const real = ((w.x - from.x) * s + (w.z - from.z) * c) / h; if (Math.abs(real) < Math.abs(w.v) * 0.985 - 0.05) { const lost = Math.abs(w.v) - Math.max(0, real * Math.sign(w.v)); if (lost > 1.5) w.bump = Math.max(w.bump, Math.min(1, lost / 9)); w.v = Math.sign(w.v) * Math.max(0, real * Math.sign(w.v)); }
  const ease = 1 - Math.exp(-14 * h), lean = m.small ? -0.85 : 0.16; w.y += ((f + r) / 2 - w.y) * ease; w.pitch += (Math.atan2(f - r, m.base) - w.pitch) * ease; w.roll += (clamp(Math.atan((w.v * turn) / 9.8) * lean, -0.6, 0.6) - w.roll) * (1 - Math.exp(-7 * h));
}

const rolled = new Map<string, { x: number; z: number; run: number }>(), BUS = 0xc23a2b;
/** Which kind of cabin one sees around oneself. Two wheels have none. */
const CABIN: Partial<Record<VehicleKind, VehicleKind>> = { bus: 'bus', taxi: 'taxi' };
/** Where one of our own is, and how it looks. `now` is this browser's own clock. */
export function ownAt(id: string, now: number): Ride | null {
  const c = live.cars.get(id), m = modelNow(id); if (!c || !m) return null; const kind = m.shape as VehicleKind, small = m.small;
  let x = c.x, y = ROAD, z = c.z, yaw = c.yaw, v = c.speed, steer = c.steer * 0.6, pitch = 0, roll = 0, braking = false;
  if (c.slot >= 0) { const s = GARAGE_PLACES[c.slot]!; x = s.x; z = s.z; yaw = s.yaw; y = 0.02; v = steer = 0; }
  else if (atWheel() === id && wheel.id === id) ({ x, y, z, yaw, v, steer, pitch, roll, braking } = wheel);
  else if (ownRide(live.ride.partner)?.id === id && ownRide(live.ride.partner)!.seat === 0) { const p = partnerPose(now); if (p) { x = p.x; z = p.z; yaw = p.yaw; y = Math.max(ROAD, Math.min(0.5, p.y)); } if (small) roll = clamp(Math.atan((v * v * Math.tan(steer)) / m.base / 9.8) * -0.85, -0.6, 0.6); }
  let r = rolled.get(id); if (!r) rolled.set(id, (r = { x, z, run: 0 })); const far = Math.hypot(x - r.x, z - r.z); if (far < 20) r.run += far * (v < 0 ? -1 : 1); r.x = x; r.z = z;
  const city = isCity(c.city) ? c.city : isCity(live.zone) ? live.zone : ('kolkata' as CityId);
  return { kind, colour: kind === 'bus' ? BUS : PAINTS[c.paint % PAINTS.length]!.hex, x, y, z, yaw, pitch, roll, run: r.run, steer, braking, city, cloud: 0, veil: 0, going: Math.abs(v) > 0.3, left: 0, power: Math.min(1, Math.abs(v) / m.top), own: id, open: small, cabin: small ? undefined : CABIN[kind] ?? 'cab', off: !live.ride.me.startsWith(`own:${id}/`) && !live.ride.partner.startsWith(`own:${id}/`) };
}
/** Kilometres an hour, for the dial. */
export const pace = (): number => { const id = atWheel(), r = ownRide(live.ride.me); return Math.round(Math.abs(id ? wheel.v : (r && live.cars.get(r.id)?.speed) || 0) * 3.6); };
