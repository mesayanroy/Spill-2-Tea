import { isCity } from '@s2t/shared/city';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { Quality } from '../quality';
import { CityScene } from '../city/engine/engine';

/** Pictures of a city from anywhere: ?city=kolkata&at=41,1.6,29&look=yaw,pitch in degrees&hour=16&rain=0&q=medium&fov=68. `shoot(query)` takes the next one. */
export function CityLab() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!, w = window as unknown as { shoot: (q: string) => void; shotReady: number; shotInfo: unknown; gpu: string; lab: unknown }, renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }), camera = new THREE.PerspectiveCamera(68, 1, 0.12, 9500);
    let city: CityScene | null = null, key = '', hour = 16, rain = 0, count = 0, raf = 0, gone = false, times: number[] = [], drift = 0; w.shotReady = 0;
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); w.gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    const set = async (query: string) => {
      const q = new URLSearchParams(query), id = q.get('city') ?? 'kolkata', nums = (k: string, d: string) => (q.get(k) ?? d).split(',').map(Number), [x, y, z] = nums('at', '41,1.6,29') as [number, number, number], [yaw, pitch] = nums('look', '0,0') as [number, number], level = (q.get('q') ?? 'medium') as Quality;
      hour = Number(q.get('hour') ?? 16); rain = Number(q.get('rain') ?? 0); drift = Number(q.get('drift') ?? 0); camera.fov = Number(q.get('fov') ?? 68); camera.near = y > 60 ? 1 : 0.12; camera.position.set(x, y, z); const a = (yaw * Math.PI) / 180, b = (pitch * Math.PI) / 180; camera.lookAt(x + Math.sin(a) * Math.cos(b), y + Math.sin(b), z + Math.cos(a) * Math.cos(b));
      const k = `${id}${level}${q.get('drawn') ?? ''}`; if (k !== key && isCity(id)) { city?.dispose(); city = new CityScene(id, renderer, level, camera.position.clone(), q.has('drawn')); key = k; }
      const t0 = performance.now(); if (q.has('all')) while (!city!.complete) await new Promise((r) => setTimeout(r, 50)); else await city!.ready;
      const loaded = performance.now() - t0; count = 0; times = []; const n = Number(q.get('frames') ?? 40); while ((count < n || !city!.light.now.ready || (y < 100 && !city!.settled)) && !gone) await new Promise((r) => setTimeout(r, 30));
      const s = times.slice(8).sort((p, r) => p - r); w.shotInfo = { loaded: Math.round(loaded), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, ms: s[s.length >> 1]?.toFixed(1), worst: s.at(-1)?.toFixed(1), geometries: renderer.info.memory.geometries }; w.shotReady++;
    };
    renderer.info.autoReset = false; let last = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame); const r = canvas.parentElement!.getBoundingClientRect(); renderer.setPixelRatio(1); if (canvas.width !== Math.floor(r.width) || canvas.height !== Math.floor(r.height)) renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
      if (!city) return; if (drift) { camera.translateZ(-drift / 60); } times.push(now - last); last = now; renderer.info.reset(); city.update(camera, hour, rain, rain, now / 1000); renderer.render(city.scene, camera); count++;
    };
    raf = requestAnimationFrame(frame); w.shoot = (q) => void set(q); w.lab = { get city() { return city; }, renderer, camera, THREE }; void set(location.search);
    return () => { gone = true; cancelAnimationFrame(raf); city?.dispose(); renderer.dispose(); };
  }, []);
  return <div style={{ position: 'fixed', inset: 0 }}><canvas ref={ref} style={{ width: '100%', height: '100%', display: 'block' }} /></div>;
}
