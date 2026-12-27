import * as THREE from 'three';
import { drawWords } from './draw-words';
import { read, type Pack } from './pack';
import { Eye, ownNumbers, Patches, Pool } from './pool';
import { DIGIT } from './words';

export type VehicleKind = 'hatch' | 'sedan' | 'suv' | 'taxi' | 'cab' | 'auto' | 'van' | 'bus' | 'coach' | 'truck' | 'scooter' | 'bicycle' | 'ambulance' | 'police' | 'jet' | 'motorbike' | 'cruiser';
export type Vehicle = {
  kind: VehicleKind; /** The paint, 0xRRGGBB. */ colour: number; x: number; y: number; z: number; yaw: number; pitch: number; roll: number;
  /** Metres travelled, turns the wheels. */ run: number; /** Radians, to the left when positive. Beyond 0.12 the indicator flashes. */ steer: number; braking: boolean;
  /** Parked: no lamps at night. */ off?: boolean;
  /** Makes the number plate. Without it the place in the list does. */ id?: number;
};
type Place = readonly [x: number, y: number, z: number];
/** Places in rows, for buses and the aeroplane: first the left side from the window in, then the right side from the aisle out. */
function rows(y: number, from: number, step: number, count: number, across: readonly number[], skip?: (row: number, left: boolean) => boolean): Place[] {
  const out: Place[] = [];
  for (let i = 0; i < count; i++) for (const s of [1, -1]) if (!skip?.(i, s > 0)) for (const x of s > 0 ? across : [...across].reverse()) out.push([s * x, y, from - i * step]);
  return out;
}
/**
 * Metres. `seats` are where a `Figure` goes: its own origin, so that it fits the cushion below it. The first one is whoever drives, on the right as in India:
 * 'drive' in a closed vehicle, 'ride' on two wheels and in an auto. The others are for 'sit'. The eyes of someone who sits are 1.2 m above that point.
 */
export const VEHICLES: Record<VehicleKind, { length: number; width: number; height: number; wheelbase: number; seats: readonly Place[] }> = {
  hatch: { length: 3.8, width: 1.68, height: 1.52, wheelbase: 2.44, seats: [[-0.36, 0.26, 0.02], [0.36, 0.05, 0.02], [0.38, 0.05, -0.72], [-0.38, 0.05, -0.72]] },
  sedan: { length: 4.45, width: 1.74, height: 1.49, wheelbase: 2.6, seats: [[-0.36, 0.23, 0.04], [0.36, 0.02, 0.04], [0.37, 0.01, -0.7], [-0.37, 0.01, -0.7]] },
  suv: { length: 4.3, width: 1.8, height: 1.7, wheelbase: 2.62, seats: [[-0.36, 0.36, 0.06], [0.36, 0.17, 0.06], [0.38, 0.18, -0.76], [-0.38, 0.18, -0.76]] },
  taxi: { length: 4.3, width: 1.66, height: 1.78, wheelbase: 2.46, seats: [[-0.35, 0.28, 0], [0.35, 0.11, 0], [0.34, 0.11, -0.64], [-0.34, 0.11, -0.64]] },
  cab: { length: 4.45, width: 1.74, height: 1.66, wheelbase: 2.6, seats: [[-0.36, 0.23, 0.04], [0.36, 0.02, 0.04], [0.37, 0.01, -0.7], [-0.37, 0.01, -0.7]] },
  auto: { length: 2.55, width: 1.33, height: 1.74, wheelbase: 1.88, seats: [[-0.02, 0.27, 0.14], [0.34, 0.31, -0.54], [-0.34, 0.31, -0.54]] },
  van: { length: 4.7, width: 1.78, height: 1.98, wheelbase: 2.85, seats: [[-0.36, 0.5, 0.7], [0.36, 0.35, 0.7]] },
  bus: { length: 11, width: 2.5, height: 3.07, wheelbase: 5.8, seats: [[-0.72, 1.0, 4.18], ...rows(0.85, 3, 7.6 / 9, 10, [0.915, 0.485], (i, left) => left && (i === 4 || i === 5))] },
  coach: { length: 12, width: 2.55, height: 3.51, wheelbase: 6.2, seats: [[-0.74, 1.2, 4.53], ...rows(1.21, 3.5, 0.86, 11, [0.92, 0.46])] },
  truck: { length: 8.2, width: 2.4, height: 3.08, wheelbase: 5.05, seats: [[-0.62, 1.18, 2.88], [0.62, 1.03, 2.88]] },
  scooter: { length: 1.82, width: 0.7, height: 1.17, wheelbase: 1.27, seats: [[0, 0.37, -0.24], [0, 0.4, -0.58]] },
  bicycle: { length: 1.78, width: 0.58, height: 1.06, wheelbase: 1.08, seats: [[0, 0.5, -0.27]] },
  ambulance: { length: 4.95, width: 1.88, height: 2.32, wheelbase: 2.95, seats: [[-0.36, 0.5, 0.7], [0.36, 0.35, 0.7]] },
  police: { length: 4.3, width: 1.8, height: 1.82, wheelbase: 2.62, seats: [[-0.36, 0.36, 0.06], [0.36, 0.17, 0.06], [0.38, 0.18, -0.76], [-0.38, 0.18, -0.76]] },
  jet: { length: 37, width: 34, height: 11.55, wheelbase: 13, seats: [[-0.5, 3.6, 15.4], ...rows(3.42, 10.78, 0.82, 14, [1.47, 1.0, 0.53])] },
  motorbike: { length: 2.0, width: 0.72, height: 1.2, wheelbase: 1.36, seats: [[0, 0.36, -0.22], [0, 0.4, -0.62]] },
  cruiser: { length: 2.3, width: 0.86, height: 1.26, wheelbase: 1.56, seats: [[0, 0.27, -0.24], [0, 0.32, -0.62]] },
};
const KINDS = Object.keys(VEHICLES) as VehicleKind[];

