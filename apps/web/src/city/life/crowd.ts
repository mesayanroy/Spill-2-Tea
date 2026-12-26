import * as THREE from 'three';
import { read, type Pack } from './pack';
import { Eye, ownNumbers, Patches, Pool } from './pool';

export type Role = 'street' | 'jogger' | 'shop' | 'waiter' | 'doctor' | 'pilot' | 'security' | 'police' | 'worker' | 'office';
const cast = (role: Role, ...ids: string[]) => ids.map((id) => ({ id, role }));
/** Everyone there is. `Figure.who` is a place in this list. The order is that of scripts/city-people.ts. */
export const CAST: readonly { id: string; role: Role }[] = [
  ...cast('street', 'female_adult_02', 'male_adult_15', 'female_adult_06', 'male_adult_07', 'female_adult_11', 'male_adult_14', 'female_adult_14', 'male_adult_09', 'female_adult_15', 'male_adult_03', 'female_adult_07', 'male_adult_17'),
  ...cast('jogger', 'sports_male_04', 'sports_female_02', 'male_adult_11'), ...cast('shop', 'female_adult_05', 'male_adult_13'), ...cast('waiter', 'business_male_06', 'chef_female_01'),
  ...cast('doctor', 'medical_female_02', 'medical_male_03'), ...cast('pilot', 'pilot_female_02', 'pilot_male_01'), ...cast('security', 'security_male_01'), ...cast('police', 'police_male_01'), ...cast('worker', 'construction_male_08'), ...cast('office', 'business_female_01', 'business_male_02'),
];
/**
 * `ride` is for a scooter and at the bars of an auto, `cycle` for a bicycle, with `t` in metres travelled so that the feet go round with its pedals.
 * Sitting acts want the cushion 0.45 m above the figure's origin, `drive` 0.3 m: the places in `VEHICLES` are like that.
 */
export type Act = 'walk' | 'jog' | 'stand' | 'look' | 'sit' | 'talk' | 'phone' | 'wave' | 'serve' | 'ride' | 'cycle' | 'drive';
export type Figure = {
  who: number; act: Act; x: number; y: number; z: number; yaw: number;
  /** Seconds into the act. For someone who walks or jogs: metres gone, divided by SPEED. */ t: number; /** Size, about 1. It also picks the colour of their clothes. */ size: number;
  /** Where they come from, to melt one act into the next: that act, the time in it, and how much of it is left, from 1 to 0. */ was?: Act; wasT?: number; left?: number;
};
/** Metres a second at which feet do not slide, whoever it is and whatever their size. Other speeds are fine if `t` is metres / SPEED. */
export const SPEED = { walk: 1.25, jog: 2.6 } as const;
/** One stride of the bicycle's pedals, in metres. */
const CRANK = 2 * Math.PI * 0.871;

type Doing = { total: number; acts: Record<string, { from: number; frames: number; seconds: number }>; leg: number };
type Person = { role: Role; dye: number; hem: number; skeleton: 'female' | 'male'; min: [number, number, number]; size: number; corners: [number, number, number]; faces: [number, number, number]; high: number; offsets: [number, number, number][]; back: number[][]; leg: number };
type About = { joints: number[]; doing: Record<'female' | 'male', Doing>; people: Person[]; picture: [number, number] };
/** Rows of the joints' matrices, three by four numbers each, frame after frame. */
type Moves = { rows: Float32Array; frames: number; seconds: number; /** Metres one round of it goes. */ metres: number };
const NEAR = 44, REST = 230, N = 24, HEAD = 2, WIDE = HEAD + N * 3, ROW = N * 12;

const SKIN = /* glsl */ `
attribute vec4 joints, weights; attribute float kind;
mat4 bone(int j) { int c = ${HEAD} + j * 3; vec4 a = own(c), b = own(c + 1), d = own(c + 2); return mat4(a.x, b.x, d.x, 0.0, a.y, b.y, d.y, 0.0, a.z, b.z, d.z, 0.0, a.w, b.w, d.w, 1.0); }
mat4 pose() { ivec4 j = ivec4(joints + 0.5); mat4 m = bone(j.x) * weights.x; if (weights.y > 0.0) m += bone(j.y) * weights.y; if (weights.z > 0.0) m += bone(j.z) * weights.z; if (weights.w > 0.0) m += bone(j.w) * weights.w; return m; }`;
/** The phone is only there for those who use it. */
const HIDE = 'if (kind > 3.5 && own(0).w < 0.5) transformed = vec3(0.0, 0.6, 0.0);';

