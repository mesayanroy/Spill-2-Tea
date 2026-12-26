import * as THREE from 'three';
import { Build, type Baked } from './build';
import { U, cityMaterial, shadowMaterial, type Patch } from './shade';
import { rolls } from '@s2t/shared/city';

/** Trees near by are made of a trunk, limbs and sprays of leaves; further off of fewer and larger sprays; far away of one leafy ball each. */
export const NEAR = 42, MID = 150;
/** Fields of the leaf picture, three to a row. */
const FIELD = { broad: 0, feather: 1, frond: 2, flame: 3, needle: 4, shrub: 5 } as const;
const cell = (f: number) => ({ u: (f % 3) / 3, v: Math.floor(f / 3) / 2, w: 1 / 3, h: 1 / 2 });

function leaves(): THREE.CanvasTexture {
  const S = 512, c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = S * 3; c.height = S * 2; const roll = rolls(5);
  const leaf = (x: number, y: number, a: number, l: number, w: number, colour: string) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = colour; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.35, -w, l, 0); g.quadraticCurveTo(l * 0.35, w, 0, 0); g.fill(); g.strokeStyle = 'rgba(255,255,235,.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.9, 0); g.stroke(); g.restore(); };
  const green = (h: number, s: number, l: number) => `hsl(${h + (roll() - 0.5) * 18} ${s + (roll() - 0.5) * 14}% ${l + (roll() - 0.5) * 16}%)`;
  const field = (f: number, make: () => void) => { g.save(); g.beginPath(); g.rect((f % 3) * S, Math.floor(f / 3) * S, S, S); g.clip(); g.translate((f % 3) * S + S / 2, Math.floor(f / 3) * S + S / 2); make(); g.restore(); };
  /** Twigs that leave the middle, with leaves along them. */
  const spray = (twigs: number, along: number, make: (x: number, y: number, a: number, far: number) => void) => { for (let t = 0; t < twigs; t++) { const a = (t / twigs) * 6.28 + roll() * 0.5, bend = (roll() - 0.5) * 0.9, long = S * (0.34 + 0.11 * roll()); let x = 0, y = 0; g.strokeStyle = 'rgba(74,56,36,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); const spots: [number, number, number, number][] = []; for (let k = 1; k <= along; k++) { const w = a + bend * (k / along); x += (Math.cos(w) * long) / along; y += (Math.sin(w) * long) / along; g.lineTo(x, y); spots.push([x, y, w, k / along]); } g.stroke(); for (const q of spots) make(...q); } };
  field(FIELD.broad, () => spray(13, 7, (x, y, a, far) => { for (const s of [-1, 1, 0.3]) leaf(x, y, a + s * (0.9 + roll() * 0.4), 44 + 16 * roll(), 13 + 4 * roll(), green(92, 38, 27 + 9 * far)); }));
  field(FIELD.feather, () => spray(15, 11, (x, y, a, far) => { for (const s of [-1, 1]) leaf(x, y, a + s * (1 + roll() * 0.3), 38 + 12 * roll(), 6 + 2 * roll(), green(86, 42, 29 + 10 * far)); }));
  field(FIELD.frond, () => { g.translate(-S / 2, 0); g.strokeStyle = '#7d8a4a'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 0); g.lineTo(S, 0); g.stroke(); for (let k = 0; k < 60; k++) { const x = 20 + (k / 60) * (S - 30), l = S * 0.44 * Math.sin(Math.min(1, 0.25 + (k / 60) * 1.4) * Math.PI * 0.62) * (1 - (k / 60) ** 5); for (const s of [-1, 1]) leaf(x, 0, s * (0.95 - 0.35 * (k / 60) + 0.1 * roll()), l, 7, green(84, 38, 29)); } });
  field(FIELD.flame, () => { spray(12, 9, (x, y, a, far) => { for (const s of [-1, 1]) leaf(x, y, a + s, 34 + 10 * roll(), 6, green(90, 42, 28 + 8 * far)); }); for (let k = 0; k < 120; k++) { const a = roll() * 6.28, r = S * 0.44 * Math.sqrt(roll()); for (let p = 0; p < 4; p++) leaf(Math.cos(a) * r, Math.sin(a) * r, p * 1.57 + a, 17, 8, `hsl(${8 + roll() * 14} 82% ${42 + roll() * 14}%)`); } });
  field(FIELD.needle, () => { g.translate(-S / 2, 0); g.strokeStyle = '#5a4632'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.lineTo(S * 0.98, 0); g.stroke(); for (let k = 0; k < 26; k++) { const x = 10 + (k / 26) * S * 0.92, l = S * 0.42 * (1 - (k / 26) * 0.8); for (const s of [-1, 1]) for (let n = 0; n < 14; n++) { const d = (n / 14) * l, a = s * 1.05; g.strokeStyle = green(128, 24, 23); g.lineWidth = 3; const bx = x + Math.cos(a) * d, by = Math.sin(a) * d; for (const t of [-1, 1]) { g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a + t * 0.8) * 24, by + Math.sin(a + t * 0.8) * 24); g.stroke(); } } } });
  field(FIELD.shrub, () => spray(17, 7, (x, y, a, far) => { for (const s of [-1, 1, 0]) leaf(x, y, a + s * (0.8 + roll() * 0.5), 34 + 12 * roll(), 11, green(98, 40, 24 + 11 * far)); }));
  // Give clear dots the colour of leaves, or a pale line runs around every leaf.
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data; for (let k = 0; k < a.length; k += 4) if (a[k + 3]! < 250) { const m = a[k + 3]! / 255; a[k] = a[k]! * m + 62 * (1 - m); a[k + 1] = a[k + 1]! * m + 82 * (1 - m); a[k + 2] = a[k + 2]! * m + 38 * (1 - m); } g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.premultiplyAlpha = false; return t;
}

