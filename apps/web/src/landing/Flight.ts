import * as THREE from 'three';
import { CityScene } from '../city/engine/engine';
import { U } from '../city/engine/shade';
import { Streets } from '../city/streets';
import type { Quality } from '../quality';
import { newView, viewAt } from './path';

const jet = { kind: 'jet' as const, colour: 0xb5533c, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, run: 0, steer: 0, braking: false, inside: false };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** The city behind the first page. Scrolling moves the eye along its path, and turns the drawing into the place itself. */
export class Flight {
  private renderer: THREE.WebGLRenderer; private camera = new THREE.PerspectiveCamera(42, 1, 1, 9500); private city: CityScene; private streets: Streets | null = null; private raf = 0; private last = 0; private gone = false; private view = newView(); private p = 0; private sun = 0; private slow = { sum: 0, n: 0, scale: 1 };
  /** Where the page has been scrolled to, 0 to 1. */ wanted = 0; /** The menu is open: the picture holds still at our gate. */ rest = false; frames = 0;
  readonly ready: Promise<void>;
  constructor(readonly canvas: HTMLCanvasElement, private quality: Quality) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' }); this.renderer.info.autoReset = false;
    U.grown.value = 0; U.coloured.value = 0; this.city = new CityScene('kolkata', this.renderer, quality, new THREE.Vector3(41, 1.6, 29), true); this.ready = this.city.ready;
    // People and cars come once the first picture stands.
    void this.city.ready.then(() => { if (this.gone) return; const s = new Streets(quality); void s.ready.then(async () => { if (this.gone) { s.dispose(); return; } await this.renderer.compileAsync(s.group, this.camera, this.city.scene).catch(() => undefined); if (this.gone) { s.dispose(); return; } s.group.visible = false; this.city.scene.add(s.group); this.streets = s; }); });
    this.raf = requestAnimationFrame(this.frame);
  }
  private frame = (now: number): void => {
    if (this.gone) return; this.raf = requestAnimationFrame(this.frame); const raw = Math.min(0.25, (now - this.last) / 1000 || 0.016); this.last = now; if (document.hidden) return;
    const { renderer, camera, city, view } = this, dt = Math.min(raw, 0.05), clock = Date.now() / 1000; this.size(raw);
    this.p += (this.wanted - this.p) * (calm.matches ? 1 : 1 - Math.exp(-dt * 4.2)); viewAt(this.p, view); this.sun = view.hour;
    camera.fov = view.fov * (camera.aspect < 1 ? 1.35 : 1); camera.near = view.at.y > 60 ? 1 : 0.12; camera.position.copy(view.at); camera.up.set(0, 1, 0); camera.lookAt(view.to); camera.updateProjectionMatrix();
    U.grown.value = view.up; U.coloured.value = view.paint; const { streets } = this;
    if (streets) {
      const on = view.paint > 500; streets.group.visible = on;
      if (on) { const k = (this.p - 0.68) / 0.2, a = -0.62, away = (k - 0.42) * 900; Object.assign(jet, { x: -120 + Math.sin(a) * away, y: 118 + k * 60, z: -330 + Math.cos(a) * -away * 0.35, yaw: Math.atan2(Math.sin(a), -Math.cos(a) * 0.35), pitch: 0.1, roll: 0 });
        streets.update(city.plan, { now: clock, hour: this.sun, rain: 0, night: city.light.now.night, at: camera.position, camera, dt, walkers: [], me: { x: 0, y: 99, z: 0, yaw: 0, driving: false }, ours: k > -0.2 && k < 1.3 ? [jet] : [], seats: [], hide: -1 }); }
    }
    renderer.info.reset(); city.update(camera, this.sun, 0, 0, now / 1000); renderer.render(city.scene, camera); this.frames++;
  };
  /** Fits the window. A device that cannot keep up gets fewer dots. */
  private size(raw: number): void {
    const { canvas, renderer, slow } = this, w = canvas.clientWidth, h = canvas.clientHeight; slow.sum += raw; if (++slow.n >= 50) { const ms = (slow.sum / slow.n) * 1000; if (this.frames > 200 && ms > 27) slow.scale = Math.max(0.5, slow.scale * 0.85); slow.sum = slow.n = 0; }
    const d = Math.min(devicePixelRatio, this.quality === 'high' ? 1.5 : 1.25) * (this.quality === 'low' ? 0.8 : 1) * slow.scale, W = Math.floor(w * d), H = Math.floor(h * d); if (!w || (canvas.width === W && canvas.height === H)) return; renderer.setPixelRatio(d); renderer.setSize(w, h, false); this.camera.aspect = w / h;
  }
  /** At once, for pictures and for coming back to the menu. */
  jump(p: number): void { this.wanted = this.p = p; }
  dispose(): void { this.gone = true; cancelAnimationFrame(this.raf); this.streets?.dispose(); this.city.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); U.grown.value = U.coloured.value = 1e6; }
}
