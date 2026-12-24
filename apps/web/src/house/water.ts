import { toHouse, type HouseObject } from '@s2t/shared';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** A thick, closed layer of foam. It fills the tub to the rim, so only heads and shoulders show above it. */
export function bathFoam(o: HouseObject) {
  const [w, h, d] = o.model.size, list: THREE.BufferGeometry[] = [], n = 150, golden = 2.39996;
  const ball = new THREE.IcosahedronGeometry(1, 2);
  for (let i = 0; i < n; i++) {
    const q = Math.sqrt((i + 0.5) / n), a = i * golden, c = Math.cos(a), s = Math.sin(a), round = (Math.abs(c) ** 3.2 + Math.abs(s) ** 3.2) ** (-1 / 3.2), r = 0.075 + 0.05 * Math.abs(Math.sin(i * 3.7));
    list.push(ball.clone().scale(r, r * (0.55 + 0.35 * Math.abs(Math.sin(i * 5.1))), r).translate(c * q * round * (w / 2 - 0.15), Math.sin(i * 2.3) * 0.012, s * q * round * (d / 2 - 0.15)));
  }
  const base = new THREE.CylinderGeometry(1, 0.95, 0.06, 40).scale(w / 2 - 0.13, 1, d / 2 - 0.13).toNonIndexed();
  const mesh = new THREE.Mesh(mergeGeometries([...list, base]), new THREE.MeshStandardMaterial({ color: '#fdfbf7', roughness: 0.75, emissive: '#fff6ea', emissiveIntensity: 0.12 }));
  mesh.receiveShadow = true; mesh.rotation.y = o.yaw;
  let k = 0;
  return {
    mesh,
    update(on: boolean, seen: boolean, dt: number, now: number) {
      k += THREE.MathUtils.clamp((on ? 1 : 0) - k, -dt / 3, dt / 0.25); // there before anybody sits down
      mesh.visible = seen && k > 0.01;
      mesh.position.set(...toHouse(o, [0, h - 0.015 - (1 - k) * 0.42 + Math.sin(now / 900) * 0.004, 0]));
    },
  };
}

const puff = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!, f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    f.addColorStop(0, 'rgba(255,255,255,.5)'); f.addColorStop(0.5, 'rgba(255,255,255,.18)'); f.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = f; g.fillRect(0, 0, 64, 64);
    return (t = new THREE.CanvasTexture(c));
  };
})();
/** Warm steam over a shower or a bath. */
export class Steam {
  readonly points: THREE.Points;
  private k = 0;
  private t = 0;
  private seeds: number[][];
  constructor(private o: Pick<HouseObject, 'at' | 'yaw' | 'model'>, count = 46, private rise = 1.5, private from = o.model.kind === 'tub' ? 0.55 : 0.4) {
    this.seeds = Array.from({ length: count }, (_, i) => [((i * 0.618) % 1) - 0.5, ((i * 0.377) % 1) - 0.5, (i * 0.754) % 1]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ map: puff(), size: 0.75, transparent: true, opacity: 0, depthWrite: false, color: '#fbf6f0' }));
    this.points.frustumCulled = false; this.points.position.set(...o.at); this.points.rotation.y = o.yaw;
  }
  update(on: boolean, seen: boolean, dt: number) {
    this.k += THREE.MathUtils.clamp((on ? 1 : 0) - this.k, -dt / 4, dt / 1.2);
    this.points.visible = seen && this.k > 0.01;
    if (!this.points.visible) return;
    this.t += dt;
    const p = this.points.geometry.getAttribute('position'), [w, , d] = this.o.model.size;
    for (const [i, s] of this.seeds.entries()) { const u = (s[2]! + this.t * 0.11) % 1; p.setXYZ(i, s[0]! * w * (0.8 + u * 0.6) + Math.sin(this.t * 0.6 + i) * 0.06, this.from + u * this.rise, s[1]! * d * (0.8 + u * 0.6)); }
    p.needsUpdate = true;
    (this.points.material as THREE.PointsMaterial).opacity = this.k * 0.5;
  }
}
