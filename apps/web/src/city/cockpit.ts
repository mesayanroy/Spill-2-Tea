import * as THREE from 'three';
import type { Ride } from './rides';
import { VEHICLES } from './life/vehicles';

/** Where the captain sits, and from there how far ahead and how high the yoke is. */
const [side, up, on] = VEHICLES.jet.seats[0]!; export const CAPTAIN = [Math.abs(side), up, on] as const;
export const YOKE = { up: 0.9, on: 0.46, wide: 0.17 } as const;
const paint = (hex: number, rough = 0.8, metal = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal });

/** The front of our plane from within: windows, screens that tell the truth, levers that follow the power. Everything is made here from simple shapes. */
export class Cockpit {
  readonly group = new THREE.Group(); private yoke = new THREE.Group(); private levers = new THREE.Group(); private at = 0;
  private sheet = document.createElement('canvas'); private map: THREE.CanvasTexture;
  constructor() {
    const g = this.group, [px, py, pz] = CAPTAIN, dark = paint(0x454c55), grey = paint(0x6d7680), pale = paint(0xb9b4a6), black = paint(0x23272c, 0.6), steel = paint(0x9aa0a6, 0.35, 0.8), eye = py + 1.26;
    g.name = 'cockpit'; g.position.set(0, 0, 0);
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, to: THREE.Object3D = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); to.add(o); return o; };
    const bar = (a: [number, number, number], b: [number, number, number], r: number, m: THREE.Material) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), o = new THREE.Mesh(new THREE.CapsuleGeometry(r, p.distanceTo(q), 4, 10), m); o.position.copy(p).lerp(q, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize()); g.add(o); };
    // The panel with its shade above, the pedestal between the seats, and the floor.
    this.sheet.width = 1024; this.sheet.height = 256; this.map = new THREE.CanvasTexture(this.sheet); this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 4;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 0.49), new THREE.MeshBasicMaterial({ map: this.map, toneMapped: false })); face.position.set(0, eye - 0.47, pz + 0.83); face.rotation.set(-0.16, Math.PI, 0, 'YXZ'); g.add(face);
    box(2.3, 0.72, 0.1, dark, 0, eye - 0.56, pz + 0.885, 0.16); box(2.3, 0.045, 0.42, black, 0, eye - 0.2, pz + 0.86, 0.06); box(0.44, 0.62, 0.95, dark, 0, py + 0.36, pz + 0.42); box(2.6, 0.05, 2.2, grey, 0, py - 0.02, pz + 0.2);
    for (let k = 0; k < 12; k++) box(0.03, 0.012, 0.03, k % 5 === 0 ? paint(0xd99a2b) : pale, -0.15 + (k % 4) * 0.1, py + 0.677, pz + 0.05 + Math.floor(k / 4) * 0.08);
    // Between the windows, and round them.
    const top = eye + 0.36, sill = eye - 0.21; bar([0, sill, pz + 1.12], [0, top, pz + 0.78], 0.035, pale); for (const s of [-1, 1]) { bar([s * 0.98, sill, pz + 0.98], [s * 0.82, top, pz + 0.66], 0.045, pale); bar([s * 1.24, sill, pz + 0.18], [s * 1.02, top, pz + 0.1], 0.05, pale); bar([s * 0.98, sill, pz + 0.98], [s * 1.24, sill, pz + 0.18], 0.04, pale); bar([s * 1.24, sill, pz + 0.18], [s * 1.26, sill, pz - 0.7], 0.04, pale); bar([s * 0.82, top, pz + 0.66], [s * 1.02, top, pz + 0.1], 0.04, pale); bar([0, top, pz + 0.78], [s * 0.82, top, pz + 0.66], 0.04, pale); box(0.05, 1.1, 1.8, grey, s * 1.3, py + 0.48, pz + 0.1); box(0.05, 0.65, 0.8, pale, s * 1.2, eye + 0.1, pz - 0.75); }
    box(2.1, 0.05, 1.5, pale, 0, top + 0.05, pz - 0.05); box(0.62, 0.05, 0.66, dark, 0, top + 0.01, pz + 0.14); for (let k = 0; k < 20; k++) box(0.022, 0.02, 0.022, k % 7 === 2 ? paint(0x6fbf73) : pale, -0.22 + (k % 5) * 0.11, top - 0.02, pz - 0.08 + Math.floor(k / 5) * 0.13);
    // The other seat, the yokes and the levers.
    for (const s of [1]) { box(0.5, 0.12, 0.5, black, -px * s, py + 0.42, pz); box(0.5, 0.72, 0.12, black, -px * s, py + 0.8, pz - 0.28, -0.12); box(0.26, 0.2, 0.1, black, -px * s, py + 1.28, pz - 0.35, -0.12); }
    const y = this.yoke; y.position.set(px, py + YOKE.up, pz + YOKE.on); box(0.26, 0.05, 0.045, black, 0, -0.03, 0.02, 0, 0, 0, y); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.13, 4, 10), black); h.position.set(s * YOKE.wide, 0.02, 0); h.rotation.z = -s * 0.12; y.add(h); box(0.1, 0.045, 0.045, black, s * 0.125, -0.035, 0.01, 0, 0, s * 0.35, y); } const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 10), steel); post.rotation.x = Math.PI / 2; post.position.set(0, -0.03, 0.23); y.add(post); g.add(y);
    const l = this.levers; l.position.set(0, py + 0.66, pz + 0.5); for (const s of [-1, 1]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.17, 8), steel), knob = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.035, 4, 8), black); rod.position.set(s * 0.035, 0.085, 0); knob.rotation.z = Math.PI / 2; knob.position.set(s * 0.035, 0.18, 0); l.add(rod, knob); } g.add(l);
  }
  /** Follows the flight. The screens are drawn a few times a second. */
  update(r: Ride, now: number): void {
    this.levers.rotation.x = -0.5 + r.power * 1.05; this.yoke.rotation.z = r.roll * 1.4; this.yoke.position.z = CAPTAIN[2] + YOKE.on - r.pitch * 0.25;
    if (now - this.at < 110) return; this.at = now; const c = this.sheet.getContext('2d')!; c.fillStyle = '#1c2026'; c.fillRect(0, 0, 1024, 256);
    const speed = Math.round(r.y > 3 ? 240 + Math.min(210, r.y * 0.5) : r.power * 250 * (r.going ? 1 : 0)), high = Math.round(Math.max(0, r.y - 3) * 3.28);
    for (const x of [24, 772]) { // the horizon, with speed on the left of it and height on the right
      c.save(); c.beginPath(); c.roundRect(x, 18, 228, 220, 10); c.clip(); c.translate(x + 114, 128); c.rotate(-r.roll); const k = r.pitch * 330; c.fillStyle = '#3f8fd0'; c.fillRect(-250, -400 + k, 500, 400); c.fillStyle = '#8a5a2c'; c.fillRect(-250, k, 500, 400); c.fillStyle = '#fff'; c.fillRect(-200, k - 1, 400, 2.5); for (const q of [-20, -10, 10, 20]) c.fillRect(-22, k - q * 5.8, 44, 1.6); c.restore();
      c.fillStyle = '#ffd34d'; c.fillRect(x + 62, 126, 36, 5); c.fillRect(x + 130, 126, 36, 5); c.fillRect(x + 111, 125, 6, 6); c.fillStyle = 'rgb(10 14 18 / 0.72)'; c.fillRect(x, 18, 46, 220); c.fillRect(x + 178, 18, 50, 220); c.fillStyle = '#fff'; c.font = "600 19px 'Figtree Variable', sans-serif"; c.textAlign = 'center'; c.fillText(String(speed), x + 23, 135); c.fillText(String(high), x + 203, 135); c.fillStyle = '#7fd6a0'; c.font = "13px 'Figtree Variable', sans-serif"; c.fillText('km/h', x + 23, 34); c.fillText('feet', x + 203, 34);
    }
    c.fillStyle = '#0b1014'; for (const x of [268, 520]) { c.beginPath(); c.roundRect(x, 18, 236, 220, 10); c.fill(); } c.strokeStyle = '#4fc3d9'; c.lineWidth = 1.5; for (const q of [40, 80, 120]) { c.beginPath(); c.arc(386, 212, q, Math.PI, 0); c.stroke(); } c.strokeStyle = '#e77ad1'; c.lineWidth = 3; c.beginPath(); c.moveTo(386, 212); c.lineTo(386 + Math.sin(-r.roll) * 60, 130); c.lineTo(402, 44); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(386, 198); c.lineTo(378, 218); c.lineTo(394, 218); c.fill(); c.font = "600 17px 'Figtree Variable', sans-serif"; c.textAlign = 'left'; c.fillText(`${Math.ceil(r.left)} s to the gate`, 282, 42);
    for (const [i, x] of [579, 697].entries()) { c.strokeStyle = '#59616b'; c.lineWidth = 9; c.beginPath(); c.arc(x, 112, 40, Math.PI * 0.75, Math.PI * 2.1); c.stroke(); c.strokeStyle = r.power > 0.93 ? '#ffd34d' : '#7fd6a0'; c.beginPath(); c.arc(x, 112, 40, Math.PI * 0.75, Math.PI * (0.75 + 1.35 * Math.max(0.12, r.power))); c.stroke(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText(`${Math.round(Math.max(0.12, r.power) * 100)}`, x, 118); c.fillText(`Engine ${i + 1}`, x, 186); }
    this.map.needsUpdate = true;
  }
  dispose(): void { this.map.dispose(); this.group.traverse((o) => { if (o instanceof THREE.Mesh) { (o.geometry as THREE.BufferGeometry).dispose(); (o.material as THREE.Material).dispose(); } }); }
}