function skin(own: { value: THREE.Texture | null }, people: { value: THREE.Texture | null }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.85 });
  m.name = 'people';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { ownTexture: own, people });
    s.vertexShader = s.vertexShader.replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${ownNumbers}\n${SKIN}\nvarying vec3 vAt; varying vec4 vDye; flat varying int vKind; varying float vTop;`)
      .replace('#include <beginnormal_vertex>', 'mat4 posed = pose();\nvec3 objectNormal = mat3(posed) * normal;')
      .replace('#include <begin_vertex>', `vec3 transformed = (posed * vec4(position, 1.0)).xyz;\n${HIDE}\nvec4 own0 = own(0); vAt = vec3(uv, own0.x); vec4 own1 = own(1); vDye = vec4(own0.yz, own1.xy); vKind = int(kind + 0.5); vTop = (position.y - own1.z) / 0.012;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray people; varying vec3 vAt; varying vec4 vDye; flat varying int vKind; varying float vTop;')
      .replace('#include <color_fragment>', `vec4 look = texture(people, vAt); float cloth = 0.0, rough = 0.62;
if (vKind == 2) { if (look.a < 0.42) discard; rough = 0.55; } else if (vKind == 0) { cloth = look.a; rough = mix(0.6, 0.9, cloth); } else if (vKind == 3) rough = 0.7;
if (vKind > 3) { look.rgb = vKind == 5 ? vec3(0.55, 0.68, 0.8) : vec3(0.02); rough = 0.2; }
if (cloth > 0.0) { // Clothes: the same cut in another colour. Tops turn their hue, and what is white or grey takes a little dye. Trousers only get darker or lighter.
  const vec3 k = vec3(0.57735), seen = vec3(0.2126, 0.7152, 0.0722); vec3 c = look.rgb, other = c * vDye.z; float top = clamp(vTop, 0.0, 1.0);
  if (top > 0.0) {
    float a = vDye.x, g = dot(c, seen), high = max(c.r, max(c.g, c.b)), grey = 1.0 - (high - min(c.r, min(c.g, c.b))) / max(high, 1e-3);
    vec3 turned = max(c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - cos(a)), vec3(0.0)), dye = 0.55 + 0.45 * cos(a + vec3(0.0, 2.1, 4.2));
    turned = mix(turned, c * dye / dot(dye, seen), vDye.w * smoothstep(0.6, 0.95, grey)); turned *= g / max(dot(turned, seen), 1e-3);
    other = mix(other, turned * vDye.y, top);
  }
  look.rgb = mix(c, other, cloth);
}
diffuseColor.rgb = look.rgb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <emissivemap_fragment>', 'if (vKind == 5) totalEmissiveRadiance += look.rgb * 0.5;');
  };
  m.customProgramCacheKey = () => 'city people';
  return m;
}
function depth(own: { value: THREE.Texture | null }): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { ownTexture: own });
    s.vertexShader = s.vertexShader.replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${ownNumbers}\n${SKIN}`).replace('#include <begin_vertex>', `vec3 transformed = (pose() * vec4(position, 1.0)).xyz;\n${HIDE}`);
  };
  m.customProgramCacheKey = () => 'city people depth';
  return m;
}

const PLACE = new THREE.Matrix4(), TURN = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), AT = new THREE.Vector3(), SIZE = new THREE.Vector3();

/** Many people in two draw calls. They arrive a few at a time: who is not there yet is not drawn. */
export class Crowd {
  readonly group = new THREE.Group();
  private readonly near: Pool; private readonly rest: Pool; private readonly shade = new Patches(NEAR + REST, false);
  private readonly ids: (readonly [number, number, number] | null)[] = CAST.map(() => null);
  private readonly moves: Map<Act, Moves>[] = CAST.map(() => new Map());
  private readonly pictures: THREE.DataArrayTexture;
  private readonly turns: Record<string, Int16Array> = {}; private readonly hips: Record<string, Int16Array> = {};
  private readonly mats: THREE.Material[] = []; private readonly eye = new Eye();
  private readonly sheet: CanvasRenderingContext2D; private gone = false;
  /** All of them are here. */
  readonly complete: Promise<void>;

