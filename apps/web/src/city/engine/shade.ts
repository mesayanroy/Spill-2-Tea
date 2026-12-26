import * as THREE from 'three';

/** What every shader of the city shares: the haze, the time of day, the shadows of the whole city, and, on the landing page, how much of the drawing has come to life. */
export const U = {
  time: { value: 0 }, night: { value: 0 }, lamps: { value: 0 }, wet: { value: 0 }, sun: { value: new THREE.Vector3(0.4, 0.8, 0.4) },
  /** The colours along the horizon, all the way round, and how thick the air is. */
  horizon: { value: null as THREE.Texture | null }, haze: { value: 1 / 4200 },
  farMap: { value: null as THREE.Texture | null }, farFrom: { value: new THREE.Matrix4() }, farOn: { value: 0 }, /** Middle and reach of the sharp shadows near by. */ near: { value: new THREE.Vector4(0, 0, 0, 1) },
  grain: { value: null as THREE.Texture | null }, /** The room one is in: x and z of its corners. The branches of street trees end at its walls. */ indoors: { value: new THREE.Vector4(1, 1, 0, 0) },
  /** Landing page: metres around the middle that stand upright, and that have their colours. */ grown: { value: 1e6 }, coloured: { value: 1e6 }, paper: { value: new THREE.Color('#f4ecdd') }, line: { value: new THREE.Color('#3b4a5c') },
};

