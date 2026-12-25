import { BALL, RIM, SCORES, objectById } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { net } from '../house/materials';
import { get } from '../store';
import { live } from '../world';
import { ballAt, flight } from './play';

/** The seams of a ball, drawn once around it. */
function skin(kind: 'football' | 'basketball'): THREE.CanvasTexture {
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!, img = g.createImageData(W, H), dots = new Uint32Array(img.data.buffer), t = (1 + Math.sqrt(5)) / 2;
  const spots = [[0, 1, t], [0, -1, t], [0, 1, -t], [0, -1, -t], [1, t, 0], [-1, t, 0], [1, -t, 0], [-1, -t, 0], [t, 0, 1], [-t, 0, 1], [t, 0, -1], [-t, 0, -1]].map((v) => new THREE.Vector3(...(v as [number, number, number])).normalize());
  const rgb = (r: number, green: number, b: number) => (0xff000000 | (b << 16) | (green << 8) | r) >>> 0;
  const dark = rgb(34, 48, 79), line = rgb(190, 186, 176), white = rgb(244, 241, 232), seam = rgb(38, 26, 22), orange = rgb(201, 98, 42);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { // a quarter of a million times a dozen spots while the house loads, so no objects are made here
    const a = (x / W) * Math.PI * 2, b = (y / H) * Math.PI, sin = Math.sin(b), qx = -Math.cos(a) * sin, qy = Math.cos(b), qz = Math.sin(a) * sin;
    if (kind === 'football') {
      let near = -2, next = -2;
      for (const s of spots) { const d = qx * s.x + qy * s.y + qz * s.z; if (d > near) { next = near; near = d; } else if (d > next) next = d; }
      dots[y * W + x] = near > 0.93 ? dark : near - next < 0.018 ? line : white;
    } else dots[y * W + x] = Math.min(Math.abs(qx), Math.abs(qy), Math.abs(Math.abs(qz) - 0.62 - 0.16 * qy * qy)) < 0.018 ? seam : orange;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}
class Board {
  readonly mesh: THREE.Mesh;
  private g: CanvasRenderingContext2D; private tex: THREE.CanvasTexture; private last = '';
  constructor(id: string) {
    const o = objectById(id)!, c = document.createElement('canvas'); c.width = 512; c.height = 220; this.g = c.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.47), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: this.tex, emissiveIntensity: 1.1, roughness: 0.4 }));
    this.mesh.position.set(o.at[0], o.at[1] + 0.28, o.at[2] - 0.03); this.mesh.rotation.y = o.yaw;
    this.show('', 0, 0, '');
  }
  show(names: string, a: number, b: number, turn: string) {
    const key = `${names}|${a}|${b}|${turn}`;
    if (key === this.last) return;
    this.last = key;
    const g = this.g, [l, r] = names.split('\n'); g.fillStyle = '#14161a'; g.fillRect(0, 0, 512, 220); g.textAlign = 'center';
    g.font = '600 34px "Figtree Variable", sans-serif';
    for (const [name, n, x, on] of [[l ?? '', a, r === undefined ? 256 : 128, turn === 'a'], [r, b, 384, turn === 'b']] as const) {
      if (name === undefined) continue;
      g.fillStyle = on ? '#f2b45a' : '#cfc8ba'; g.font = '600 34px "Figtree Variable", sans-serif'; g.fillText(name.slice(0, 12), x, 50); g.font = '700 130px "Figtree Variable", sans-serif'; g.fillText(names ? String(n) : '–', x, 178);
    }
    this.tex.needsUpdate = true;
  }
}

/** Both balls, the net of the hoop and the two scoreboards. */
export function Games() {
  const all = useMemo(() => {
    const ball = (kind: 'football' | 'basketball') => { const m = new THREE.Mesh(new THREE.SphereGeometry(BALL[kind], 36, 24), new THREE.MeshStandardMaterial({ map: skin(kind), roughness: 0.6 })); m.castShadow = m.receiveShadow = true; return { kind, m, was: new THREE.Vector3() }; };
    const tube = new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => new THREE.Vector2(RIM.r * (1 - 0.42 * Math.sin((i / 8) * Math.PI * 0.5)), -0.38 * (i / 8))), 28), uv = tube.attributes.uv!;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.32, uv.getY(i) * 0.4);
    const basket = new THREE.Mesh(tube, net()); basket.position.set(RIM.x, RIM.y, RIM.z);
    return { balls: [ball('football'), ball('basketball')], basket, boards: { football: new Board('board_football'), basketball: new Board('board_basketball') } };
  }, []);
  const v = useMemo(() => ({ to: new THREE.Vector3(), axis: new THREE.Vector3(), q: new THREE.Quaternion() }), []);
  useFrame(() => {
    const seen = live.visible.has('indoor_games'), g = live.game;
    all.basket.visible = all.boards.football.mesh.visible = all.boards.basketball.mesh.visible = seen;
    for (const b of all.balls) {
      b.m.visible = seen;
      if (!seen) continue;
      const at = ballAt(b.kind), body = at.held ? live.body[at.held] : null;
      if (body) v.to.copy(body.rig.at('Bip01 L Finger2')).add(body.rig.at('Bip01 R Finger2')).multiplyScalar(0.5); else v.to.set(at.x, at.y, at.z);
      const step = v.axis.copy(v.to).sub(b.m.position), far = step.length(); // it rolls and spins with the way it goes
      if (far > 0.0005 && far < 0.6) { v.q.setFromAxisAngle(new THREE.Vector3(step.z, 0, -step.x).normalize(), Math.min(0.5, Math.hypot(step.x, step.z) / BALL[b.kind]) * (b.kind === 'basketball' && at.y > 0.3 ? -0.35 : 1)); b.m.quaternion.premultiply(v.q); }
      b.m.position.copy(v.to);
    }
    const f = g && g.kind !== 'penalties' ? flight() : null, through = f && SCORES.has(f.f.result) ? f.t - f.f.decided : -1, k = through > 0 && through < 0.8 ? Math.exp(-through * 5) * Math.sin(through * 22) : 0;
    all.basket.scale.set(1 + 0.16 * k, 1 + 0.22 * k, 1 + 0.16 * k);
    const s = get(), name = (id: string) => (id === s.memberId ? s.name : s.partner?.name ?? ''), who = g ? (g.b ? `${name(g.a)}\n${name(g.b)}` : name(g.a)) : '', turn = g?.over ? '' : g?.turn === g?.a ? 'a' : 'b';
    const foot = g?.kind === 'penalties';
    all.boards.football.show(foot ? who : '', foot ? g.sa : 0, foot ? g.sb : 0, turn); all.boards.basketball.show(g && !foot ? who : '', g && !foot ? g.sa : 0, g && !foot ? g.sb : 0, turn);
  }, -1.3);
  return <>{all.balls.map((b) => <primitive key={b.kind} object={b.m} />)}<primitive object={all.basket} /><primitive object={all.boards.football.mesh} /><primitive object={all.boards.basketball.mesh} /></>;
}