type Part = { name: string; min: [number, number, number]; size: number };
type Wheels = { at: [number, number, number, number, 0 | 1][]; bars?: [number, number] };
type About = Record<string, { levels: { body: Part; glass: Part | null }[]; gaps: [number, number, number, number][][]; wheels: Wheels }>;
type AboutCabins = Record<string, { body: Part; glass: Part | null }>;
/** Which kinds one can ride in, and how much light there is inside by day. */
const ROOMS: Partial<Record<VehicleKind, number>> = { cab: 0.1, taxi: 0.1, auto: 0.14, bus: 0.14, coach: 0.16, jet: 0.3 };
const GAPS_AT = 8, WIDE = GAPS_AT + 48;

function shape(pack: Pack<unknown>, p: Part): THREE.BufferGeometry {
  const raw = pack.get(`${p.name}/v`), n = raw.length / 28, view = new DataView(raw.buffer, raw.byteOffset, raw.length), g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), nor = new Int16Array(n * 4), tint = new Uint8Array(n * 4), surf = new Uint8Array(n * 4), uv = new Uint16Array(n * 2);
  for (let i = 0; i < n; i++) {
    const at = i * 28;
    for (let c = 0; c < 3; c++) { pos[i * 3 + c] = p.min[c]! + (view.getUint16(at + c * 2, true) / 65535) * p.size; nor[i * 4 + c] = view.getInt16(at + 8 + c * 2, true); }
    for (let c = 0; c < 4; c++) { tint[i * 4 + c] = raw[at + 16 + c]!; surf[i * 4 + c] = raw[at + 20 + c]!; }
    uv[i * 2] = view.getUint16(at + 24, true); uv[i * 2 + 1] = view.getUint16(at + 26, true);
  }
  const index = pack.get(`${p.name}/i`);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 4, true)); g.setAttribute('surf', new THREE.BufferAttribute(surf, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(index.buffer, index.byteOffset, index.length / 4), 1));
  return g;
}