/** Four tiling noises in one picture: soft clouds, fine grain, long streaks and coarse blotches. */
export function grain(): THREE.DataTexture {
  const S = 256, data = new Uint8Array(S * S * 4); let seed = 91;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, ease = (t: number) => t * t * (3 - 2 * t);
  const layer = (nx: number, ny: number) => { const v = Float32Array.from({ length: nx * ny }, rnd); return (x: number, y: number) => { const fx = (x / S) * nx, fy = (y / S) * ny, i = Math.floor(fx), j = Math.floor(fy), kx = ease(fx - i), ky = ease(fy - j), at = (a: number, b: number) => v[(b % ny) * nx + (a % nx)]!; return (at(i, j) * (1 - kx) + at(i + 1, j) * kx) * (1 - ky) + (at(i, j + 1) * (1 - kx) + at(i + 1, j + 1) * kx) * ky; }; };
  const a = [layer(4, 4), layer(9, 9), layer(21, 21), layer(50, 50)], b = [layer(128, 128), layer(64, 64)], c = [layer(64, 2), layer(128, 5)], d = [layer(7, 7), layer(30, 30)];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = (y * S + x) * 4; data[k] = 255 * (0.45 * a[0]!(x, y) + 0.28 * a[1]!(x, y) + 0.17 * a[2]!(x, y) + 0.1 * a[3]!(x, y)); data[k + 1] = 255 * (0.6 * b[0]!(x, y) + 0.4 * b[1]!(x, y)); data[k + 2] = 255 * (0.6 * c[0]!(x, y) + 0.4 * c[1]!(x, y)); data[k + 3] = 255 * (0.7 * d[0]!(x, y) + 0.3 * d[1]!(x, y)); }
  const t = new THREE.DataTexture(data, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

const VERTEX = `
varying vec3 vCity;
#ifdef DRAWN
uniform float grown;
float grow(vec2 p, float salt) { float k = clamp((grown - length(p - vec2(20.0, 10.0))) / 340.0 - salt * 0.5, 0.0, 1.0); return k * k * (3.0 - 2.0 * k) * (1.0 + 0.18 * sin(k * 3.14159) * (1.0 - k)); }
#else
#define grow(p, salt) 1.0
#endif
`;
export const FRAGMENT = `
varying vec3 vCity;
uniform float cityTime, night, lampsOn, wetness, haze, farOn; uniform vec3 citySun; uniform sampler2D horizon, farMap, grain; uniform mat4 farFrom; uniform vec4 nearShadow;
/** How much of the sun and of the sky reaches this spot. Set before the lights are added up. */
float gSun = 1.0, gSky = 1.0; vec3 gLight = vec3(0.0);
#ifdef DRAWN
uniform float coloured; uniform vec3 paper, inkLine; float gLine = 0.0;
#endif
float hash1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
/** 1 between a and b, with edges as soft as a pixel is wide. */
float span(float a, float b, float x, float w) { return clamp((x - a) / w + 0.5, 0.0, 1.0) * clamp((b - x) / w + 0.5, 0.0, 1.0); }
vec3 horizonAt(vec3 d) { return texture2D(horizon, vec2(atan(d.z, d.x) * 0.15915494 + 0.5, 0.5)).rgb; }
float farShadow() {
  if (farOn < 0.5) return 1.0;
  vec4 q = farFrom * vec4(vCity, 1.0); vec3 p = q.xyz * 0.5 + 0.5;
  if (p.x < 0.002 || p.y < 0.002 || p.x > 0.998 || p.y > 0.998 || p.z > 1.0) return 1.0;
  vec2 s = 1.0 / vec2(textureSize(farMap, 0)), f = fract(p.xy / s - 0.5), o = (floor(p.xy / s - 0.5) + 0.5) * s;
  vec4 v = vec4(texture2D(farMap, o).r, texture2D(farMap, o + vec2(s.x, 0.0)).r, texture2D(farMap, o + vec2(0.0, s.y)).r, texture2D(farMap, o + s).r);
  vec4 l = step(vec4(p.z), v);
  float lit = mix(mix(l.x, l.y, f.x), mix(l.z, l.w, f.x), f.y);
  vec2 e = abs(p.xy - 0.5) * 2.0; lit = mix(lit, 1.0, smoothstep(0.86, 0.99, max(e.x, e.y)));
  float close = max(abs(vCity.x - nearShadow.x), abs(vCity.z - nearShadow.z)) / nearShadow.w;
  return mix(1.0, lit, smoothstep(0.8, 0.95, close));
}
`;
const OUT = `
#ifdef DRAWN
{ float r = length(vCity.xz - vec2(20.0, 10.0)), done = smoothstep(r - 60.0, r + 60.0, coloured);
  float rim = exp(-pow((coloured - r) / 26.0, 2.0)) * step(coloured, 9e5);
  outgoingLight = mix(mix(paper, inkLine, clamp(gLine, 0.0, 1.0)), outgoingLight, done) + vec3(1.0, 0.72, 0.42) * rim * 0.35; }
#endif
#include <opaque_fragment>
{ vec3 to = vCity - cameraPosition; float far = length(to), thick = 1.0 - exp(-pow(far * haze, 1.5)); gl_FragColor.rgb = mix(gl_FragColor.rgb, horizonAt(to / max(far, 1e-3)), thick * smoothstep(0.0, 1.0, 1.35 - max(0.0, vCity.y) * 0.0012)); }
`;
export type Patch = { /** GLSL before main and instead of the first lines of it. `transformed` and `objectNormal` are the place and the way it looks, in the world. */ head?: string; normal?: string; place?: string; fragHead?: string; /** After the colour is known: change `diffuseColor`, `roughnessFactor`, `metalnessFactor`, and the three globals above. */ paint?: string; /** Once `normal` is known, in the eye's frame. */ bump?: string; late?: string; /** Tells kinds apart. */ key: string; uniforms?: Record<string, THREE.IUniform>; drawn?: boolean };
/** Gives a standard material the city's haze, shadows and drawing, and its own few lines. Everything is built in world metres. */
export function cityMaterial<T extends THREE.MeshStandardMaterial>(m: T, o: Patch): T {
  if (o.drawn) m.defines = { ...m.defines, DRAWN: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { cityTime: U.time, night: U.night, lampsOn: U.lamps, wetness: U.wet, citySun: U.sun, horizon: U.horizon, haze: U.haze, farMap: U.farMap, farFrom: U.farFrom, farOn: U.farOn, nearShadow: U.near, grain: U.grain, grown: U.grown, coloured: U.coloured, paper: U.paper, inkLine: U.line, ...o.uniforms });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERTEX}\n${o.head ?? ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.normal ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.place ?? ''}\nvCity = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAGMENT}\n${o.fragHead ?? ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${o.paint ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.bump ?? ''}`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= farShadow() * gSun;'))
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= gSky; reflectedLight.indirectSpecular *= gSky; totalEmissiveRadiance += gLight;\n${o.late ?? ''}`)
      .replace('#include <opaque_fragment>', OUT).replace('#include <fog_fragment>', '');
  };
  m.customProgramCacheKey = () => `city ${o.key}${o.drawn ? ' drawn' : ''}`;
  return m;
}
/** What draws the same shape into the shadow maps. */
export function shadowMaterial(o: Pick<Patch, 'head' | 'place' | 'key' | 'uniforms' | 'drawn'>, more: { frag?: string; fragHead?: string; side?: THREE.Side } = {}): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: more.side ?? THREE.FrontSide });
  if (o.drawn) m.defines = { ...m.defines, DRAWN: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { cityTime: U.time, grown: U.grown, ...o.uniforms });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERTEX}\n${o.head ?? ''}`).replace('#include <begin_vertex>', `#include <beginnormal_vertex>\n#include <begin_vertex>\n${o.place ?? ''}\nvCity = transformed;`);
    if (more.frag) s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${more.fragHead ?? ''}`).replace('#include <map_fragment>', more.frag);
  };
  m.customProgramCacheKey = () => `city shadow ${o.key}${o.drawn ? ' drawn' : ''}`;
  return m;
}