  static async load(base = '/city'): Promise<Crowd> { return new Crowd(await read<About>(`${base}/people.bin`), base); }

  private constructor(private readonly pack: Pack<About>, private readonly base: string) {
    const { people, picture: [w, h] } = pack.about, half = matchMedia('(pointer: coarse)').matches ? 2 : 1, sum = (f: (p: Person) => number) => people.reduce((n, p) => n + f(p), 0);
    this.group.name = 'people';
    for (const s of ['female', 'male'] as const) { this.turns[s] = new Int16Array(pack.get(`${s}/turns`).buffer); this.hips[s] = new Int16Array(pack.get(`${s}/hips`).buffer); }
    const t = this.pictures = new THREE.DataArrayTexture(new Uint8Array((w / half) * (h / half) * 4 * people.length), w / half, h / half, people.length);
    t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    const c = document.createElement('canvas'); c.width = 1024 / half; c.height = h / half; this.sheet = c.getContext('2d', { willReadFrequently: true })!;
    const pool = (most: number, corners: number, faces: number, close: boolean) => {
      const own = { value: null as THREE.Texture | null }, m = skin(own, { value: t }), p = new Pool(most, corners, faces * 3, m, WIDE); own.value = p.ownTexture; this.mats.push(m); p.receiveShadow = true;
      if (close) { const d = depth(own); this.mats.push(d); p.customDepthMaterial = d; p.castShadow = true; }
      return p;
    };
    this.near = pool(NEAR, sum((p) => p.corners[0]), sum((p) => p.faces[0]), true); this.rest = pool(REST, sum((p) => p.corners[1] + p.corners[2]), sum((p) => p.faces[1] + p.faces[2]), false);
    this.group.add(this.shade, this.near, this.rest);
    // Three at a time, one of every kind first.
    const seen = new Set<Role>(), first = people.map((p, i) => ({ p, i })).sort((a, b) => a.i - b.i), order = [...first.filter(({ p }) => !seen.has(p.role) && !!seen.add(p.role)), ...first].map(({ i }) => i), queue = [...new Set(order)];
    const work = async () => { for (let i = queue.shift(); i !== undefined && !this.gone; i = queue.shift()) await this.fetch(i).catch((e: unknown) => { console.error('city: someone is missing', e); }); };
    this.complete = Promise.all([work(), work(), work()]).then(() => undefined);
  }

  private async fetch(i: number): Promise<void> {
    const [shape, picture] = await Promise.all([read<null>(`${this.base}/people/${i}.bin`), fetch(`${this.base}/people/${i}.webp`).then((r) => { if (!r.ok) throw new Error(`${r.status} person ${i}`); return r.blob(); }).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' }))]);
    if (this.gone) { picture.close(); return; }
    const p = this.pack.about.people[i]!, t = this.pictures, { width, height } = t.image, data = t.image.data as Uint8Array, all = width * 4 / 3, base = i * width * height * 4;
    this.sheet.drawImage(picture, 0, 0, all, height); picture.close();
    // To the right of the picture stands what goes into its alpha: where there is cloth, and where there is hair.
    const px = this.sheet.getImageData(0, 0, all, height).data, body = width * 2 / 3, half = height / 2;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const from = (y * all + x) * 4, to = base + (y * width + x) * 4; data[to] = px[from]!; data[to + 1] = px[from + 1]!; data[to + 2] = px[from + 2]!;
      data[to + 3] = x < body ? px[((y >> 1) * all + width + (x >> 1)) * 4]! : y >= half ? px[(y * all + width + x - body) * 4]! : 255;
    }
    t.addLayerUpdate(i); t.needsUpdate = true;
    const raw = shape.get('v'), view = new DataView(raw.buffer, raw.byteOffset, raw.length), level = (k: number): THREE.BufferGeometry => {
      const bytes = shape.get(`${k}`), index = new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4), to = new Map<number, number>(), own = new Uint32Array(index.length);
      index.forEach((q, n) => { let c = to.get(q); if (c === undefined) { c = to.size; to.set(q, c); } own[n] = c; });
      const n = to.size, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Uint16Array(n * 2), joints = new Uint8Array(n * 4), weights = new Uint8Array(n * 4), kind = new Uint8Array(n);
      for (const [q, c] of to) {
        const o = q * 24; for (let a = 0; a < 3; a++) { pos[c * 3 + a] = p.min[a]! + (view.getUint16(o + a * 2, true) / 65535) * p.size; nor[c * 4 + a] = view.getInt8(o + 8 + a); }
        kind[c] = view.getUint16(o + 6, true); uv[c * 2] = view.getUint16(o + 12, true); uv[c * 2 + 1] = view.getUint16(o + 14, true); for (let a = 0; a < 4; a++) { joints[c * 4 + a] = raw[o + 16 + a]!; weights[c * 4 + a] = raw[o + 20 + a]!; }
      }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
      g.setAttribute('joints', new THREE.BufferAttribute(joints, 4)); g.setAttribute('weights', new THREE.BufferAttribute(weights, 4, true)); g.setAttribute('kind', new THREE.BufferAttribute(kind, 1)); g.setIndex(new THREE.BufferAttribute(own, 1));
      return g;
    };
    const [a, b, c] = [level(0), level(1), level(2)]; this.ids[i] = [this.near.addGeometry(a), this.rest.addGeometry(b), this.rest.addGeometry(c)];
    for (const g of [a, b, c]) g.dispose();
    this.move(i, 'stand'); this.move(i, 'walk');
  }

