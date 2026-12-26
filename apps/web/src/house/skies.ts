import { hourIn, type Tod } from '@s2t/shared';
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { live, serverNow } from '../world';

/** `env`, `back` and `fill` are how strong the reflections, the sky itself and the light from all around are. `cloud` is the sky in the rain, `lamps` how much the house needs its own light. */
export type Look = { hdr: string; sun: string; power: number; env: number; back: number; fill: number; sky: string; ground: string; cloud: string; lamps: number };
export const LOOKS: Record<Tod, Look> = {
  dawn: { hdr: 'qwantani_dawn_puresky', sun: '#ffc9a0', power: 2.2, env: 0.3, back: 0.9, fill: 0.55, sky: '#f3d9cf', ground: '#b89a80', cloud: '#6f7480', lamps: 0.75 },
  day: { hdr: 'qwantani_afternoon_puresky', sun: '#fff3df', power: 4.2, env: 0.35, back: 1, fill: 0.9, sky: '#f2f4f5', ground: '#c9b294', cloud: '#a9b1b8', lamps: 0.4 },
  golden: { hdr: 'belfast_sunset_puresky', sun: '#ffb673', power: 4.6, env: 0.25, back: 1, fill: 0.6, sky: '#ffe3c4', ground: '#b98f6c', cloud: '#85807f', lamps: 0.75 },
  night: { hdr: 'dikhololo_night', sun: '#9db4e8', power: 0.35, env: 0.12, back: 0.5, fill: 0.14, sky: '#8fa0cc', ground: '#4b4038', cloud: '#141821', lamps: 1 },
};
export const RAIN_SKY = new THREE.Color('#c2cad3'), RAIN_SUN = new THREE.Color('#dfe5ea');
export const colours = Object.fromEntries(Object.entries(LOOKS).map(([k, l]) => [k, { sun: new THREE.Color(l.sun), sky: new THREE.Color(l.sky), ground: new THREE.Color(l.ground), cloud: new THREE.Color(l.cloud) }])) as Record<Tod, Record<'sun' | 'sky' | 'ground' | 'cloud', THREE.Color>>;
/** The next sky is fetched this many hours before it is needed. */
export const AHEAD = 0.4;

/** A sky, and which way its sun stands in the picture, so that light and sun can be brought together. */
export type Loaded = { map: THREE.DataTexture; sun: number };
const cache = new Map<Tod, Loaded | 'coming'>();
export function sky(tod: Tod): Loaded | null {
  const hit = cache.get(tod);
  if (hit) return hit === 'coming' ? null : hit;
  cache.set(tod, 'coming');
  void new HDRLoader().loadAsync(`/skies/${LOOKS[tod].hdr}.hdr`).then((map) => {
    map.mapping = THREE.EquirectangularReflectionMapping; map.wrapS = THREE.RepeatWrapping;
    const { data, width: w, height: h } = map.image as unknown as { data: Uint16Array; width: number; height: number };
    let best = -1, sun = 0;
    for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) { const v = THREE.DataUtils.fromHalfFloat(data[(y * w + x) * 4 + 1]!); if (v > best) { best = v; sun = x / w; } }
    cache.set(tod, { map, sun });
  }).catch(() => { cache.delete(tod); });
  return null;
}

export const dome = () => new THREE.ShaderMaterial({
  name: 'sky', side: THREE.BackSide, depthWrite: false, depthTest: true,
  uniforms: { a: { value: null }, b: { value: null }, turn: { value: new THREE.Vector2() }, k: { value: 0 }, power: { value: 1 }, rain: { value: 0 }, cloud: { value: new THREE.Color() }, time: { value: 0 } },
  vertexShader: `varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position.z = gl_Position.w * 0.999999; }`,
  fragmentShader: `uniform sampler2D a, b; uniform vec2 turn; uniform float k, power, rain, time; uniform vec3 cloud; varying vec3 vDir;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 d = normalize(vDir);
  float u = atan(d.z, d.x) * 0.15915494 + 0.5, v = asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5;
  vec3 c = mix(texture2D(a, vec2(u + turn.x, v)).rgb, texture2D(b, vec2(u + turn.y, v)).rgb, k) * power;
  if (rain > 0.0) {
    vec2 p = d.xz / max(d.y + 0.25, 0.12) * 1.3 + time * 0.012;
    float n = noise(p) * 0.55 + noise(p * 2.3 + 7.0) * 0.3 + noise(p * 5.1 + 3.0) * 0.15;
    c = mix(c, cloud * (0.62 + 0.62 * n) * (1.0 + 0.25 * (1.0 - clamp(d.y * 2.0, 0.0, 1.0))), smoothstep(0.0, 0.7, rain));
  }
  gl_FragColor = vec4(min(c, vec3(60.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
});

/** The hour on the house clock, looked up twice a second. */
const clock = { at: 0, hour: 0, tz: '' };
export function hourNow(): number {
  if (live.forced.hour !== null) return live.forced.hour;
  const now = serverNow();
  if (Math.abs(now - clock.at) > 500 || clock.tz !== live.tz) { clock.at = now; clock.tz = live.tz; clock.hour = hourIn(now, live.tz); }
  return clock.hour;
}