/** What all vehicles share: the picture with the writing, wheel places, door lines, the hour and the flashing of lamps. */
type Shared = { words: { value: THREE.Texture | null }; kinds: { value: THREE.DataTexture }; night: { value: number }; time: { value: number } };

const MOVE = /* glsl */ `
vec3 turnX(vec3 p, float a) { float s = sin(a), c = cos(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
vec3 turnY(vec3 p, float a) { float s = sin(a), c = cos(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
vec3 turnZ(vec3 p, float a) { float s = sin(a), c = cos(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
/** Turns a part about its own place. With move at 0 only the direction changes. */
vec3 moved(vec3 p, int part, float kind, vec4 drive, float move) {
  if (part == 0 || part > 8) return p;
  int row = int(kind);
  if (part == 8) { vec4 c = texelFetch(kinds, ivec2(p.x > 0.0 || move < 0.5 ? 0 : 1, row), 0); vec4 b = texelFetch(kinds, ivec2(7, row), 0); vec3 o = vec3(position.x > 0.0 ? b.x : -b.x, b.y, b.z) * move; return turnZ(p - o, time * 9.0) + o; }
  vec4 bars = texelFetch(kinds, ivec2(6, row), 0), w = texelFetch(kinds, ivec2(min(part, 6) - 1, row), 0);
  float steers = w.w < 0.0 ? 1.0 : 0.0;
  if (part < 7) { vec3 o = w.xyz * move; p = turnX(p - o, mod(drive.x / abs(w.w), 6.2831853)); if (bars.z < 0.5) p = turnY(p, drive.y * steers); p += o; }
  if (bars.z > 0.5 && (part == 7 || steers > 0.5)) { vec3 o = vec3(0.0, 0.0, bars.x) * move; p = turnX(p - o, bars.y); p = turnY(p, drive.y); p = turnX(p, -bars.y) + o; }
  return p;
}`;