  /** The joints of one person through one act. Worked out when first needed, from what everybody with that skeleton does. */
  private move(who: number, act: Act): Moves {
    const had = this.moves[who]!.get(act); if (had) return had;
    const { people, doing, joints } = this.pack.about, p = people[who]!, d = doing[p.skeleton], { from, frames, seconds } = d.acts[act]!, turns = this.turns[p.skeleton]!, hips = this.hips[p.skeleton]!, rows = new Float32Array(frames * ROW), tall = p.leg / d.leg;
    const q = joints.map(() => new THREE.Quaternion()), at = joints.map(() => new THREE.Vector3()), m = new THREE.Matrix4(), back = p.back.map((b) => new THREE.Matrix4().set(b[0]!, b[3]!, b[6]!, b[9]!, b[1]!, b[4]!, b[7]!, b[10]!, b[2]!, b[5]!, b[8]!, b[11]!, 0, 0, 0, 1)), one = new THREE.Vector3(1, 1, 1);
    const seated = act === 'sit' || act === 'ride' || act === 'cycle' || act === 'drive', foot = new Float32Array(frames * 2), low = new Float32Array(frames);
    for (let f = 0; f < frames; f++) {
      const h = (from + f) * 4, y = hips[h + 1]! / 10000;
      joints.forEach((up, j) => {
        const o = (j * d.total + from + f) * 4; q[j]!.set(turns[o]!, turns[o + 1]!, turns[o + 2]!, turns[o + 3]!).normalize();
        if (up < 0) at[j]!.set((hips[h]! / 10000) * tall, seated ? y : y * tall, (hips[h + 2]! / 10000) * (seated ? 1 : tall)); else { at[j]!.fromArray(p.offsets[j]!).applyQuaternion(q[up]!).add(at[up]!); q[j]!.premultiply(q[up]!); }
        const e = m.compose(at[j]!, q[j]!, one).multiply(back[j]!).elements, r = f * ROW + j * 12;
        for (let c = 0; c < 4; c++) { rows[r + c] = e[c * 4]!; rows[r + 4 + c] = e[c * 4 + 1]!; rows[r + 8 + c] = e[c * 4 + 2]!; }
      });
      const [L, R] = [at[18]!, at[22]!], left = L.y < R.y; foot[f * 2] = left ? 0 : 1; foot[f * 2 + 1] = left ? L.z : R.z; low[f] = left ? R.z : L.z;
    }
    // How far one round of it carries this very body: as far as its standing foot goes back.
    let metres = 0; if (act === 'walk' || act === 'jog') {
      let gone = 0, count = 0; for (let f = 0; f < frames; f++) { const n = (f + 1) % frames; if (foot[f * 2] === foot[n * 2]) { gone += foot[f * 2 + 1]! - foot[n * 2 + 1]!; count++; } }
      metres = act === 'walk' ? (gone / count) * frames : 1.92 * tall;
    }
    const made: Moves = { rows, frames, seconds, metres }; this.moves[who]!.set(act, made); return made;
  }
  /** Where in an act they are: the frame before, and how far on to the next. */
  private phase(m: Moves, act: Act, t: number, size: number): number {
    const turns = act === 'cycle' ? t / CRANK : m.metres ? (t * SPEED[act === 'jog' ? 'jog' : 'walk']) / (m.metres * size) : t / m.seconds;
    return (turns - Math.floor(turns)) * m.frames;
  }