type Kind = { crown: readonly [x: number, y: number, z: number]; high: number; trunk: number; field: number; cards: number; size: number; bark: number; hollow: number };
/** Metres for a tree of size 1. */
const KINDS: readonly Kind[] = [
  { crown: [5.6, 2.5, 5.4], high: 7.4, trunk: 0.32, field: FIELD.broad, cards: 190, size: 2.3, bark: 0x5b4a3a, hollow: 0.55 },
  { crown: [3.5, 3.1, 3.4], high: 6.4, trunk: 0.22, field: FIELD.feather, cards: 150, size: 2, bark: 0x5f5140, hollow: 0.45 },
  { crown: [2.9, 1.4, 2.9], high: 8.6, trunk: 0.17, field: FIELD.frond, cards: 0, size: 3.2, bark: 0x7a6a55, hollow: 0 },
  { crown: [4.6, 1.8, 4.4], high: 5.9, trunk: 0.24, field: FIELD.flame, cards: 130, size: 2.1, bark: 0x6a5a48, hollow: 0.5 },
  { crown: [2.7, 6.2, 2.7], high: 7.8, trunk: 0.26, field: FIELD.needle, cards: 0, size: 3, bark: 0x4e3d30, hollow: 0 },
];
const UPV = 0.35;
type Leafy = { wood: Baked; leaf: { position: Float32Array; normal: Float32Array; uv: Float32Array; tint: Float32Array; index: Uint32Array } };
class Cards {
  p: number[] = []; n: number[] = []; t: number[] = []; c: number[] = []; i: number[] = [];
  /** A strip of leaves: middle, half width along `a`, half height along `b`. */
  card(o: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, field: number, look: THREE.Vector3, tint: number, from: 'middle' | 'root' = 'middle') {
    const f = cell(field), k = this.p.length / 3; for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const x = from === 'root' ? (s + 1) / 1 : s; this.p.push(o.x + a.x * x + b.x * t, o.y + a.y * x + b.y * t, o.z + a.z * x + b.z * t); this.n.push(look.x, look.y, look.z); this.t.push(f.u + (0.01 + 0.98 * (s + 1) / 2) * f.w, 1 - (f.v + (0.01 + 0.98 * (1 - (t + 1) / 2)) * f.h)); this.c.push(tint); } this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  bake() { return { position: Float32Array.from(this.p), normal: Float32Array.from(this.n), uv: Float32Array.from(this.t), tint: Float32Array.from(this.c), index: Uint32Array.from(this.i) }; }
}
function grow(kind: number, level: 0 | 1): Leafy {
  const K = KINDS[kind]!, wood = new Build(), q = new Cards(), roll = rolls(kind * 7 + 3), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), [rx, ry, rz] = K.crown, mid = K.high, few = level === 1; wood.paint(K.bark, { rough: 0.95 });
  if (kind === 2) { // a palm: a leaning stem and arching fronds
    let last = [0, 0, 0]; const lean = 0.7, n = few ? 3 : 7; for (let k = 1; k <= n; k++) { const t = k / n, p = [lean * t * t, mid * t, 0.2 * Math.sin(t * 2)]; wood.bar(last, p, K.trunk * (1.15 - 0.45 * t), few ? 4 : 8); last = p; }
    const m = few ? 9 : 17; for (let k = 0; k < m; k++) { const a = (k / m) * 6.28 + roll() * 0.3, up = 0.15 + 0.85 * roll(), dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-Math.sin(a), 0, Math.cos(a)); let p = V(last[0]!, last[1]!, last[2]!), tilt = 0.9 * up; const parts = few ? 2 : 4, L = K.size / parts; for (let s = 0; s < parts; s++) { const a0 = dir.clone().multiplyScalar(Math.cos(tilt)).add(V(0, Math.sin(tilt), 0)).multiplyScalar(L / 2), f = cell(FIELD.frond), i0 = q.p.length / 3; q.card(p, a0, side.clone().multiplyScalar(0.62).add(V(0, -0.16, 0)), FIELD.frond, V(dir.x * 0.4, 0.8, dir.z * 0.4).normalize(), 0.75 + 0.25 * up, 'root'); for (const [j, u] of [[0, s / parts], [1, (s + 1) / parts], [2, (s + 1) / parts], [3, s / parts]] as const) q.t[(i0 + j) * 2] = f.u + u * f.w; p = p.clone().addScaledVector(a0, 2); tilt -= (1.35 * (1.3 - up * 0.4)) / parts; } }
    if (!few) { wood.paint(0x6b5a2a, { rough: 0.7 }); for (let k = 0; k < 5; k++) wood.ball(last[0]! + Math.cos(k * 1.26) * 0.24, last[1]! - 0.2, last[2]! + Math.sin(k * 1.26) * 0.24, 0.13, 7); }
  } else if (kind === 4) { // a deodar: level boughs in tiers
    wood.turned(0, 0, 0, [[K.trunk * 1.2, 0], [K.trunk * 0.8, 4], [0.03, 13.6]], few ? 4 : 8); const tiers = few ? 6 : 11; for (let t = 0; t < tiers; t++) { const h = 1.8 + (t / tiers) * 11.6, r = K.size * (1 - t / tiers) ** 0.8 + 0.35, n = few ? 4 : 7; for (let k = 0; k < n; k++) { const a = (k / n) * 6.28 + t * 0.9, d = V(Math.cos(a), -0.12 + 0.02 * t, Math.sin(a)); q.card(V(0, h + roll() * 0.4, 0), d.clone().multiplyScalar(r / 2), V(-d.z, -0.1, d.x).multiplyScalar(r * (few ? 0.55 : 0.4)), FIELD.needle, V(d.x * 0.6, 0.8, d.z * 0.6).normalize(), 0.6 + 0.4 * (t / tiers), 'root'); } }
  } else {
    const fork = mid - ry * 0.9; wood.turned(0, 0, 0, [[K.trunk * 1.5, -0.05], [K.trunk * 1.08, 0.5], [K.trunk * 0.86, fork]], few ? 5 : 9); const limbs = few ? 4 : 8;
    for (let k = 0; k < limbs; k++) { const a = (k / limbs) * 6.28 + roll() * 0.6, r = 0.45 + 0.4 * roll(), end = [Math.cos(a) * rx * r, mid + ry * (0.35 - 0.6 * roll()), Math.sin(a) * rz * r], knee = [end[0]! * 0.42, fork + (end[1]! - fork) * 0.55, end[2]! * 0.42]; wood.bar([0, fork - 0.25, 0], knee, K.trunk * 0.5, few ? 3 : 6); wood.bar(knee, end, K.trunk * 0.26, few ? 3 : 5); if (!few) for (let j = 0; j < 2; j++) wood.bar(knee, [end[0]! + (roll() - 0.5) * 2, end[1]! + roll(), end[2]! + (roll() - 0.5) * 2], K.trunk * 0.14, 4); }
    const n = few ? Math.round(K.cards * 0.3) : K.cards, size = K.size * (few ? 1.75 : 1);
    for (let k = 0; k < n; k++) {
      const y = 1 - 2 * ((k + 0.5) / n), a = k * 2.399963, s = Math.sqrt(1 - y * y), out = K.hollow + (1 - K.hollow) * Math.sqrt(roll()), lump = 0.86 + 0.24 * Math.sin(a * 3 + y * 4) * Math.cos(y * 7 + kind), p = V(Math.cos(a) * s * rx, Math.max(-0.55, y) * ry, Math.sin(a) * s * rz).multiplyScalar(out * lump), look = V(p.x / rx, p.y / ry + UPV, p.z / rz).normalize();
      const n0 = look.clone().add(V(roll() - 0.5, roll() - 0.5, roll() - 0.5).multiplyScalar(1.5)).normalize(), t0 = V(-n0.z, 0.25 * (roll() - 0.5), n0.x).normalize(), b0 = n0.clone().cross(t0).normalize(), w = (size * (0.75 + 0.5 * roll())) / 2; p.y += mid;
      q.card(p, t0.multiplyScalar(w), b0.multiplyScalar(w), K.field, look, 0.42 + 0.58 * Math.min(1, Math.max(0, out * 0.75 + 0.3 * y)));
    }
  }
  return { wood: wood.bake(), leaf: q.bake() };
}
/** A low shrub: sprays close to the ground. */
function shrub(level: 0 | 1): Leafy {
  const q = new Cards(), roll = rolls(77), n = level ? 7 : 30, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (let k = 0; k < n; k++) { const a = k * 2.4, y = (k + 0.5) / n, s = Math.sqrt(1 - y * y), p = V(Math.cos(a) * s * 0.55, 0.12 + y * 0.75, Math.sin(a) * s * 0.55), look = V(p.x, p.y + 0.1, p.z).normalize(), n0 = look.clone().add(V(roll() - 0.5, roll() - 0.5, roll() - 0.5)).normalize(), t0 = V(-n0.z, 0, n0.x).normalize(), w = level ? 0.62 : 0.4; q.card(p, t0.clone().multiplyScalar(w), n0.clone().cross(t0).multiplyScalar(w), FIELD.shrub, look, 0.5 + 0.5 * y); }
  const b = new Build(); return { wood: b.bake(), leaf: q.bake() };
}