type Inside = { room: { value: number }; which: { value: number }; paint: { value: THREE.Color } };
/** `alone` and `clear` are for a cabin, which is no part of a pool: its walls and its windows, seen from within. */
function material(shared: Shared, own: { value: THREE.Texture | null }, look: 'near' | 'far' | 'glass' | 'alone' | 'clear', inside?: Inside): THREE.MeshStandardMaterial {
  const clear = look === 'clear', alone = look === 'alone' || clear, glass = look === 'glass' || clear, m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, transparent: glass, depthWrite: !glass, envMapIntensity: 1, side: clear ? THREE.BackSide : THREE.FrontSide });
  m.name = `vehicle ${look}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { ownTexture: own }, inside);
    s.vertexShader = s.vertexShader.replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>
${alone ? 'uniform float room, which; uniform vec3 paint; vec4 own(int column) { return column == 0 ? vec4(paint, which) : column == 1 ? vec4(0.0) : vec4(1204.0, 0.0, 0.0, 0.0); }' : ownNumbers}
uniform sampler2D kinds; uniform float night, time;
attribute vec4 tint, surf; varying vec4 vTint, vSurf; varying vec3 vGlow, vHere, vFacing; varying vec2 vWord; flat varying int vKind;
${MOVE}`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
vec4 own0 = own(0), own1 = own(1), own2 = own(2);
int code = int(surf.w * 255.0 + 0.5), part = code & 15, lamp = code >> 4;`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = moved(objectNormal, part, own0.w, own1, 0.0);')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
transformed = moved(transformed, part, own0.w, own1, 1.0);
vTint = vec4(tint.rgb * tint.rgb * (tint.rgb * 0.305306011 + 0.682171111) + tint.rgb * 0.012522878, tint.a);
vTint.rgb *= mix(vec3(1.0), own0.rgb, step(0.8, tint.a)); vSurf = surf; vHere = position; vFacing = normal; vKind = int(own0.w);
vWord = uv; if (part >= 9) vWord.x += ${DIGIT.toFixed(6)} * mod(floor(own2.x / pow(10.0, float(part - 9))), 10.0);
float on = 1.0 - own2.y, dark = night * on, blink = step(0.5, fract(time * 1.35)) * on;
vGlow = vec3(0.0);
if (lamp == 1) vGlow = vec3(1.0, 0.94, 0.82) * (0.1 * on + 6.0 * dark);
else if (lamp == 2) vGlow = vec3(1.0, 0.05, 0.03) * (0.8 * dark + 3.0 * own1.z * on);
else if (lamp == 9) vGlow = vec3(1.0, 0.42, 0.04) * 4.0 * blink * step(0.12, own1.y);
else if (lamp == 10) vGlow = vec3(1.0, 0.42, 0.04) * 4.0 * blink * step(0.12, -own1.y);
else if (lamp == 4) vGlow = vec3(1.0, 0.9, 0.65) * (0.12 + 1.5 * dark);
else if (lamp == 5) vGlow = -vec3(1.0, 0.86, 0.66) * (0.2 + 0.5 * max(normal.y, 0.0) + 0.14 * abs(normal.x)) * surf.z * ${alone ? '(room + 0.5 * dark)' : '2.4 * dark'};
else if (lamp == 3) vGlow = vec3(1.0, 0.84, 0.6) * 0.8 * dark;
else if (lamp == 6) vGlow = vec3(1.0, 0.03, 0.03) * 2.6 * step(0.5, fract(time * 1.7)) * on;
else if (lamp == 7) vGlow = vec3(0.05, 0.16, 1.0) * 3.0 * step(0.5, fract(time * 1.7 + 0.5)) * on;
else if (lamp == 8) vGlow = vec3(1.4);
else if (lamp == 11) vGlow = vec3(1.0) * 9.0 * step(0.93, fract(time * 0.8)) * on;
else if (lamp == 12) vGlow = vec3(1.0, 0.05, 0.03) * 9.0 * step(0.9, fract(time * 0.9 + 0.4)) * on;
else if (lamp == 13) vGlow = vec3(0.05, 1.0, 0.25) * 3.0 * on;
else if (lamp == 14) vGlow = vec3(1.0, 0.05, 0.05) * 3.0 * on;
else if (lamp == 15) vGlow = vec3(1.0, 0.93, 0.8) * 1.6;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D kinds, words; varying vec4 vTint, vSurf; varying vec3 vGlow, vHere, vFacing; varying vec2 vWord; flat varying int vKind;
vec3 seg(vec2 p, vec4 s) { vec2 a = p - s.xy, b = s.zw - s.xy; return vec3(length(a - b * clamp(dot(a, b) / max(dot(b, b), 1e-6), 0.0, 1.0)), normalize(vec2(-b.y, b.x) + 1e-7)); }`)
      .replace('#include <color_fragment>', `diffuseColor.rgb = vTint.rgb;
vec3 shine = vGlow; float written = 0.0;
if (vWord.x > 0.0) { vec4 word = texture2D(words, vWord); diffuseColor.rgb = mix(diffuseColor.rgb, word.rgb, word.a); written = word.a; if (shine.r > 0.0) shine *= word.rgb * word.a; }
if (shine.r < 0.0) shine *= -diffuseColor.rgb; // lit by the lamp in the roof
float seam = 0.0;
${look === 'near' || look === 'alone' ? `if (vTint.a > 0.3) {
  vec4 many = texelFetch(kinds, ivec2(${GAPS_AT}, vKind), 0); vec3 f = abs(vFacing); int from = 0, to; vec2 q;
  if (f.x > 0.62 && f.y < 0.7) { q = vHere.zy; to = int(many.x); }
  else if (f.y > 0.5) { q = vec2(abs(vHere.x), vHere.z); from = int(many.x); to = from + int(many.y); }
  else { q = vec2(abs(vHere.x), vHere.y); from = int(many.x + many.y); to = from + int(many.z); if (vHere.z < 0.0) { from = to; to += int(many.w); } }
  vec3 d = vec3(9.0, 1.0, 0.0);
  for (int i = from; i < to; i++) { vec3 e = seg(q, texelFetch(kinds, ivec2(${GAPS_AT + 1} + i, vKind), 0)); if (e.x < d.x) d = e; }
  float px = max(length(vec2(dot(dFdx(q), d.yz), dot(dFdy(q), d.yz))), 1e-4);
  seam = clamp((0.0032 - d.x) / px + 0.5, 0.0, 1.0) * min(1.0, 0.0064 / px);
  diffuseColor.rgb *= 1.0 - 0.93 * seam;
}` : ''}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= mix(mix(vSurf.x, 0.55, written), 1.0, seam);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= vSurf.y * (1.0 - written);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += shine;')
      // The street and its houses stand between the paint and the lower part of the sky.
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
{ vec3 bounce = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); radiance *= mix(0.35, 1.0, smoothstep(-0.12, 0.3, bounce.y)); }`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vSurf.z; reflectedLight.indirectSpecular *= clamp(vSurf.z * 1.6 - 0.2, 0.0, 1.0); reflectedLight.directDiffuse *= 0.5 + 0.5 * vSurf.z;');
    if (glass) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float body = ${clear ? '0.06' : '0.5'}, a = clamp(body + dot(totalSpecular, vec3(0.5)), 0.0, 1.0);
outgoingLight = (totalDiffuse * body + totalSpecular) / a; diffuseColor.a = a;
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `vehicle ${look}`;
  return m;
}
/** Shadows need the wheels where they are, and nothing else. */
function depth(shared: Shared, own: { value: THREE.Texture | null }): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { ownTexture: own });
    s.vertexShader = s.vertexShader.replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${ownNumbers}\nuniform sampler2D kinds; uniform float time; attribute vec4 surf;\n${MOVE}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = moved(transformed, int(surf.w * 255.0 + 0.5) & 15, own(0).w, own(1), 1.0);');
  };
  m.customProgramCacheKey = () => 'vehicle depth';
  return m;
}

