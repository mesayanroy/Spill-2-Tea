import * as THREE from 'three';

/** One stop of the flight over the city: where the eye is, what it looks at, the hour, and how much of the drawing has become real. */
type Stop = { p: number; at: readonly [number, number, number]; to: readonly [number, number, number]; fov: number; hour: number; /** Metres around our house that stand upright. */ up: number; /** Metres that have their colours. */ paint: number };
const STOPS: readonly Stop[] = [
  { p: 0, at: [-150, 860, 48], to: [-150, 0, 40], fov: 42, hour: 11, up: 0, paint: 0 },
  { p: 0.07, at: [-150, 850, 60], to: [-150, 0, 40], fov: 42, hour: 11, up: 0, paint: 0 },
  { p: 0.2, at: [-250, 400, 430], to: [-90, 0, 30], fov: 44, hour: 11, up: 900, paint: 0 },
  { p: 0.3, at: [-60, 230, 420], to: [10, 0, 40], fov: 50, hour: 10.6, up: 2600, paint: 60 },
  { p: 0.42, at: [150, 120, 330], to: [70, 0, 60], fov: 54, hour: 10, up: 9000, paint: 1300 },
  { p: 0.52, at: [96, 34, 330], to: [97, 6, 210], fov: 58, hour: 11.5, up: 9000, paint: 9000 },
  { p: 0.6, at: [97.5, 5.2, 262], to: [97.5, 5.4, 150], fov: 62, hour: 13.5, up: 9000, paint: 9000 },
  { p: 0.68, at: [97.5, 5.6, 120], to: [96, 7, 0], fov: 62, hour: 15.5, up: 9000, paint: 9000 },
  { p: 0.76, at: [130, 120, -30], to: [-40, 86, -420], fov: 58, hour: 16.8, up: 9000, paint: 9000 },
  { p: 0.86, at: [-60, 190, -170], to: [-460, 60, 60], fov: 54, hour: 17.7, up: 9000, paint: 9000 },
  { p: 0.94, at: [58, 17, 72], to: [39, 2, 14], fov: 52, hour: 18.3, up: 9000, paint: 9000 },
  { p: 1, at: [38.2, 2.3, 38], to: [38.6, 3.2, 20], fov: 58, hour: 18.75, up: 9000, paint: 9000 },
];
const line = (k: 'at' | 'to') => STOPS.map((s) => new THREE.Vector3(...s[k]));
/** A smooth curve through the stops that never overshoots: flat where neighbours agree. */
function through(v: readonly number[], i: number, u: number): number {
  const x = (k: number) => STOPS[Math.min(STOPS.length - 1, Math.max(0, k))]!.p, y = (k: number) => v[Math.min(v.length - 1, Math.max(0, k))]!, slope = (k: number) => { const a = (y(k) - y(k - 1)) / Math.max(1e-6, x(k) - x(k - 1)), b = (y(k + 1) - y(k)) / Math.max(1e-6, x(k + 1) - x(k)); return k <= 0 || k >= v.length - 1 || a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const h = x(i + 1) - x(i), a = y(i), b = y(i + 1), m = slope(i) * h, n = slope(i + 1) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * b + (u3 - u2) * n;
}
const AT = line('at'), TO = line('to'), rows = { ax: AT.map((v) => v.x), ay: AT.map((v) => Math.log(v.y)), az: AT.map((v) => v.z), tx: TO.map((v) => v.x), ty: TO.map((v) => v.y), tz: TO.map((v) => v.z), fov: STOPS.map((s) => s.fov), hour: STOPS.map((s) => s.hour), up: STOPS.map((s) => Math.sqrt(s.up)), paint: STOPS.map((s) => Math.sqrt(s.paint)) };
export type View = { at: THREE.Vector3; to: THREE.Vector3; fov: number; hour: number; up: number; paint: number };
/** What is seen after scrolling a part `p` of the page. */
export function viewAt(p: number, out: View): View {
  const q = Math.min(0.99999, Math.max(0, p)); let i = 0; while (i < STOPS.length - 2 && STOPS[i + 1]!.p <= q) i++; const u = (q - STOPS[i]!.p) / (STOPS[i + 1]!.p - STOPS[i]!.p), f = (k: keyof typeof rows) => through(rows[k], i, u);
  out.at.set(f('ax'), Math.exp(f('ay')), f('az')); out.to.set(f('tx'), f('ty'), f('tz')); out.fov = f('fov'); out.hour = f('hour'); out.up = f('up') ** 2; out.paint = f('paint') ** 2; return out;
}
export const newView = (): View => ({ at: new THREE.Vector3(), to: new THREE.Vector3(), fov: 50, hour: 11, up: 0, paint: 0 });
