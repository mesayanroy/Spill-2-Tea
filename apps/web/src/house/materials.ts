import type { FloorTex } from '@s2t/shared';
import * as THREE from 'three';
import { handheld } from '../quality';

const cache = new Map<string, THREE.Texture>();

/**
 * One picture of a material. It is unpacked in the background, so nothing stands still while it goes to the graphics chip,
 * and only once, however many surfaces show it at their own scale. Phones get half the size, a quarter of the memory.
 */
const small = handheld() ? 512 : 0, loader = 'createImageBitmap' in globalThis ? new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', ...(small ? { resizeWidth: small, resizeHeight: small, resizeQuality: 'medium' } : {}) }) : null;
const pictures = new Map<string, { source: THREE.Source<ImageBitmap | null>; there: boolean; shown: THREE.Texture[] }>();
function picture(url: string): THREE.Texture {
  if (!loader) return new THREE.TextureLoader().load(url);
  let p = pictures.get(url);
  if (!p) {
    const made = p = { source: new THREE.Source<ImageBitmap | null>(null), there: false as boolean, shown: [] as THREE.Texture[] }; pictures.set(url, made);
    loader.load(url, (image) => { made.source.data = image; made.there = true; for (const t of made.shown) t.needsUpdate = true; });
  }
  const t = new THREE.Texture(); t.source = p.source; t.flipY = false; p.shown.push(t); if (p.there) t.needsUpdate = true;
  return t;
}

function tex(id: string, map: 'color' | 'normal' | 'arm', scale: number): THREE.Texture {
  const key = `${id}/${map}/${scale}`;
  let t = cache.get(key);
  if (!t) {
    t = picture(`/textures/${id}/${map}.webp`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.setScalar(1 / scale); // UVs are in metres
    t.anisotropy = 8;
    if (map === 'color') t.colorSpace = THREE.SRGBColorSpace;
    cache.set(key, t);
  }
  return t;
}

/** Pale terrazzo with marble chips, drawn once. Tiles seamlessly. */
function terrazzo(): THREE.Texture {
  const hit = cache.get('terrazzo');
  if (hit) return hit;
  const S = 1024, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  g.fillStyle = '#e9e1d3';
  g.fillRect(0, 0, S, S);
  const chips = ['#b9a88f', '#8f9c8c', '#c98f73', '#f6f1e6', '#6f6a63', '#d9c39b', '#a9b7ae'];
  for (let i = 0; i < 2600; i++) {
    const r = 1.5 + rnd() ** 3 * 13, x = rnd() * S, y = rnd() * S, n = 5 + Math.floor(rnd() * 3), a0 = rnd() * 6.28;
    const pts = Array.from({ length: n }, (_, k) => [a0 + (k / n) * 6.28, r * (0.6 + rnd() * 0.5)] as const);
    g.fillStyle = chips[Math.floor(rnd() * chips.length)]!;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      if (x + ox < -20 || x + ox > S + 20 || y + oy < -20 || y + oy > S + 20) continue;
      g.beginPath();
      for (const [a, q] of pts) g.lineTo(x + ox + Math.cos(a) * q, y + oy + Math.sin(a) * q);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(1 / 1.6);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set('terrazzo', t);
  return t;
}

/** Soft, cloudy brush marks: what makes lime wash look like lime wash. Tiles seamlessly. */
function limeWash(): THREE.Texture {
  const hit = cache.get('limewash');
  if (hit) return hit;
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!, img = g.createImageData(S, S);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const layers = [[4, 0.5], [9, 0.28], [23, 0.14], [64, 0.08]].map(([n, w]) => ({ n: n!, w: w!, v: Float32Array.from({ length: n! * n! }, rnd) }));
  const ease = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0;
    for (const { n, w, v: a } of layers) {
      const fx = (x / S) * n, fy = (y / S) * n, ix = Math.floor(fx), iy = Math.floor(fy), kx = ease(fx - ix), ky = ease(fy - iy);
      const at = (i: number, j: number) => a[(j % n) * n + (i % n)]!;
      v += w * ((at(ix, iy) * (1 - kx) + at(ix + 1, iy) * kx) * (1 - ky) + (at(ix, iy + 1) * (1 - kx) + at(ix + 1, iy + 1) * kx) * ky);
    }
    const q = 218 + v * 37;
    img.data.set([q, q, q, 255], (y * S + x) * 4);
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(1 / 3.7); // out of step with the plaster grain, so repeats do not line up
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set('limewash', t);
  return t;
}

/** How hard it rains, for every shader that wants to know, and the time it runs by. */
export const raining = { value: 0 }, rainTime = { value: 0 };
/** Beads and runners of rain on window glass. The panes are built in world metres. */
function dropsOn(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  m.onBeforeCompile = (s) => {
    s.uniforms.rainNow = raining; s.uniforms.rainTime = rainTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPane, vPaneN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPane = position; vPaneN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float rainNow, rainTime; varying vec3 vPane, vPaneN;
float rnd(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bead(vec2 p) { vec2 i = floor(p), f = fract(p) - 0.5; float n = rnd(i); vec2 o = (vec2(rnd(i + 3.1), rnd(i + 8.7)) - 0.5) * 0.6; float r = 0.1 + 0.2 * n, life = fract(n * 7.0 + rainTime * (0.03 + 0.05 * n)); return step(n, 0.75) * smoothstep(r, r * 0.55, length(f - o)) * smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.8, 1.0, life)); }`)
      .replace('#include <opaque_fragment>', `if (rainNow > 0.0) {
  vec2 q = abs(vPaneN.y) > 0.5 ? vPane.xz : vec2(abs(vPaneN.x) > 0.5 ? vPane.z : vPane.x, vPane.y);
  float col = floor(q.x * 11.0), c = rnd(vec2(col, 4.0)), y = q.y + rainTime * (0.12 + 0.3 * c) + sin(q.y * 9.0 + c * 40.0) * 0.02, along = fract(y * 0.55 + c * 9.0);
  float across = abs(fract(q.x * 11.0 + sin(q.y * 13.0 + c * 20.0) * 0.08) - 0.5), run = step(0.45, c) * smoothstep(0.07, 0.02, across) * smoothstep(0.5, 0.0, along) * 0.7 + step(0.45, c) * smoothstep(0.11, 0.05, length(vec2(across, along * 1.4)));
  float wet = clamp(bead(q * 42.0) + bead(q * 23.0 + 5.0) * 0.9 + run, 0.0, 1.0) * rainNow;
  outgoingLight *= 1.0 + 0.7 * wet; diffuseColor.a = mix(diffuseColor.a, 0.5, wet) + 0.05 * rainNow;
}
#include <opaque_fragment>`);
  };
  return m;
}

const mats = new Map<string, THREE.MeshStandardMaterial>();
const once = (key: string, make: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
  let m = mats.get(key);
  if (!m) { m = make(); m.name = key; mats.set(key, m); }
  return m;
};

const pbr = (id: string, scale: number, o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ map: tex(id, 'color', scale), normalMap: tex(id, 'normal', scale), roughnessMap: tex(id, 'arm', scale), ...o });