type Ids = { body: number; glass: number };
const NEAR = 40, REST = 260, TURN = new THREE.Euler(0, 0, 0, 'YXZ'), WHERE = new THREE.Matrix4(), TINT = new THREE.Color();

/** Cars, buses, two-wheelers and the aeroplane, all of them in a handful of draw calls. */
export class Vehicles {
  readonly group = new THREE.Group();
  /** The shapes are fetched in the background. Until then nothing is drawn. */
  readonly ready: Promise<void>;
  private pack: Pack<About> | null = null;
  private readonly shared: Shared = { words: { value: null }, kinds: { value: new THREE.DataTexture(new Float32Array(WIDE * KINDS.length * 4), WIDE, KINDS.length, THREE.RGBAFormat, THREE.FloatType) }, night: { value: 0 }, time: { value: 0 } };
  private near: Pool | null = null; private rest: Pool | null = null; private glass: Pool | null = null;
  private readonly ids = new Map<VehicleKind, Ids[]>();
  private readonly shade = new Patches(NEAR + REST, false); private readonly beams = new Patches(120, true);
  private readonly eye = new Eye();
  private readonly mats: THREE.Material[] = [];
  private readonly cabins = new Map<VehicleKind, THREE.Group>(); private insides: Promise<Pack<AboutCabins>> | null = null;
  private readonly paints = new Map<VehicleKind, { value: THREE.Color }>();
  private gone = false;

  constructor(private readonly base = '/city') {
    this.group.name = 'vehicles';
    this.ready = read<About>(`${base}/vehicles.bin`).then((p) => { if (!this.gone) this.fill(p); });
  }

