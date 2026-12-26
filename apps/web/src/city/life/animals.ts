import * as THREE from 'three';
import { bird, BONES, FLIERS, PACE, quad, type Moves, type Quad, type Wings } from './gait';
import { read, type Pack } from './pack';
import { Eye, ownNumbers, Patches, Pool } from './pool';

export { PACE };
export type AnimalKind = 'dog' | 'cow' | 'cat' | 'pigeon' | 'bird';
/** `coat` picks one of `COATS[kind]` colours, any whole number will do. For a bird it also picks what bird it is. */
export type Animal = {
  kind: AnimalKind; coat: number; act: 'walk' | 'run' | 'stand' | 'lie' | 'eat' | 'fly'; x: number; y: number; z: number; yaw: number;
  /** Seconds into the act. For who walks or runs: metres gone, divided by PACE. */ t: number;
  /** For birds in a turn. */ roll?: number; /** About 1. */ size?: number;
};
type Shape = Quad | Wings;
type Coat = { base: string; light: string; dark: string; /** Patches of another colour, and how much of the body they cover. */ patch?: string; much?: number; /** Stripes like a tabby cat, or two bars on the wings of a pigeon. */ stripes?: number; eye: string; /** Horns and hooves, or a beak. */ horn: string; size?: number };
const HORN = '#4a4038';
const LOOKS: Record<Shape, readonly Coat[]> = {
  dog: [
    { base: '#a8743f', light: '#d9c09a', dark: '#2e2019', eye: '#5a3517', horn: HORN }, { base: '#1f1b19', light: '#cfc6b8', dark: '#0d0b0a', eye: '#4a2c14', horn: HORN }, { base: '#ddd3c2', light: '#e9e2d6', dark: '#2a1f1a', patch: '#8d5a30', much: 0.42, eye: '#5a3517', horn: HORN, size: 1.04 },
    { base: '#5b3d26', light: '#b08d64', dark: '#17110d', eye: '#6b4420', horn: HORN, size: 0.95 }, { base: '#cbb389', light: '#e8dcc4', dark: '#3a2a20', eye: '#4a2c14', horn: HORN, size: 0.98 }, { base: '#dcd6cb', light: '#e8e3da', dark: '#15110f', patch: '#211c1a', much: 0.5, eye: '#4a2c14', horn: HORN },
  ],
  cat: [
    { base: '#b9702f', light: '#ecd9bd', dark: '#6e3512', stripes: 0.75, eye: '#a88a2a', horn: HORN }, { base: '#7d7468', light: '#d9d2c5', dark: '#26211d', stripes: 0.8, eye: '#8a9a3a', horn: HORN }, { base: '#1a1716', light: '#2a2523', dark: '#0c0a0a', eye: '#b39a2c', horn: HORN },
    { base: '#e2dbcf', light: '#eee9e0', dark: '#2a2421', patch: '#39322d', much: 0.45, eye: '#7f9a4a', horn: HORN }, { base: '#e4dccf', light: '#efeae1', dark: '#5a2f16', patch: '#b56c30', much: 0.5, eye: '#a88a2a', horn: HORN },
  ],
  cow: [
    { base: '#c9c1b3', light: '#d9d2c5', dark: '#3b352f', eye: '#1c110a', horn: '#4a433c' }, { base: '#7f4526', light: '#b07a50', dark: '#2a1710', eye: '#1c110a', horn: '#3f3830' }, { base: '#cfc6b8', light: '#d9d2c6', dark: '#3a2a20', patch: '#8a4c29', much: 0.46, eye: '#1c110a', horn: '#57503f' }, { base: '#8f8b86', light: '#c9c4bc', dark: '#2b2826', eye: '#1c110a', horn: '#37322d', size: 1.05 }, { base: '#2a2420', light: '#4d433a', dark: '#120f0d', eye: '#1c110a', horn: '#2c2824', size: 0.96 },
  ],
  pigeon: [
    { base: '#6d747d', light: '#a9b0b6', dark: '#1f2226', stripes: 0.9, eye: '#c4571b', horn: '#2f6b4f' }, { base: '#6b7079', light: '#8d939b', dark: '#24272c', patch: '#3a3e45', much: 0.55, stripes: 0.7, eye: '#c4571b', horn: '#4a3f6b' }, { base: '#cfccc6', light: '#e4e1db', dark: '#8f8a84', eye: '#8a3a1a', horn: '#b9b6b0' }, { base: '#7a4f3a', light: '#b39482', dark: '#3d271d', eye: '#c4571b', horn: '#7d4a58' },
  ],
  kite: [{ base: '#5a4029', light: '#8a6a48', dark: '#2a1c12', eye: '#3a2a18', horn: '#b89a3a' }], crow: [{ base: '#17171a', light: '#57565a', dark: '#0b0b0e', eye: '#0a0808', horn: '#0c0c0e' }],
  egret: [{ base: '#e9e8e4', light: '#f2f1ee', dark: '#1d1b19', eye: '#c9a53a', horn: '#d9a02c' }], parrot: [{ base: '#3f8f35', light: '#8fbf52', dark: '#235c3a', eye: '#d8c9a0', horn: '#b3261c' }],
};
const SHAPES = Object.keys(LOOKS) as Shape[], SKY = ['kite', 'crow', 'egret', 'parrot'] as const;
/** How many coats there are. Birds: 0 a kite, 1 a crow, 2 a white egret, 3 a green parrot. */
export const COATS: Record<AnimalKind, number> = { dog: LOOKS.dog.length, cat: LOOKS.cat.length, cow: LOOKS.cow.length, pigeon: LOOKS.pigeon.length, bird: SKY.length };
/** How each of them beats its wings: beats a second, and for how much of the time. */
const BEAT: Record<Wings, readonly [number, number]> = { pigeon: [6.2, 0.9], kite: [2.1, 0.22], crow: [3.6, 0.72], egret: [2.6, 0.8], parrot: [6.5, 0.85] };
/** Up to how many metres the two finer levels of detail go, how far one is seen at all, and the size of the shade below. */
const SEEN: Record<Shape, readonly [number, number, number, number, number]> = { dog: [6, 18, 170, 0.36, 0.95], cat: [4, 12, 100, 0.2, 0.5], cow: [10, 30, 300, 0.95, 2.3], pigeon: [3.5, 11, 110, 0.17, 0.32], kite: [0, 45, 900, 0, 0], crow: [0, 30, 500, 0, 0], egret: [0, 30, 500, 0, 0], parrot: [0, 16, 260, 0, 0] };
const NEAR = 16, REST = 48, AIR = 220, HEAD = 6, N = BONES, FEW = 10;

