import { CLOTH, HAIR, LIDS, LIPS, LOOK_START, PATTERNS, type Layer, type Look, type RegionId } from '@s2t/shared';
import * as THREE from 'three';

/** What scripts/masks.ts measured: how light each region is painted, so that a new colour keeps the folds and shadows. */
type Info = { light: [number, number, number]; hair: number; strands: number; skin: [number, number, number]; cheeks: [[number, number], [number, number]] };
const DIR = '/avatars/masks', loader = new THREE.TextureLoader(), painted = new Map<string, Promise<THREE.Texture>>();
let infos: Promise<Record<string, Info>> | null = null;
const mask = (name: string): Promise<THREE.Texture> => {
  let t = painted.get(name);
  if (!t) painted.set(name, (t = loader.loadAsync(`${DIR}/${name}.webp`).then((m) => { m.flipY = false; m.anisotropy = 4; m.wrapS = m.wrapT = THREE.RepeatWrapping; return m; })));
  return t;
};

const COMMON = /* glsl */ `
uniform sampler2D uZones; uniform vec4 uHair, uStreak;
float lumaOf(vec3 c) { return pow(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.4545); }
vec3 dye(vec3 to, vec3 was, float light) { return to * clamp(pow(lumaOf(was) / light, 1.55), 0.3, 1.9); }
float hash1(float n) { return fract(sin(n * 91.345) * 47453.545); }
float strand(float x) { float i = floor(x), f = fract(x); return mix(hash1(i), hash1(i + 1.0), f * f * (3.0 - 2.0 * f)); }
vec3 tint(vec3 to, vec3 was, float light) { return to * 0.85 * clamp(pow(lumaOf(was) / light, 1.3), 0.35, 1.5); }
vec3 dyeHair(vec3 was, vec2 uv, float light) {
  vec3 c = uHair.a > 0.5 ? tint(uHair.rgb, was, light) : was;
  if (uStreak.a > 0.5) c = mix(c, tint(uStreak.rgb, was, light), 0.8 * smoothstep(0.55, 0.85, 0.55 * strand(uv.x * 150.0 + sin(uv.y * 9.0) * 4.0) + 0.45 * strand(uv.x * 47.0 + sin(uv.y * 7.0) * 1.5)));
  return c;
}`;
const CLOTHES = /* glsl */ `
uniform vec4 uBase[3]; uniform vec3 uSecond[3]; uniform float uPattern[3]; uniform vec3 uLight;
float edge(float d) { float w = fwidth(d) + 1e-5; return smoothstep(-w, w, d); }
/** How much of the second colour shows here. Far away a fine pattern becomes its average. */
float pattern(float kind, vec2 uv) {
  float far = smoothstep(0.35, 1.1, max(length(dFdx(uv)), length(dFdy(uv))) * 46.0), v = 0.0, mean = 0.0;
  if (kind < 0.5) return 0.0;
  if (kind < 1.5) { v = edge(abs(fract(uv.y * 30.0) - 0.5) - 0.32); mean = 0.36; }
  else if (kind < 2.5) { vec2 q = abs(fract(uv * 22.0) - 0.5); v = 0.5 * edge(0.2 - q.x) + 0.5 * edge(0.2 - q.y); mean = 0.4; }
  else if (kind < 3.5) { vec2 q = uv * 30.0; q.x += 0.5 * mod(floor(q.y), 2.0); v = edge(0.2 - length(fract(q) - 0.5)); mean = 0.13; }
  else if (kind < 4.5) { vec2 q = uv * 17.0; q.x += 0.5 * mod(floor(q.y), 2.0); q = fract(q) - 0.5; float a = atan(q.y, q.x), r = length(q); v = max(edge(0.2 + 0.11 * cos(a * 6.0) - r) - edge(0.075 - r), edge(0.045 - abs(length(abs(q) - 0.5)))); mean = 0.24; }
  else { v = edge(abs(fract(uv.y * 24.0 + 0.32 * sin(uv.x * 95.0)) - 0.5) - 0.3); mean = 0.4; }
  return mix(v, mean, far);
}`;
const FACE = /* glsl */ `
uniform sampler2D uPaint; uniform vec4 uLips, uLids; uniform vec4 uMake; uniform float uGloss, uHairLight; uniform vec4 uCheeks;
float cheek(vec2 uv, vec2 at) { vec2 q = (uv - at) / vec2(0.05, 0.034); q = mat2(0.93, -0.36, 0.36, 0.93) * q; return exp(-dot(q, q) * 1.6); }
float speck(vec2 uv) { vec2 q = floor(uv * 900.0); return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }`;