  private fill(pack: Pack<About>): void {
    this.pack = pack;
    const kinds = KINDS.filter((k) => pack.about[k]), shapes = kinds.map((k) => pack.about[k]!.levels.map((l) => ({ body: shape(pack, l.body), glass: l.glass ? shape(pack, l.glass) : null }))), data = this.shared.kinds.value.image.data as Float32Array;
    const size = (list: (THREE.BufferGeometry | null)[]) => list.reduce(([v, i], g) => [v + (g?.attributes.position!.count ?? 0), i + (g?.index!.count ?? 0)] as [number, number], [0, 0] as [number, number]);
    const pool = (most: number, list: (THREE.BufferGeometry | null)[], look: 'near' | 'far' | 'glass') => {
      const own = { value: null as THREE.Texture | null }, m = material(this.shared, own, look), p = new Pool(most, ...size(list), m, 3); own.value = p.ownTexture; this.mats.push(m);
      if (look === 'near') { const d = depth(this.shared, own); this.mats.push(d); p.customDepthMaterial = d; p.castShadow = true; }
      p.receiveShadow = look !== 'glass'; if (look === 'glass') p.renderOrder = 2;
      return p;
    };
    const near = this.near = pool(NEAR, shapes.map((s) => s[0]!.body), 'near'), rest = this.rest = pool(REST, shapes.flatMap((s) => [s[1]!.body, s[2]!.body]), 'far'), glass = this.glass = pool(NEAR, shapes.map((s) => s[0]!.glass), 'glass');
    kinds.forEach((kind, i) => {
      const [a, b, c] = shapes[i]!, about = pack.about[kind]!, row = KINDS.indexOf(kind) * WIDE * 4;
      this.ids.set(kind, [{ body: near.addGeometry(a!.body), glass: a!.glass ? glass.addGeometry(a!.glass) : -1 }, { body: rest.addGeometry(b!.body), glass: -1 }, { body: rest.addGeometry(c!.body), glass: -1 }]);
      about.wheels.at.slice(0, 6).forEach(([x, y, z, r, steers], w) => { data.set([x, y, z, steers ? -r : r], row + w * 4); });
      if (about.wheels.bars) data.set([about.wheels.bars[0], about.wheels.bars[1], 1, 0], row + 24);
      if (kind === 'jet') data.set([5.75, 2.02, 3.3, 0], row + 28);
      data.set(about.gaps.map((g) => g.length), row + GAPS_AT * 4);
      about.gaps.flat().slice(0, WIDE - GAPS_AT - 1).forEach((g, n) => { data.set(g, row + (GAPS_AT + 1 + n) * 4); });
      for (const l of shapes[i]!) { l.body.dispose(); l.glass?.dispose(); }
    });
    this.shared.kinds.value.needsUpdate = true; this.shared.words.value = drawWords();
    this.group.add(this.shade, this.beams, near, rest, glass);
  }