type About = Record<Shape, { min: [number, number, number]; size: number; levels: number }>;
const skin = (bones: number) => /* glsl */ `
attribute vec4 joints, weights, paint; attribute vec2 more;
mat4 bone(int j) { int c = ${HEAD} + min(j, ${bones - 1}) * 3; vec4 a = own(c), b = own(c + 1), d = own(c + 2); return mat4(a.x, b.x, d.x, 0.0, a.y, b.y, d.y, 0.0, a.z, b.z, d.z, 0.0, a.w, b.w, d.w, 1.0); }
mat4 pose() { ivec4 j = ivec4(joints + 0.5); mat4 m = bone(j.x) * weights.x; if (weights.y > 0.0) m += bone(j.y) * weights.y; if (weights.z > 0.0) m += bone(j.z) * weights.z; if (weights.w > 0.0) m += bone(j.w) * weights.w; return m; }`;
const PASS = 'varying vec3 vRest; varying vec4 vPaint; varying float vShade; flat varying int vKind; flat varying vec4 vBase, vLight, vDark, vPatch, vEye, vHorn;';

function coat(own: { value: THREE.Texture | null }, bones: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, envMapIntensity: 0.85 });
  m.name = 'animals';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { ownTexture: own });
    s.vertexShader = s.vertexShader.replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${ownNumbers}\n${skin(bones)}\n${PASS}`)
      .replace('#include <beginnormal_vertex>', 'mat4 posed = pose();\nvec3 objectNormal = mat3(posed) * normal;')
      .replace('#include <begin_vertex>', 'vec3 transformed = (posed * vec4(position, 1.0)).xyz;\nvRest = position; vPaint = paint; vShade = more.y; vKind = int(more.x + 0.5); vBase = own(0); vLight = own(1); vDark = own(2); vPatch = own(3); vEye = own(4); vHorn = own(5);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${PASS}
float grain(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float cloud(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(grain(i), grain(i + vec3(1, 0, 0)), f.x), mix(grain(i + vec3(0, 1, 0)), grain(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(grain(i + vec3(0, 0, 1)), grain(i + vec3(1, 0, 1)), f.x), mix(grain(i + vec3(0, 1, 1)), grain(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `vec3 look = vBase.rgb; float rough = 0.82, metal = 0.0, hair = 0.0;
if (vKind == 0 || vKind == 4) {
  vec3 at = vRest * vPatch.w + vDark.w; float blot = cloud(at) * 0.68 + cloud(at * 2.3 + 7.0) * 0.32;
  look = mix(look, vPatch.rgb, smoothstep(-0.02, 0.03, blot - 1.0 + vBase.w));
  if (vKind == 4) { float d = abs(abs(vRest.z + 0.04 + (vRest.y - 0.135) * 0.5) - 0.0145); look = mix(look, vDark.rgb, vLight.w * (1.0 - smoothstep(0.0035, 0.0055, d)) * (1.0 - smoothstep(0.15, 0.158, vRest.y))); }
  else if (vLight.w > 0.0 && vHorn.w < 0.0) { float w = (cloud(vRest * 38.0) - 0.5) * 6.5, bar = sin(vRest.z * 250.0 + w + abs(vRest.x) * 40.0) - 1.1 * cloud(vRest * vec3(90.0, 45.0, 90.0) + 3.0) + 0.35, leg = sin(vRest.y * 260.0 + w * 0.5) - 0.2; look = mix(look, vDark.rgb, vLight.w * smoothstep(0.0, 0.7, vRest.y < 0.15 || vRest.z < -0.18 ? leg : bar) * (vRest.y > 0.25 && vRest.z > 0.23 ? 0.25 : 1.0)); }
  look = mix(mix(look, vLight.rgb, vPaint.x), vDark.rgb, vPaint.y); look = mix(look, vec3(0.5, 0.2, 0.17), vPaint.z);
  look = mix(look, vHorn.w > 0.5 ? mix(vHorn.rgb, vec3(0.16, 0.07, 0.17), 1.0 - smoothstep(0.35, 0.85, abs(normalize(vNormal).z))) : vHorn.rgb, vPaint.w);
  // Hair: fine streaks along the body, only from near by.
  vec3 q = vRest * vEye.w * vec3(1.0, 1.0, 0.28); float fine = clamp(1.4 - length(fwidth(q)) * 1.6, 0.0, 1.0); hair = fine > 0.0 ? (cloud(q) * 0.6 + cloud(q * 2.1) * 0.4 - 0.5) * fine : 0.0;
  look *= 1.0 + hair * 0.62 * (1.0 - vPaint.w); look *= 0.93 + 0.14 * cloud(vRest * vEye.w * 0.045); rough = mix(0.84, 0.42, max(vPaint.w, vPaint.y > 0.9 ? 0.55 : 0.0));
} else if (vKind == 1) {
  // How far from the middle of the eye: a pupil, an iris, the white around it.
  float a = acos(clamp(vPaint.x * 2.0 - 1.0, -1.0, 1.0)), side = vPaint.y * 2.0 - 1.0, pupil = vHorn.w < -0.5 ? smoothstep(0.1, 0.17, abs(side) + max(0.0, a - 0.55)) : smoothstep(0.42, 0.5, a);
  look = mix(vec3(0.004), vEye.rgb * (1.25 - 0.5 * smoothstep(0.4, 1.0, a)), pupil); look = mix(look, vec3(0.03, 0.02, 0.015), smoothstep(0.95, 1.08, a)); rough = 0.05;
  float lid = vPaint.z * 2.0 - 1.0; lid = max(smoothstep(0.42, 0.5, lid + side * side * 0.35), 1.0 - smoothstep(-0.7, -0.62, lid - side * side * 0.3)); look = mix(look, vDark.rgb * 1.3, lid); rough = mix(rough, 0.7, lid); // the lids
} else if (vKind == 2) { look = vec3(0.27, 0.035, 0.025) * (0.6 + 0.7 * smoothstep(-0.4, 0.4, sin((vRest.x + vRest.y * 1.3 + vRest.z) * 260.0))); rough = 0.9; }
else { look = vec3(0.62, 0.4, 0.13); rough = 0.32; metal = 1.0; }
diffuseColor.rgb = look * vShade;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
      .replace('#include <normal_fragment_maps>', 'if (vKind == 0 || vKind == 4) { normal = normalize(normal + vec3(dFdx(hair), dFdy(hair), 0.0) * -0.35); float rim = 1.0 - abs(dot(normal, normalize(vViewPosition))); diffuseColor.rgb *= 1.0 + 0.45 * rim * rim * rim; }');
  };
  m.customProgramCacheKey = () => `city animals ${bones}`;
  return m;
}
function depth(own: { value: THREE.Texture | null }, bones: number): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { ownTexture: own }); s.vertexShader = s.vertexShader.replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${ownNumbers}\n${skin(bones)}`).replace('#include <begin_vertex>', 'vec3 transformed = (pose() * vec4(position, 1.0)).xyz;'); };
  m.customProgramCacheKey = () => `city animals depth ${bones}`;
  return m;
}
/** What every coat puts into the first numbers of an animal that wears it. */
function dye(shape: Shape, c: Coat, i: number): Float32Array {
  const out = new Float32Array(HEAD * 4), put = (at: number, hex: string, w: number) => { const k = new THREE.Color(hex); out.set([k.r, k.g, k.b, w], at * 4); }, tall = shape === 'cow' ? 1.3 : shape === 'dog' ? 0.5 : shape === 'cat' ? 0.24 : 0.2;
  put(0, c.base, c.much ?? 0); put(1, c.light, c.stripes ?? 0); put(2, c.dark, i * 3.7 + 1.3); put(3, c.patch ?? c.base, 3.1 / tall); put(4, c.eye, shape === 'cow' ? 210 : shape === 'dog' ? 330 : shape === 'cat' ? 620 : 420); put(5, c.horn, shape === 'pigeon' && c.stripes ? 1 : shape === 'cat' ? -1 : 0);
  return out;
}

const PLACE = new THREE.Matrix4(), TURN = new THREE.Quaternion(), BANK = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), AHEAD = new THREE.Vector3(0, 0, 1), AT = new THREE.Vector3(), SIZE = new THREE.Vector3();
const lerp = (own: Float32Array, o: number, m: Moves, k: number, share: number): void => {
  const n = m.rows.length / m.frames, f = Math.floor(k) % m.frames, w = k - Math.floor(k), A = f * n, B = ((f + 1) % m.frames) * n, r = m.rows;
  if (share >= 1) for (let q = 0; q < n; q++) own[o + q] = r[A + q]! + (r[B + q]! - r[A + q]!) * w; else for (let q = 0; q < n; q++) own[o + q] = own[o + q]! + (r[A + q]! + (r[B + q]! - r[A + q]!) * w - own[o + q]!) * share;
};

/** Dogs, cats, cows, pigeons and the birds in the sky, in three draw calls. */
export class Animals {
  readonly group = new THREE.Group();
  private readonly near: Pool; private readonly rest: Pool; private readonly air: Pool; private readonly shade = new Patches(NEAR + REST + AIR, false);
  private readonly ids = new Map<Shape, number[]>(); private readonly moves = new Map<string, Moves>(); private readonly dyes = new Map<Shape, Float32Array[]>(); private readonly eye = new Eye(); private readonly mats: THREE.Material[] = [];

  static async load(base = '/city'): Promise<Animals> { return new Animals(await read<About>(`${base}/animals.bin`)); }

  private constructor(pack: Pack<About>) {
    this.group.name = 'animals';
    const shapes = SHAPES.filter((s) => s in pack.about), made = shapes.map((s) => ({ s, levels: Array.from({ length: pack.about[s].levels }, (_, k) => this.level(pack, s, k)) })), wings = (s: Shape): s is Wings => s in FLIERS;
    const pool = (most: number, list: THREE.BufferGeometry[], bones: number, close: boolean) => {
      const own = { value: null as THREE.Texture | null }, m = coat(own, bones), p = new Pool(most, list.reduce((n, g) => n + g.attributes.position!.count, 0), list.reduce((n, g) => n + g.index!.count, 0), m, HEAD + bones * 3); own.value = p.ownTexture; this.mats.push(m); p.receiveShadow = true;
      if (close) { const d = depth(own, bones); this.mats.push(d); p.customDepthMaterial = d; p.castShadow = true; }
      return p;
    };
    const quads = made.filter(({ s }) => !wings(s)), birds = made.filter(({ s }) => wings(s));
    this.near = pool(NEAR, quads.map(({ levels }) => levels[0]!), N, true); this.rest = pool(REST, quads.flatMap(({ levels }) => levels.slice(1)), N, false); this.air = pool(AIR, birds.flatMap(({ levels }) => levels), FEW, true);
    for (const { s, levels } of made) { this.ids.set(s, levels.map((g, k) => (wings(s) ? this.air : k ? this.rest : this.near).addGeometry(g))); for (const g of levels) g.dispose(); this.dyes.set(s, LOOKS[s].map((c, i) => dye(s, c, i))); }
    this.group.add(this.shade, this.near, this.rest, this.air);
  }
  private level(pack: Pack<About>, s: Shape, k: number): THREE.BufferGeometry {
    const { min, size } = pack.about[s], raw = pack.get(`${s}/${k}/v`), view = new DataView(raw.buffer, raw.byteOffset, raw.length), n = raw.length / 24, faces = pack.get(`${s}/${k}/i`), g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), paint = new Uint8Array(n * 4), joints = new Uint8Array(n * 4), weights = new Uint8Array(n * 4), more = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const o = i * 24; for (let a = 0; a < 3; a++) { pos[i * 3 + a] = min[a]! + (view.getUint16(o + a * 2, true) / 65535) * size; nor[i * 4 + a] = view.getInt8(o + 8 + a); }
      more[i * 2] = view.getUint16(o + 6, true); more[i * 2 + 1] = view.getInt8(o + 11) / 127; for (let a = 0; a < 4; a++) { paint[i * 4 + a] = raw[o + 12 + a]!; joints[i * 4 + a] = raw[o + 16 + a]!; weights[i * 4 + a] = raw[o + 20 + a]!; }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('paint', new THREE.BufferAttribute(paint, 4, true)); g.setAttribute('more', new THREE.BufferAttribute(more, 2)); g.setAttribute('joints', new THREE.BufferAttribute(joints, 4)); g.setAttribute('weights', new THREE.BufferAttribute(weights, 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(faces.buffer, faces.byteOffset, faces.length / 4), 1));
    return g;
  }
  /** What the bones do in an act, worked out when it is first needed. */
  private move(s: Shape, act: Animal['act'] | 'glide'): Moves {
    const wings = s in FLIERS, does = wings ? (act === 'run' ? 'walk' : act) : act === 'fly' || act === 'glide' ? 'stand' : act, key = MOVE_KEYS[s][does], had = this.moves.get(key); if (had) return had;
    const made = wings ? bird(FLIERS[s as Wings], does === 'run' ? 'walk' : does) : quad(s as Quad, does === 'fly' || does === 'glide' ? 'stand' : does); this.moves.set(key, made); return made;
  }

  /** Draws the first `n` animals. Picks the level of detail by distance to the camera, skips what is behind it. */
  draw(list: readonly Animal[], n: number, camera: THREE.PerspectiveCamera): void {
    const { near, rest, air, eye, shade } = this;
    eye.look(camera); near.begin(); rest.begin(); air.begin(); shade.begin();
    for (let i = 0; i < n; i++) {
      const a = list[i]!, sky = a.kind === 'bird', s: Shape = a.kind === 'bird' ? SKY[Math.abs(a.coat) % SKY.length]! : a.kind, ids = this.ids.get(s); if (!ids) continue;
      const [close, middle, seen, wide, long] = SEEN[s], wings = s in FLIERS, far = eye.distance(a.x, a.y, a.z), big = s === 'cow' ? 1.6 : s === 'kite' ? 0.9 : 0.75; if (far > seen || (far > big * 2 && !eye.sees(a.x, a.y + big * 0.4, a.z, big))) continue;
      let level = far < close ? 0 : far < middle ? 1 : 2; if (sky) level = level < 2 ? 0 : 1; else if (!wings && !level && near.full) level = 1;
      const pool = wings ? air : level ? rest : near; if (pool.full) continue;
      const looks = this.dyes.get(s)!, which = sky ? 0 : Math.abs(a.coat) % looks.length, dyed = looks[which]!; TURN.setFromAxisAngle(UP, a.yaw); if (a.roll) TURN.multiply(BANK.setFromAxisAngle(AHEAD, a.roll));
      const own = pool.own, at = pool.put(ids[level]!, PLACE.compose(AT.set(a.x, a.y, a.z), TURN, SIZE.setScalar((a.size ?? 1) * (LOOKS[s][which]!.size ?? 1)))), o = at + HEAD * 4; own.set(dyed, at);
      if (wings && (sky || a.act === 'fly')) {
        const [beats, much] = BEAT[s as Wings], round = 9 / (0.6 + much), p = a.t / round - Math.floor(a.t / round), k = Math.min(1, Math.max(0, (much - p) * round * 1.6 + 0.5)) * Math.min(1, p * round * 2.5 + (much > 0.95 ? 1 : 0)), m = this.move(s, 'fly');
        lerp(own, o, m, (a.t * beats - Math.floor(a.t * beats)) * m.frames, 1); if (k < 1) lerp(own, o, this.move(s, 'glide'), 0, 1 - k);
      } else {
        const m = this.move(s, a.act), pace = PACE[s as keyof typeof PACE], turns = m.metres ? (a.t * (a.act === 'run' ? pace.run : pace.walk)) / (m.metres * (a.size ?? 1) * (LOOKS[s][which]!.size ?? 1)) : a.t / m.seconds;
        lerp(own, o, m, (turns - Math.floor(turns)) * m.frames, 1); if (wide && far < 45) shade.put(a.x, a.y, a.z, a.yaw, wide, long, (a.act === 'lie' ? 0.75 : 0.45) * (1 - Math.max(0, far - 30) / 15), 0.1);
      }
    }
    near.end(); rest.end(); air.end(); shade.end();
  }

  dispose(): void { this.near.dispose(); this.rest.dispose(); this.air.dispose(); this.shade.dispose(); for (const m of this.mats) m.dispose(); this.moves.clear(); this.group.clear(); this.group.removeFromParent(); }
}
const MOVE_KEYS = Object.fromEntries(SHAPES.map((s) => [s, Object.fromEntries(['walk', 'run', 'stand', 'lie', 'eat', 'fly', 'glide'].map((a) => [a, `${s} ${a}`]))])) as Record<Shape, Record<Animal['act'] | 'glide', string>>;