/** Turn, size and place of each, and a little of its own colour. */
const PLACE = `attribute vec4 spot; attribute vec4 more;`;
const SPOT = (sway: string) => `{ float c = cos(more.x), s = sin(more.x), z = more.y * grow(spot.xz, fract(more.x)); vec3 p = transformed * z; p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); objectNormal = vec3(objectNormal.x * c + objectNormal.z * s, objectNormal.y, objectNormal.z * c - objectNormal.x * s); ${sway} transformed = spot.xyz + p; }`;
const SWAY = `{ float w = sin(cityTime0 * 1.1 + spot.x * 0.3 + spot.z * 0.2) * 0.5 + sin(cityTime0 * 2.7 + p.x + p.z * 1.3) * 0.18; p.xz += w * 0.018 * p.y * smoothstep(0.5, 3.0, p.y) * vec2(1.0, 0.6); }`;
const LEAF: Patch = {
  key: 'leaf', head: `${PLACE} uniform float cityTime0; attribute float tint; varying float vTint; varying vec3 vMore;`, place: `vTint = tint; vMore = more.xzw; ${SPOT(SWAY)}`,
  fragHead: `varying float vTint; varying vec3 vMore; uniform vec4 indoors;`,
  paint: `if (vCity.y < 4.2 && all(greaterThan(vCity.xz, indoors.xy)) && all(lessThan(vCity.xz, indoors.zw))) discard; { vec3 c = diffuseColor.rgb; float t = fract(vMore.x * 3.7); c *= mix(vec3(0.82, 0.95, 0.7), vec3(1.2, 1.08, 0.78), t) * (0.45 + 0.65 * vTint); float f = vMore.y; if (f > 0.5 && hash2(floor(vCity.xz * 9.0) + floor(vCity.y * 9.0)) > 0.72) c = f < 1.5 ? vec3(0.7, 0.08, 0.16) : f < 2.5 ? vec3(0.8, 0.45, 0.05) : f < 3.5 ? vec3(0.75, 0.7, 0.6) : vec3(0.5, 0.12, 0.45); diffuseColor.rgb = c; roughnessFactor = 0.8; gSky *= 0.35 + 0.65 * vTint; }`,
  bump: 'normal = normalize(vNormal);',
  // Sunlight through the leaves.
  late: `{ reflectedLight.indirectSpecular *= 0.12; reflectedLight.directSpecular *= 0.4; vec3 toEye = normalize(cameraPosition - vCity); float through = pow(clamp(dot(-toEye, citySun), 0.0, 1.0), 2.0) * 0.5 + 0.12; totalEmissiveRadiance += diffuseColor.rgb * vec3(1.1, 1.25, 0.5) * through * vTint * (1.0 - night) * (1.0 - wetness * 0.8) * farShadow(); }`,
};
const WOOD: Patch = { key: 'wood', head: PLACE, place: SPOT(''), fragHead: '', paint: `{ vec4 g = texture2D(grain, vec2(atan(vCity.x, vCity.z) * 3.0 + vCity.x * 1.3, vCity.y * 0.09)); diffuseColor.rgb *= 0.55 + 0.8 * g.b; roughnessFactor = 0.95; }` };
/** One ball of leaves with a stem. Its rim is frayed, so nobody sees how plain it is. */
const BALL: Patch = {
  key: 'ball', head: `${PLACE} attribute float part; uniform vec4 fromHere; varying float vPart; varying vec3 vMore; varying vec3 vLocal;`,
  place: `{ float kind = more.z, z = more.y; vec3 r = kind < 0.5 ? vec3(5.4, 2.7, 5.2) : kind < 1.5 ? vec3(3.4, 3.2, 3.3) : kind < 2.5 ? vec3(2.9, 1.2, 2.9) : kind < 3.5 ? vec3(4.4, 2.0, 4.3) : vec3(2.5, 6.0, 2.5); float h = kind < 0.5 ? 7.4 : kind < 1.5 ? 6.4 : kind < 2.5 ? 8.4 : kind < 3.5 ? 5.9 : 7.6;
  vec3 p = position; vPart = part; vMore = more.xzw; vLocal = p; if (part > 0.5) { p = vec3(p.x * r.x, h + p.y * r.y, p.z * r.z); if (kind > 3.5) p.xz *= 1.15 - 0.75 * (position.y * 0.5 + 0.5); objectNormal = normalize(position / r); } else p = vec3(p.x * 0.3, p.y * h, p.z * 0.3);
  if (isPerspectiveMatrix(projectionMatrix) && distance(spot.xz, fromHere.xz) < fromHere.w) z = 0.0; transformed = p; { float c = cos(more.x), s = sin(more.x); z *= grow(spot.xz, fract(more.x)); vec3 q = transformed * z; transformed = spot.xyz + vec3(q.x * c + q.z * s, q.y, q.z * c - q.x * s); objectNormal = vec3(objectNormal.x * c + objectNormal.z * s, objectNormal.y, objectNormal.z * c - objectNormal.x * s); } }`,
  normal: '', fragHead: `varying float vPart; varying vec3 vMore; varying vec3 vLocal;`,
  paint: `{ if (vPart > 0.5) { vec3 V0 = normalize(cameraPosition - vCity); vec3 n0 = normalize(cross(dFdx(vCity), dFdy(vCity))); float a = texture2D(grain, vCity.xz * 0.09 + vCity.y * 0.05).a, b = texture2D(grain, vCity.xy * 0.16 + vCity.z * 0.11).r, rim = abs(dot(normalize(vNormal), normalize(vViewPosition))); if (rim < 0.05 + 0.3 * b * b) discard; float t = fract(vMore.x * 3.7); vec3 c = vMore.y > 3.5 ? vec3(0.05, 0.085, 0.045) : mix(vec3(0.07, 0.12, 0.032), vec3(0.125, 0.155, 0.042), t); if (vMore.y > 2.5 && vMore.y < 3.5) c = mix(c, vec3(0.42, 0.06, 0.02), step(0.5, b)); float up = vLocal.y * 0.5 + 0.5; diffuseColor.rgb = c * (0.45 + 1.1 * a) * (0.5 + 0.7 * up); gSky *= 0.55 + 0.45 * up; } else diffuseColor.rgb = vec3(0.12, 0.09, 0.065); roughnessFactor = 0.95; }
#ifdef DRAWN
gLine = 0.35 * step(0.62, texture2D(grain, vCity.xz * 0.4 + vCity.y * 0.3).g);
#endif`,
  bump: `if (vPart > 0.5) { vec3 q = vCity * 0.13; normal = normalize(normal + (vec3(texture2D(grain, q.xz + q.y).r, texture2D(grain, q.zy + 0.37).r, texture2D(grain, q.xy + 0.71).r) - 0.48) * 2.2); }`,
  late: `if (vPart > 0.5) { reflectedLight.indirectSpecular *= 0.1; reflectedLight.directSpecular *= 0.2; totalEmissiveRadiance += diffuseColor.rgb * vec3(1.1, 1.25, 0.5) * 0.28 * (1.0 - night) * (1.0 - wetness * 0.8); }`,
};
const spots = (n: number) => ({ spot: new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage), more: new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage) });