  /** Draws the first `n` figures. Picks the level of detail by distance to the camera, skips what is behind it. */
  draw(list: readonly Figure[], n: number, camera: THREE.PerspectiveCamera): void {
    const { near, rest, eye, shade } = this, people = this.pack.about.people;
    eye.look(camera); near.begin(); rest.begin(); shade.begin();
    for (let i = 0; i < n; i++) {
      const f = list[i]!, ids = this.ids[f.who]; if (!ids) continue;
      const far = eye.distance(f.x, f.y + 0.9, f.z); if (far > 240 || (far > 3 && !eye.sees(f.x, f.y + 0.9, f.z, 1.3))) continue;
      const level = far < 9 && !near.full ? 0 : far < 30 ? 1 : 2, pool = level ? rest : near; if (pool.full) continue;
      const p = people[f.who]!, own = pool.own, at = pool.put(ids[level]!, PLACE.compose(AT.set(f.x, f.y, f.z), TURN.setFromAxisAngle(UP, f.yaw), SIZE.setScalar(f.size)));
      // Their clothes: the size says which, so they stay the same from one picture to the next.
      const r = Math.abs(Math.sin(f.size * 9173.13 + f.who * 7.7)) * 43.7, a = r - Math.floor(r), b = (r * 7.3) % 1;
      own[at] = f.who; own[at + 1] = (a * 2 - 1) * 3.1 * p.dye; own[at + 2] = 1 + (b - 0.55) * 0.6 * p.dye; own[at + 3] = f.act === 'phone' || (f.was === 'phone' && (f.left ?? 0) > 0.5) ? 1 : 0; own[at + 4] = 1 + (((r * 3.1) % 1) - 0.6) * 0.5 * p.dye; own[at + 5] = ((r * 5.3) % 1) * 0.6 * p.dye; own[at + 6] = p.hem;
      const m = this.move(f.who, f.act), k = this.phase(m, f.act, f.t, f.size), f0 = Math.floor(k), w = k - f0, A = f0 * ROW, B = ((f0 + 1) % m.frames) * ROW, rows = m.rows, o = at + HEAD * 4, left = f.was ? f.left ?? 0 : 0;
      for (let q = 0; q < ROW; q++) own[o + q] = rows[A + q]! + (rows[B + q]! - rows[A + q]!) * w;
      if (left > 0 && f.was) { const m2 = this.move(f.who, f.was), k2 = this.phase(m2, f.was, f.wasT ?? 0, f.size), g = Math.floor(k2), w2 = k2 - g, C = g * ROW, D = ((g + 1) % m2.frames) * ROW, r2 = m2.rows; for (let q = 0; q < ROW; q++) { const v = r2[C + q]! + (r2[D + q]! - r2[C + q]!) * w2; own[o + q] = own[o + q]! + (v - own[o + q]!) * left; } }
      if (far < 60 && f.act !== 'ride' && f.act !== 'cycle' && f.act !== 'drive') shade.put(f.x, f.y, f.z, f.yaw, 0.85, f.act === 'sit' ? 1.1 : 0.8, 0.5 * (1 - Math.max(0, far - 40) / 20), 0.05);
    }
    near.end(); rest.end(); shade.end();
  }

  dispose(): void {
    this.gone = true; this.near.dispose(); this.rest.dispose(); this.shade.dispose(); this.pictures.dispose();
    for (const m of this.mats) m.dispose(); for (const m of this.moves) m.clear();
    this.group.clear(); this.group.removeFromParent();
  }
}