export const wallMaterial = (hex: string, scale = 2.6): THREE.MeshStandardMaterial => once(`wall ${hex} ${scale}`, () => new THREE.MeshStandardMaterial({
  color: hex, map: limeWash(), normalMap: tex('painted_plaster_wall', 'normal', scale), roughness: 0.93,
  normalScale: new THREE.Vector2(0.4, 0.4), shadowSide: THREE.DoubleSide,
}));

export const floorMaterial = (id: FloorTex, scale: number, tint = '#ffffff'): THREE.MeshStandardMaterial => once(`floor ${id} ${scale} ${tint}`, () =>
  id === 'terrazzo'
    ? new THREE.MeshStandardMaterial({ map: terrazzo(), roughness: 0.42, color: new THREE.Color(tint).multiplyScalar(0.72) })
    : pbr(id, scale, { color: new THREE.Color(tint).multiplyScalar(id === 'painted_plaster_wall' ? 1.4 : id === 'laminate_floor_02' ? 1.35 : 1.15), roughness: 0.95, normalScale: new THREE.Vector2(0.6, 0.6) }));

/** Woven cloth, drawn once and tinted. */
function weave(): THREE.Texture {
  const hit = cache.get('weave');
  if (hit) return hit;
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  g.fillStyle = '#e6e6e6';
  g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 4) for (let x = 0; x < S; x += 4) {
    const over = (x + y) % 8 === 0, v = Math.round((over ? 238 : 206) + rnd() * 18);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(x, y, over ? 4 : 3, over ? 3 : 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(1 / 0.16);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set('weave', t);
  return t;
}
export const fabric = (hex: string): THREE.MeshStandardMaterial => once(`fabric ${hex}`, () => new THREE.MeshStandardMaterial({ color: hex, map: weave(), bumpMap: weave(), bumpScale: 0.6, roughness: 1 }));
/** Knotted string with holes: goals and the hoop. */
export const net = (): THREE.MeshStandardMaterial => once('net', () => {
  const S = 64, c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = c.height = S;
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); for (const o of [-S, 0, S]) { g.moveTo(o, 0); g.lineTo(o + S, S); g.moveTo(o + S, 0); g.lineTo(o, S); } g.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / 0.11); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ color: '#f1efe8', map: t, transparent: true, alphaTest: 0.12, side: THREE.DoubleSide, roughness: 1, depthWrite: false });
});
export const paint = (hex: string, roughness = 0.5, metalness = 0): THREE.MeshStandardMaterial => once(`paint ${hex} ${roughness} ${metalness}`, () => new THREE.MeshStandardMaterial({ color: hex, roughness, metalness }));
export const glow = (hex: string, power = 1): THREE.MeshStandardMaterial => once(`glow ${hex} ${power}`, () => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: power, roughness: 0.4 }));
/** A material of one object's own, so that switching it leaves its neighbours alone. See Switched.tsx. */
export const lit = (id: string, hex = '#ffdca8'): THREE.MeshStandardMaterial => once(`lit ${id}`, () => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0, roughness: 0.4 }));
/** The glass globes of one room, so that its switch works. */
export const lampGlass = (id: string): THREE.MeshStandardMaterial => once(`lit ${id}`, () => new THREE.MeshStandardMaterial({ color: '#fff4de', emissive: '#ffcf8f', emissiveIntensity: 2.2, roughness: 0.6 }));
export const stoneTop = (): THREE.MeshStandardMaterial => once('stone top', () => pbr('marble_01', 1.4, { color: '#efe8dc', roughness: 0.45 }));