const at = 'vMapUv';
const PATCH: Record<'body' | 'head' | 'hair', { common: string; map: string; rough: string }> = {
  body: {
    common: CLOTHES,
    map: `vec3 zone = texture2D(uZones, ${at}).rgb; vec3 was = diffuseColor.rgb;
      for (int i = 0; i < 3; i++) if (uBase[i].a > 0.5) {
        vec3 to = mix(uBase[i].rgb, uSecond[i], pattern(uPattern[i], ${at}));
        diffuseColor.rgb = mix(diffuseColor.rgb, dye(to, was, uLight[i]), zone[i]);
      }`,
    rough: '',
  },
  head: {
    common: FACE,
    map: `vec3 zone = texture2D(uZones, ${at}).rgb, ink = texture2D(uPaint, ${at}).rgb; vec3 was = diffuseColor.rgb;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.13, 0.11), 0.42 * uMake.y * (cheek(${at}, uCheeks.xy) + cheek(vec2(1.0 - ${at}.x, ${at}.y), vec2(1.0 - uCheeks.z, uCheeks.w))));
      diffuseColor.rgb = mix(diffuseColor.rgb, uLids.rgb * (0.6 + lumaOf(was)), 0.72 * uLids.a * zone.b);
      diffuseColor.rgb = mix(diffuseColor.rgb, dye(uLips.rgb, was, 0.52), 0.85 * uLips.a * zone.g);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.01, 0.012), 0.95 * uMake.x * smoothstep(0.1, 0.75, ink.r));
      vec3 own = (uHair.a > 0.5 ? uHair.rgb : vec3(0.05, 0.032, 0.022)) * 0.45;
      diffuseColor.rgb = mix(diffuseColor.rgb, own, 0.75 * uMake.z * ink.g);
      diffuseColor.rgb = mix(diffuseColor.rgb, own, uMake.w * ink.b * (0.4 + 0.5 * speck(${at})) * 0.95);
      diffuseColor.rgb = mix(diffuseColor.rgb, dyeHair(was, ${at}, uHairLight), zone.r);`,
    rough: `roughnessFactor = mix(roughnessFactor, 0.3, zone.r * uGloss * 0.85); roughnessFactor = mix(roughnessFactor, 0.34, zone.g * uLips.a);`,
  },
  hair: {
    common: 'uniform float uGloss, uHairLight; varying float vStrand;',
    map: `if (vStrand > 0.5) diffuseColor.rgb = dyeHair(diffuseColor.rgb, ${at}, uHairLight);`,
    rough: 'roughnessFactor = mix(roughnessFactor, 0.3, vStrand * uGloss * 0.85);',
  },
};

type Uniforms = Record<string, THREE.IUniform>;
const ORDER: RegionId[] = ['top', 'bottom', 'shoes'], KINDS = Object.keys(PATTERNS);