export class Trees {
  readonly group = new THREE.Group();
  private picture = leaves(); private time = { value: 0 }; private here = { value: new THREE.Vector4(0, 0, 0, MID) };
  private leaf: THREE.MeshStandardMaterial; private wood: THREE.MeshStandardMaterial; private ball: THREE.MeshStandardMaterial; private leafDeep: THREE.MeshDepthMaterial; private woodDeep: THREE.MeshDepthMaterial; private ballDeep: THREE.MeshDepthMaterial;
  /** By kind (five trees and the shrub) and level: how many, and the two meshes that share their places. */
  private sets: { kind: number; level: number; at: ReturnType<typeof spots>; meshes: THREE.Mesh[]; n: number; cap: number }[] = [];
  private last = new THREE.Vector3(1e9, 0, 0); private round: THREE.BufferGeometry;
  constructor(/** Without it, half clear edges would show the page behind the picture. */ smooth: boolean, drawn: boolean, private near = NEAR, private mid = MID) {
    this.leaf = cityMaterial(new THREE.MeshStandardMaterial({ map: this.picture, alphaTest: 0.42, side: THREE.DoubleSide, alphaToCoverage: smooth }), { ...LEAF, drawn, uniforms: { cityTime0: this.time, indoors: U.indoors } }); this.wood = cityMaterial(new THREE.MeshStandardMaterial({ vertexColors: true }), { ...WOOD, drawn }); this.ball = cityMaterial(new THREE.MeshStandardMaterial(), { ...BALL, drawn, uniforms: { fromHere: this.here } });
    this.leafDeep = shadowMaterial({ ...LEAF, drawn, uniforms: { cityTime0: this.time } }, { side: THREE.DoubleSide }); this.leafDeep.map = this.picture; this.leafDeep.alphaTest = 0.42; this.woodDeep = shadowMaterial({ ...WOOD, drawn }); this.ballDeep = shadowMaterial({ ...BALL, drawn, uniforms: { fromHere: this.here } });
    for (let kind = 0; kind < 6; kind++) for (const level of [0, 1] as const) {
      const made = kind === 5 ? shrub(level) : grow(kind, level), cap = 64, at = spots(cap), { leaf: l, wood: w } = made, a = new THREE.InstancedBufferGeometry(); a.setAttribute('position', new THREE.BufferAttribute(l.position, 3)); a.setAttribute('normal', new THREE.BufferAttribute(l.normal, 3)); a.setAttribute('uv', new THREE.BufferAttribute(l.uv, 2)); a.setAttribute('tint', new THREE.BufferAttribute(l.tint, 1)); a.setIndex(new THREE.BufferAttribute(l.index, 1));
      const meshes = [new THREE.Mesh(a, this.leaf)]; if (w.index.length) { const b = new THREE.InstancedBufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(w.position, 3)); b.setAttribute('normal', new THREE.BufferAttribute(w.normal, 4, true)); b.setAttribute('color', new THREE.BufferAttribute(w.colour, 4, true)); b.setIndex(new THREE.BufferAttribute(w.index, 1)); meshes.push(new THREE.Mesh(b, this.wood)); }
      meshes.forEach((m, k) => { m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.castShadow = level === 0; m.customDepthMaterial = k ? this.woodDeep : this.leafDeep; m.name = k ? 'trunks' : 'leaves'; const g = m.geometry as THREE.InstancedBufferGeometry; g.setAttribute('spot', at.spot); g.setAttribute('more', at.more); g.instanceCount = 0; this.group.add(m); }); this.sets.push({ kind, level, at, meshes, n: 0, cap });
    }
    const ico = new THREE.IcosahedronGeometry(1.14, 0), p = [...ico.attributes.position!.array], part = p.map(() => 1).slice(0, p.length / 3), stem = new THREE.CylinderGeometry(0.7, 1, 1, 4, 1, true).translate(0, 0.5, 0).toNonIndexed(), g = (this.round = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute([...p, ...stem.attributes.position!.array], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([...p, ...stem.attributes.normal!.array], 3)); g.setAttribute('part', new THREE.Float32BufferAttribute([...part, ...Array.from({ length: stem.attributes.position!.count }, () => 0)], 1));
  }
  /** The balls of one piece of the city: the mesh, and its twin for the long shadows. */
  far(list: Float32Array, sphere: THREE.Sphere): [THREE.Mesh, THREE.Mesh] | null {
    const n = list.length / 6; if (!n) return null; const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4), b = new Float32Array(n * 4); for (let k = 0; k < n; k++) { a.set([list[k * 6]!, list[k * 6 + 1]!, list[k * 6 + 2]!, 0], k * 4); b.set([list[k * 6 + 4]!, list[k * 6 + 3]!, list[k * 6 + 5]!, 0], k * 4); }
    for (const [name, v] of Object.entries(this.round.attributes)) g.setAttribute(name, v as THREE.BufferAttribute); g.setAttribute('spot', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('more', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n; g.boundingSphere = sphere;
    const m = new THREE.Mesh(g, this.ball), t = new THREE.Mesh(g, this.ballDeep); m.matrixAutoUpdate = t.matrixAutoUpdate = false; m.receiveShadow = true; m.name = 'far trees'; return [m, t];
  }
  /** Sorts what is near the eye into its two levels. `lists` are the greens of the pieces around. */
  update(eye: THREE.Vector3, time: number, lists: () => Iterable<{ trees: Float32Array; bushes: Float32Array }>, force = false): void {
    this.time.value = time; const high = Math.max(0, eye.y - 12);
    if (!force && Math.hypot(eye.x - this.last.x, eye.z - this.last.z) < 4 && Math.abs(eye.y - this.last.y) < 6) return;
    this.last.copy(eye); const mid = Math.max(0, this.mid - high * 1.2), near = Math.max(0, this.near - high * 1.5); this.here.value.set(eye.x, 0, eye.z, mid);
    for (const s of this.sets) s.n = 0;
    const put = (kind: number, l: Float32Array, o: number, d: number, tone: number, n0: number) => {
      const s = this.sets[kind * 2 + (d < n0 ? 0 : 1)]!; if (s.n >= s.cap) { s.cap *= 2; const was = s.at; s.at = spots(s.cap); (s.at.spot.array as Float32Array).set(was.spot.array); (s.at.more.array as Float32Array).set(was.more.array); for (const m of s.meshes) { m.geometry.setAttribute('spot', s.at.spot); m.geometry.setAttribute('more', s.at.more); } }
      const k = s.n++ * 4, a = s.at.spot.array as Float32Array, b = s.at.more.array as Float32Array; a[k] = l[o]!; a[k + 1] = l[o + 1]!; a[k + 2] = l[o + 2]!; b[k] = l[o + 4]!; b[k + 1] = l[o + 3]!; b[k + 2] = tone; b[k + 3] = 0;
    };
    if (mid > 0) for (const { trees, bushes } of lists()) {
      for (let o = 0; o < trees.length; o += 6) { const d = Math.hypot(trees[o]! - eye.x, trees[o + 2]! - eye.z); if (d < mid) put(trees[o + 5]!, trees, o, d, 0, near); }
      for (let o = 0; o < bushes.length; o += 6) { const d = Math.hypot(bushes[o]! - eye.x, bushes[o + 2]! - eye.z); if (d < mid * 0.62) put(5, bushes, o, d, bushes[o + 5]!, near * 0.6); }
    }
    for (const s of this.sets) { for (const m of s.meshes) { (m.geometry as THREE.InstancedBufferGeometry).instanceCount = s.n; m.visible = s.n > 0; } s.at.spot.clearUpdateRanges(); s.at.spot.addUpdateRange(0, s.n * 4); s.at.spot.needsUpdate = true; s.at.more.clearUpdateRanges(); s.at.more.addUpdateRange(0, s.n * 4); s.at.more.needsUpdate = true; }
  }
  dispose(): void { for (const s of this.sets) for (const m of s.meshes) m.geometry.dispose(); for (const m of [this.leaf, this.wood, this.ball, this.leafDeep, this.woodDeep, this.ballDeep]) m.dispose(); this.round.dispose(); this.picture.dispose(); }
}