/** One material for everything painted, or everything woven, in a room. Colour, roughness and metalness come with each corner of a shape, see `Kit.build`. */
export const shared = (kind: 'paint' | 'fabric'): THREE.MeshStandardMaterial => once(`shared ${kind}`, () => {
  const m = kind === 'fabric' ? new THREE.MeshStandardMaterial({ vertexColors: true, map: weave(), bumpMap: weave(), bumpScale: 0.6, roughness: 1 }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  if (kind === 'fabric') return m;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 surf; varying vec2 vSurf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSurf;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= vSurf.x;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= vSurf.y;');
  };
  m.customProgramCacheKey = () => 'surf';
  return m;
});
/** Which of the two a material may be folded into, if any. */
export const foldsInto = (m: THREE.MeshStandardMaterial): 'paint' | 'fabric' | null => (m.name.startsWith('fabric ') ? 'fabric' : m.name.startsWith('paint ') || ['trim', 'brass', 'iron', 'tile'].includes(m.name) ? 'paint' : null);

export const M = {
  get ceiling() { return once('ceiling', () => new THREE.MeshStandardMaterial({ color: '#f4eee3', roughness: 0.95, shadowSide: THREE.DoubleSide })); },
  get trim() { return once('trim', () => new THREE.MeshStandardMaterial({ color: '#efe7d9', roughness: 0.55 })); },
  get outside() { return wallMaterial('#ecdcc2', 3); },
  get roof() { return wallMaterial('#b98f72', 3); },
  get oak() { return once('oak', () => pbr('oak_veneer_01', 1.2, { color: '#d6bd9d', roughness: 0.8 })); },
  get walnut() { return once('walnut', () => pbr('black_walnut_veneer_01', 0.9, { color: '#7d4f33', roughness: 0.75 })); },
  get brass() { return once('brass', () => new THREE.MeshStandardMaterial({ color: '#c79a4b', metalness: 1, roughness: 0.32 })); },
  get iron() { return once('iron', () => new THREE.MeshStandardMaterial({ color: '#2b2d31', metalness: 0.7, roughness: 0.5 })); },
  get glass() { return once('glass', () => dropsOn(new THREE.MeshStandardMaterial({ color: '#dfeceb', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.13, depthWrite: false }))); },
  get frosted() { return once('frosted', () => new THREE.MeshStandardMaterial({ color: '#eef3f1', roughness: 0.85, transparent: true, opacity: 0.88, emissive: '#dfe9e8', emissiveIntensity: 0.25 })); },
  get mirror() { return once('mirror', () => new THREE.MeshStandardMaterial({ color: '#dfe5e4', metalness: 1, roughness: 0.06 })); },
  get tile() { return once('tile', () => new THREE.MeshStandardMaterial({ color: '#f3efe6', roughness: 0.16 })); },
  get linen() { return once('linen', () => new THREE.MeshStandardMaterial({ color: '#eadcc6', roughness: 1, side: THREE.DoubleSide })); },
  get grass() { return once('grass', () => pbr('leafy_grass', 3, { color: new THREE.Color('#a9c98a').multiplyScalar(1.1) })); },
  get lamp() { return once('lamp', () => new THREE.MeshStandardMaterial({ color: '#fff4de', emissive: '#ffcf8f', emissiveIntensity: 2.2, roughness: 0.6 })); },
};