/** Clothes, hair and make-up of one body: colours laid over its own textures by the masks. Every body is patched from the start, so changing a look never builds a shader. */
export class Wardrobe {
  private u: Uniforms;
  private constructor(info: Info, zones: { body: THREE.Texture; face: THREE.Texture; paint: THREE.Texture }, meshes: readonly THREE.SkinnedMesh[]) {
    const v4 = () => ({ value: new THREE.Vector4() });
    this.u = {
      uHair: v4(), uStreak: v4(), uGloss: { value: 0 }, uLips: v4(), uLids: v4(), uMake: v4(), uPaint: { value: zones.paint }, uCheeks: { value: new THREE.Vector4(...info.cheeks[0], ...info.cheeks[1]) },
      uBase: { value: ORDER.map(() => new THREE.Vector4()) }, uSecond: { value: ORDER.map(() => new THREE.Color()) }, uPattern: { value: [0, 0, 0] }, uLight: { value: new THREE.Vector3(...info.light) },
    };
    for (const m of meshes) {
      const mat = m.material as THREE.MeshStandardMaterial, part = /_body/i.test(mat.name) ? 'body' : /_head/i.test(mat.name) ? 'head' : /_opacity/i.test(mat.name) ? 'hair' : null;
      if (!part || !mat.map) continue;
      if (part === 'hair') strands(m);
      const own: Uniforms = { ...this.u, uZones: { value: part === 'body' ? zones.body : zones.face }, uHairLight: { value: part === 'hair' ? info.strands : info.hair } }, p = PATCH[part];
      mat.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, own);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}\n${p.common}`)
          .replace('#include <map_fragment>', `#include <map_fragment>\n${p.map}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${p.rough}`);
        if (part === 'hair') s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float strand; varying float vStrand;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvStrand = strand;');
      };
      mat.customProgramCacheKey = () => `wardrobe ${part}`;
      mat.needsUpdate = true;
    }
    this.wear(LOOK_START);
  }
  static async load(id: string, meshes: readonly THREE.SkinnedMesh[]): Promise<Wardrobe> {
    infos ??= fetch(`${DIR}/masks.json`).then((r) => r.json() as Promise<Record<string, Info>>);
    const [all, body, face, paint] = await Promise.all([infos, mask(`${id}.body`), mask(`${id}.face`), mask(`${id}.paint`)]);
    return new Wardrobe(all[id]!, { body, face, paint }, meshes);
  }
  wear(look: Look): void {
    const u = this.u, f = look.face, c = new THREE.Color(), put = (to: THREE.IUniform, hex: string, on: boolean) => { c.set(hex); (to.value as THREE.Vector4).set(c.r, c.g, c.b, on ? 1 : 0); };
    put(u.uHair!, HAIR[f.hair][1], f.hair !== 'own'); put(u.uStreak!, HAIR[f.streaks][1], f.streaks !== 'own');
    put(u.uLips!, LIPS[f.lips][1], f.lips !== 'none'); put(u.uLids!, LIDS[f.lids][1], f.lids !== 'none');
    u.uGloss!.value = f.gloss; (u.uMake!.value as THREE.Vector4).set(f.liner, f.blush, f.brows, f.beard);
    ORDER.forEach((r, i) => {
      const l: Layer | undefined = look[r];
      c.set(l ? CLOTH[l.base][1] : '#000'); (u.uBase!.value as THREE.Vector4[])[i]!.set(c.r, c.g, c.b, l ? 1 : 0);
      if (l) (u.uSecond!.value as THREE.Color[])[i]!.set(CLOTH[l.second][1]);
      (u.uPattern!.value as number[])[i] = l ? KINDS.indexOf(l.pattern) : 0;
    });
  }
}

/** Marks which see-through cards are hair and which are lashes: lashes move with the eyelids. */
function strands(m: THREE.SkinnedMesh) {
  const g = m.geometry, j = g.attributes.skinIndex!, w = g.attributes.skinWeight!, out = new Float32Array(j.count), names = m.skeleton.bones.map((b) => b.name);
  for (let i = 0; i < out.length; i++) { let k = 0; for (let q = 1; q < 4; q++) if (w.getComponent(i, q) > w.getComponent(i, k)) k = q; out[i] = /Blink|Eye/i.test(names[j.getComponent(i, k)]!) ? 0 : 1; }
  g.setAttribute('strand', new THREE.BufferAttribute(out, 1));
}
