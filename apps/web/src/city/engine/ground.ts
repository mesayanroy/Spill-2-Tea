import * as THREE from 'three';
import { handheld } from '../../quality';
import type { Ground } from './pack';
import { cityMaterial } from './shade';

const small = handheld() ? 512 : 0;
function picture(id: string, map: 'color' | 'normal'): THREE.Texture {
  const t = new THREE.Texture(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.flipY = false; if (map === 'color') t.colorSpace = THREE.SRGBColorSpace;
  new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', ...(small ? { resizeWidth: small, resizeHeight: small } : {}) }).load(`/textures/${id}/${map}.webp`, (i) => { t.image = i; t.needsUpdate = true; });
  return t;
}
const HEAD = `attribute vec4 run, kind; varying vec4 vRun; flat varying vec4 vGround;`;
const FRAG = `
varying vec4 vRun; flat varying vec4 vGround;
uniform sampler2D asphalt, paver, turf, earth, paverN, asphaltN;
/** Light that the lamps along a kerb throw on the ground. They stand at every 26th metre. */
float pool(float across, float along, float a0, float a1) { float k = floor(along / 26.0 + 0.5) * 26.0; if (k < a0 || k > a1) return 0.0; vec2 d = vec2(across, along - k); return exp(-dot(d, d) * 0.019) + 0.7 * exp(-dot(d, d) * 0.11); }
vec3 wide(sampler2D t, vec2 p, float s) { return texture2D(t, p / s).rgb; }
float wave(vec2 p, float t) { return texture2D(grain, p * 0.021 + t * vec2(0.006, 0.004)).r + 0.6 * texture2D(grain, p * 0.063 + t * vec2(-0.011, 0.008)).r + 0.35 * texture2D(grain, p * 0.21 + t * vec2(0.02, -0.024)).g; }
vec3 gBump = vec3(0.0);
`;
const PAINT = `
{
  int k = int(vGround.x + 0.5); vec2 p = vCity.xz; float dist = length(vCity - cameraPosition), px = max(length(fwidth(p)), 1e-3), fine = 1.0 - smoothstep(25.0, 90.0, dist), half0 = vGround.y / 8.0; vec4 big = texture2D(grain, p * 0.0053), mid0 = texture2D(grain, p * 0.031);
  vec3 c = vec3(0.3); float rough = 0.95; float line = 0.0;
  if (k == 0 || k == 7) {
    vec3 a = wide(asphalt, p, 5.2); c = mix(vec3(0.115, 0.112, 0.108), a * 0.62, 0.45 + 0.55 * fine) * (0.74 + 0.5 * mid0.r) * (0.85 + 0.3 * big.a); rough = 0.88; gBump = fine > 0.0 ? (texture2D(asphaltN, p / 5.2).xyz * 2.0 - 1.0) * vec3(0.8, 0.8, 0.0) * fine : vec3(0.0);
    c = mix(c, c * 0.66, smoothstep(0.62, 0.75, mid0.a) * 0.8); // old patches
    if (k == 0) {
      float x = vRun.x, z = vRun.y, w = max(fwidth(x), fwidth(z)), toEnd = min(z - vRun.z, vRun.w - z), body = step(8.6, toEnd); bool avenue = half0 > 6.0; float mark = 0.0;
      if (avenue) { mark = max(span(0.1, 0.24, abs(x), w), span(4.2, 4.36, abs(x), w) * span(0.0, 0.42, fract(z / 7.0), w / 7.0)) * body; mark = max(mark, span(half0 - 0.55, half0 - 0.43, abs(x), w)); }
      else mark = span(-0.06, 0.06, x, w) * span(0.0, 0.4, fract(z / 6.0), w / 6.0) * body;
      mark = max(mark, span(1.4, 4.4, toEnd, w) * span(0.0, 0.5, fract((x + half0) / 1.05), w / 1.05) * step(abs(x), half0 - 0.35)); // where people cross
      float mine = (z - vRun.z < vRun.w - z) ? 1.0 : -1.0; mark = max(mark, span(5.2, 5.55, toEnd, w) * step(0.0, abs(x)) * span(0.12, half0 - 0.3, abs(x), w));
      c = mix(c, vec3(0.62, 0.6, 0.55), mark * (0.5 + 0.6 * mid0.g) * smoothstep(0.24, 0.5, mid0.r + 0.16)); c *= 1.0 - 0.2 * smoothstep(half0 - 0.9, half0, abs(x));
      float tyre = avenue ? 0.0 : exp(-pow((abs(abs(x) - 1.9) - 0.75) * 3.0, 2.0)); c *= 1.0 - 0.1 * tyre;
      if (night > 0.0) { float s = pool(half0 + 0.75 - x, z, vRun.z + 5.0, vRun.w - 5.0) + pool(half0 + 0.75 + x, z, vRun.z + 5.0, vRun.w - 5.0); gLight += c * vec3(1.0, 0.6, 0.27) * 2.6 * s * night * lampsOn; }
#ifdef DRAWN
      line = max(1.0 - smoothstep(0.0, 1.5, (half0 - abs(x)) / w), 0.5 * (1.0 - smoothstep(0.0, 1.2, abs(x) / w)) * step(0.5, fract(z / 8.0)));
#endif
    } else if (night > 0.0) gLight += c * vec3(1.0, 0.6, 0.27) * 0.55 * night * lampsOn;
    rough = mix(rough, 0.16 + 0.5 * smoothstep(0.35, 0.65, mid0.r), wetness * 0.9); c *= 1.0 - 0.45 * wetness;
  } else if (k == 1) {
    vec3 a = wide(paver, p, 2.4); c = mix(vec3(0.3, 0.27, 0.235), dot(a, vec3(0.333)) * vec3(1.5, 1.38, 1.22), 0.35 + 0.65 * fine) * (0.72 + 0.5 * mid0.r); gBump = (texture2D(paverN, p / 2.4).xyz * 2.0 - 1.0) * vec3(0.9, 0.9, 0.0) * fine;
    float d = vRun.x; if (half0 > 0.1) { c = mix(c, vec3(0.36, 0.35, 0.33) * (0.8 + 0.4 * mid0.g), 1.0 - smoothstep(0.17 - px, 0.17 + px, d)); float strip = span(half0 * 0.5 + 0.3, half0 * 0.5 + 0.62, d, px); vec2 dots = fract(p / 0.1) - 0.5; c = mix(c, vec3(0.52, 0.36, 0.09) * (0.75 + 0.4 * mid0.g) * mix(1.0, 0.75 + 0.5 * step(length(dots), 0.28), fine), strip * 0.8 * step(3.0, half0)); }
    if (night > 0.0 && vGround.z > 0.5) gLight += c * vec3(1.0, 0.6, 0.27) * 2.6 * pool(d - 0.75, vRun.y, vRun.z, vRun.w) * night * lampsOn;
    gSky *= 0.72 + 0.28 * smoothstep(half0 + 0.1, half0 - 2.2, d); rough = mix(0.85, 0.4, wetness); c *= 1.0 - 0.3 * wetness;
#ifdef DRAWN
    line = 1.0 - smoothstep(0.0, 1.4, min(d, half0 - d) / px);
#endif
  } else if (k == 2 || k == 9) {
    vec3 a = wide(turf, p, 2.6), b = wide(turf, p.yx, 11.0); c = mix(b, a, fine) * vec3(0.78, 0.92, 0.52); c = mix(c, vec3(0.11, 0.145, 0.045), 0.35 + 0.35 * (1.0 - fine)) * (0.62 + 0.75 * mid0.r) * (0.8 + 0.4 * big.r); c = mix(c, wide(earth, p, 3.5) * vec3(0.8, 0.7, 0.55), smoothstep(0.62, 0.8, mid0.a) * 0.65);
    if (k == 9) { vec2 f = floor(p / vec2(170.0, 120.0) + 0.35 * big.r); float h = hash2(f + 3.0); vec2 e = abs(fract(p / vec2(170.0, 120.0) + 0.35 * big.r) - 0.5); vec3 crop = h < 0.3 ? vec3(0.2, 0.2, 0.06) : h < 0.55 ? vec3(0.09, 0.15, 0.04) : h < 0.8 ? vec3(0.24, 0.17, 0.08) : vec3(0.13, 0.17, 0.05); c = mix(c, crop * (0.7 + 0.6 * mid0.r) * (0.9 + 0.1 * sin(p.x * 1.2) * fine), 0.75); c = mix(c, vec3(0.05, 0.08, 0.025), smoothstep(0.475, 0.49, max(e.x, e.y))); }
    rough = 1.0;
#ifdef DRAWN
    line = 0.16 * step(0.86, texture2D(grain, p * 0.12).g);
#endif
  } else if (k == 3) { c = mix(vec3(0.27, 0.25, 0.225), wide(earth, p, 3.8), 0.3) * (0.66 + 0.6 * mid0.r); vec2 s = abs(fract(p / 3.0) - 0.5); c *= 1.0 - 0.25 * smoothstep(0.492, 0.497, max(s.x, s.y)) * fine; rough = mix(0.9, 0.35, wetness); if (night > 0.0) gLight += c * vec3(1.0, 0.6, 0.3) * 0.12 * night * lampsOn; }
  else if (k == 4) { c = wide(earth, p, 3.0) * vec3(1.0, 0.88, 0.7) * (0.8 + 0.4 * mid0.r); }
  else if (k == 5) {
    c = mix(vec3(0.2, 0.2, 0.2), wide(asphalt, p, 7.0) * 0.8, 0.4) * (0.78 + 0.4 * mid0.r); vec2 s = abs(fract(p / 7.5) - 0.5); c *= 1.0 - 0.2 * smoothstep(0.495, 0.499, max(s.x, s.y)) * fine; rough = mix(0.9, 0.25, wetness);
    if (half0 > 1.0) { float x = vRun.x, z = vRun.y, w = max(fwidth(x), fwidth(z)), e = min(z - vRun.z, vRun.w - z); c *= vec3(0.5); float m = span(-0.45, 0.45, x, w) * span(0.0, 0.6, fract(z / 50.0), w / 50.0) * step(90.0, e); m = max(m, span(12.0, 42.0, e, w) * span(3.0, 20.0, abs(x), w) * span(0.0, 0.5, fract(abs(x) / 3.6), w / 3.6)); m = max(m, span(20.6, 21.5, abs(x), w)); m = max(m, span(300.0, 345.0, e, w) * span(5.0, 11.0, abs(x), w)); c = mix(c, vec3(0.7), m * (0.7 + 0.3 * mid0.g)); vec2 q = vec2(abs(abs(x) - 22.5), abs(fract(z / 60.0) - 0.5) * 60.0); gLight += vec3(1.0, 0.85, 0.55) * 6.0 * night * exp(-dot(q, q) * 2.0); }
    else { vec2 q = fract(p / 30.0) - 0.5; gLight += c * vec3(1.0, 0.9, 0.75) * 0.35 * night * exp(-dot(q, q) * 9.0); }
#ifdef DRAWN
    line = half0 > 1.0 ? 1.0 - smoothstep(0.0, 1.5, (22.0 - abs(vRun.x)) / px) : 0.0;
#endif
  } else if (k == 6) { vec2 t = fract(p / 1.2); float j = span(0.012, 0.988, t.x, px) * span(0.012, 0.988, t.y, px); c = mix(vec3(0.36, 0.25, 0.19), vec3(0.46, 0.4, 0.32), hash2(floor(p / 1.2))) * (0.7 + 0.5 * mid0.r) * mix(1.0, 0.6 + 0.4 * j, fine); rough = 0.75; }
  else if (k == 8) { float b = mod(floor(vRun.x / 1.1), 2.0); c = mix(vec3(0.3, 0.29, 0.27), b > 0.5 ? vec3(0.5, 0.48, 0.42) : vec3(0.035), 0.55 * smoothstep(120.0, 40.0, dist)) * (0.7 + 0.5 * mid0.r); }
  else if (k == 10) {
    float e = 0.35, t = cityTime, h0 = wave(p, t), hx = wave(p + vec2(e, 0.0), t), hz = wave(p + vec2(0.0, e), t); float calm = 1.0 / (1.0 + dist * 0.012); gBump = vec3((h0 - hx), (h0 - hz), 0.0) * (0.5 + 2.6 * calm); c = mix(vec3(0.045, 0.06, 0.045), vec3(0.09, 0.085, 0.055), big.r); rough = 0.07 + 0.12 * (1.0 - calm);
#ifdef DRAWN
    line = 0.3 * step(0.9, sin(p.x * 0.35 + 2.0 * sin(p.y * 0.05)));
#endif
  } else if (k == 11) { vec2 b = vec2(vRun.x, vRun.y) / vec2(1.1, 0.42); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 f = fract(b); c = mix(vec3(0.27, 0.22, 0.17), vec3(0.36, 0.29, 0.22), hash2(floor(b))) * (0.7 + 0.5 * mid0.r) * (0.7 + 0.3 * span(0.03, 0.97, f.x, px) * span(0.06, 0.94, f.y, px)); c = mix(c * vec3(0.5, 0.6, 0.45), c, smoothstep(-1.5, -0.7, vCity.y)); }
  else if (k == 12) { vec3 n = normalize(cross(dFdx(vCity), dFdy(vCity))); float steep = 1.0 - abs(n.y), high = vCity.y; vec4 t = texture2D(grain, p * 0.0021), u = texture2D(grain, p * 0.017 + high * 0.004); c = mix(vec3(0.04, 0.075, 0.028), vec3(0.085, 0.12, 0.04), t.r) * (0.55 + 0.85 * u.a); c = mix(c, vec3(0.2, 0.17, 0.13) * (0.7 + 0.6 * u.r), smoothstep(0.42, 0.66, steep + 0.25 * t.a)); c = mix(c, vec3(0.16, 0.17, 0.07), smoothstep(0.58, 0.75, t.a) * 0.6); rough = 1.0;
#ifdef DRAWN
    line = 1.0 - smoothstep(0.0, 1.6, abs(fract(high / 60.0) - 0.5) * 60.0 / max(fwidth(high), 1e-3));
#endif
  }
  diffuseColor.rgb = c; roughnessFactor = rough; metalnessFactor = 0.0;
#ifdef DRAWN
  gLine = line;
#endif
}
`;
export class GroundPainter {
  readonly material: THREE.MeshStandardMaterial;
  constructor(drawn: boolean) {
    const t = (v: THREE.Texture) => ({ value: v });
    this.material = cityMaterial(new THREE.MeshStandardMaterial({ roughness: 1 }), { key: 'ground', drawn, head: HEAD, place: 'vRun = run; vGround = kind;', fragHead: FRAG, paint: PAINT,
      // Level ground only, so the bumps lean to the east and the south as they are.
      bump: 'if (dot(gBump, gBump) > 0.0) normal = normalize((viewMatrix * vec4(gBump.x, 1.0, gBump.y, 0.0)).xyz);',
      uniforms: { asphalt: t(picture('asphalt_02', 'color')), asphaltN: t(picture('asphalt_02', 'normal')), paver: t(picture('concrete_pavers_02', 'color')), paverN: t(picture('concrete_pavers_02', 'normal')), turf: t(picture('leafy_grass', 'color')), earth: t(picture('grass_path_2', 'color')) } });
  }
  mesh(g: Ground): THREE.Mesh {
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(g.position, 3)); b.setAttribute('normal', new THREE.BufferAttribute(g.normal, 4, true)); b.setAttribute('run', new THREE.BufferAttribute(g.run, 4)); b.setAttribute('kind', new THREE.BufferAttribute(g.kind, 4)); b.setIndex(new THREE.BufferAttribute(g.index, 1)); b.boundingSphere = new THREE.Sphere(new THREE.Vector3(...g.sphere.slice(0, 3)), g.sphere[3]);
    const m = new THREE.Mesh(b, this.material); m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = 3; m.name = 'ground'; return m;
  }
  dispose(): void { this.material.dispose(); }
}