  /** `night` from 0 to 1 switches the lamps on. */
  draw(list: readonly Vehicle[], n: number, camera: THREE.PerspectiveCamera, night: number): void {
    const { near, rest, glass, eye, shade, beams } = this;
    if (!near || !rest || !glass) return;
    eye.look(camera); this.shared.night.value = night; this.shared.time.value = (performance.now() / 1000) % 3600;
    near.begin(); rest.begin(); glass.begin(); shade.begin(); beams.begin();
    for (let i = 0; i < n; i++) {
      const v = list[i]!, ids = this.ids.get(v.kind); if (!ids) continue;
      const about = VEHICLES[v.kind], r = about.length * 0.55, far = Math.max(0, eye.distance(v.x, v.y + about.height / 2, v.z) - about.length * 0.45);
      if (about.length / (far + 1) < 0.0035 || (far > 9 && !eye.sees(v.x, v.y + about.height / 2, v.z, r + 0.6))) continue;
      const level = far < 15 + about.length * 0.5 && !near.full ? 0 : far < 48 + about.length * 1.5 ? 1 : 2, into = level ? rest : near;
      if (into.full) continue;
      WHERE.makeRotationFromEuler(TURN.set(-v.pitch, v.yaw, v.roll)).setPosition(v.x, v.y, v.z);
      const at = into.put(ids[level]!.body, WHERE); this.numbers(into, at, v, i);
      if (!level && ids[0]!.glass >= 0) this.numbers(glass, glass.put(ids[0]!.glass, WHERE), v, i);
      if (v.kind === 'jet') continue;
      const thin = about.width < 0.8;
      if (far < 160) shade.put(v.x, v.y, v.z, v.yaw, thin ? 0.6 : about.width + 0.5, about.length + (thin ? 0.2 : 0.5), (thin ? 0.42 : 0.72) * (1 - Math.max(0, far - 110) / 50), thin ? 0.2 : 0.55);
      if (night > 0.02 && !v.off && far < 130 && v.kind !== 'bicycle') { const d = about.length / 2 + 4.2; beams.put(v.x + Math.sin(v.yaw) * d, v.y, v.z + Math.cos(v.yaw) * d, v.yaw, about.width * 2.6, 9, 0.34 * night * (1 - Math.max(0, far - 80) / 50), 0); }
    }
    near.end(); rest.end(); glass.end(); shade.end(); beams.end();
  }
  private numbers(p: Pool, at: number, v: Vehicle, i: number): void {
    const o = p.own; TINT.setHex(v.colour);
    o[at] = TINT.r; o[at + 1] = TINT.g; o[at + 2] = TINT.b; o[at + 3] = KINDS.indexOf(v.kind);
    o[at + 4] = v.run % 10000; o[at + 5] = v.steer; o[at + 6] = v.braking ? 1 : 0; o[at + 7] = 0;
    o[at + 8] = 1000 + (((v.id ?? i) + 1) * 2659) % 8999; o[at + 9] = v.off ? 1 : 0;
  }

  /**
   * What a passenger sees of the vehicle they sit in, inside and out, at the same place and turned the same way as the vehicle.
   * Whoever shows it leaves the vehicle itself out of the list. The same group comes back every time. It fills as soon as its file is here.
   */
  cabin(kind: VehicleKind, colour = 0xe9e7e1): THREE.Group {
    const paint = this.paints.get(kind) ?? { value: new THREE.Color() }; this.paints.set(kind, paint); paint.value.setHex(colour);
    const had = this.cabins.get(kind); if (had) return had;
    const group = new THREE.Group(), light = ROOMS[kind]; group.name = `cabin of ${kind}`; this.cabins.set(kind, group);
    if (light === undefined) return group;
    this.insides ??= read<AboutCabins>(`${this.base}/cabins.bin`);
    Promise.all([this.insides, this.ready]).then(([pack]) => {
      const about = pack.about[kind]; if (this.gone || !about) return;
      const inside: Inside = { room: { value: light }, which: { value: KINDS.indexOf(kind) }, paint };
      for (const [part, look] of [[about.body, 'alone'], [about.glass, 'clear']] as const) {
        if (!part) continue;
        const m = material(this.shared, { value: null }, look, inside), mesh = new THREE.Mesh(shape(pack, part), m);
        this.mats.push(m); mesh.castShadow = mesh.receiveShadow = look === 'alone'; mesh.renderOrder = look === 'clear' ? 2 : 0; mesh.frustumCulled = false; group.add(mesh);
      }
    }).catch((e: unknown) => { this.insides = null; this.cabins.delete(kind); console.error('city: no cabin', e); });
    return group;
  }

  dispose(): void {
    this.gone = true;
    for (const c of this.cabins.values()) { for (const m of c.children) (m as THREE.Mesh).geometry.dispose(); c.clear(); c.removeFromParent(); }
    for (const p of [this.near, this.rest, this.glass]) p?.dispose();
    this.shade.dispose(); this.beams.dispose(); for (const m of this.mats) m.dispose();
    this.shared.kinds.value.dispose(); this.shared.words.value?.dispose(); this.group.clear(); this.group.removeFromParent();
  }
}
