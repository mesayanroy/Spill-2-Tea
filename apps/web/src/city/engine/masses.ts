import * as THREE from 'three';
import { cityMaterial, shadowMaterial, type Patch } from './shade';
import { TABLE } from './windows';

/** One stretch of the city as it comes from the worker: eight numbers and eight small ones to a box. */
export type Mass = { a: Float32Array; b: Float32Array; paint: Uint8Array; trim: Uint8Array; /** How many of them are seen from anywhere; the rest only from near by. */ main: number; count: number; sphere: [number, number, number, number]; /** The boxes of each building. */ of: Record<string, number[]> };
export type Masses = Mass & { shape: 'box' | 'hip' | 'dome' | 'drum' };

const HEAD = `
attribute vec4 boxA, boxB, boxP, boxT;
flat varying vec4 vKind; flat varying vec3 vPaint, vTrim, vSide; flat varying vec2 vSize; varying vec2 vWall; varying float vFade;
vec3 massAt(vec3 p) { float g = grow(boxA.xz + boxB.xz * 0.5, fract(boxB.w * 0.37)); return (boxT.a > 0.9 ? vec3(0.0, -90.0, 0.0) : vec3(boxA.x + p.x * boxB.x, (boxA.y + p.y * boxB.y) * g, boxA.z + p.z * boxB.z)); }
`;
const NORMAL = `
{ float w = boxA.w, front = mod(floor(w / 16.0), 4.0), dir = abs(normal.x) > 0.5 ? (normal.x > 0.0 ? 1.0 : 3.0) : (normal.z > 0.5 ? 0.0 : 2.0), turn = mod(dir - front + 4.0, 4.0);
  vec2 along = abs(normal.x) > 0.5 ? vec2(normal.x > 0.0 ? 1.0 - position.z : position.z, boxB.z) : vec2(normal.z > 0.0 ? position.x : 1.0 - position.x, boxB.x);
  bool top = normal.y > 0.5;
  vWall = top ? position.xz * boxB.xz : vec2(along.x * along.y, position.y * boxB.y); vSize = top ? boxB.xz : vec2(along.y, boxB.y);
  vKind = vec4(mod(w, 16.0), boxP.a * 8.0, boxB.w, top ? 3.0 : (turn == 0.0 ? 0.0 : turn == 2.0 ? 2.0 : 1.0)); vPaint = boxP.rgb * boxP.rgb; vTrim = boxT.rgb * boxT.rgb; vFade = boxT.a;
  vSide = abs(normal.x) > 0.5 ? vec3(0.0, 0.0, -normal.x) : vec3(normal.z, 0.0, 0.0); }
`;
const FRAG = `
flat varying vec4 vKind; flat varying vec3 vPaint, vTrim, vSide; flat varying vec2 vSize; varying vec2 vWall; varying float vFade;
${TABLE}
vec3 roomColour(float id, vec2 p, float wide, float high, vec3 d, float lit) {
  // The room behind the glass, found by following the eye's ray to its walls, floor and ceiling.
  float tx = ((d.x > 0.0 ? wide * 0.5 : -wide * 0.5) - p.x) / (abs(d.x) < 1e-3 ? 1e-3 * sign(d.x + 1e-5) : d.x), ty = ((d.y > 0.0 ? high - 0.25 : 0.0) - p.y) / (abs(d.y) < 1e-3 ? 1e-3 * sign(d.y + 1e-5) : d.y), tz = (3.2 + 2.0 * hash1(id * 3.1)) / max(d.z, 0.05), t = min(min(tx, ty), tz);
  vec3 wall = mix(vec3(0.62, 0.5, 0.36), vec3(0.4, 0.5, 0.5), hash1(id * 7.7)), c = t == ty ? (d.y > 0.0 ? vec3(0.75, 0.72, 0.66) : vec3(0.26, 0.16, 0.1)) : wall; vec3 q = vec3(p, 0.0) + d * t;
  if (t == tz) { float s = step(q.y, 0.5 + 1.4 * hash1(id * 1.3)) * step(abs(q.x - (hash1(id) - 0.5) * wide * 0.6), 0.55); c = mix(c, vec3(0.16, 0.1, 0.07), s); }
  float fall = 1.0 / (1.0 + 0.12 * t * t);
  return c * mix(0.10 * fall, (0.5 + 0.9 * fall), lit);
}
`;
/** Everything a wall shows. Metres: `u` from its left edge, `v` up. */
const PAINT = `
{
  int style = int(vKind.x + 0.5); float seed = vKind.z, W = vSize.x, H = vSize.y, u = vWall.x, v = vWall.y, face = vKind.w; vec4 K = WINDOWS[style];
  float floors = max(1.0, floor(H / max(vKind.y, 1.0) + 0.5)), fl = H / floors, n = max(1.0, floor(W / K.x + 0.5)), cw = W / n, dist = length(vCity - cameraPosition); bool top = face > 2.5; float ground = vCity.y;
  vec2 px = max(vec2(fwidth(u), fwidth(v)), vec2(1e-3)); vec4 g1 = texture2D(grain, vec2(u, v) * 0.043 + seed * 0.13), g2 = texture2D(grain, vec2(u, v) * 0.31 + seed * 0.7);
  vec3 wall = vPaint; float rough = 0.92, metal = 0.0;
  if (top) {
    float edge = min(min(u, W - u), min(v, H - v)), rim = 1.0 - smoothstep(0.24 - px.x, 0.24 + px.x, edge);
    vec3 deck = style == 9 ? mix(vec3(0.33, 0.36, 0.38), vPaint, 0.35) : mix(vec3(0.34, 0.31, 0.28), mix(vPaint, vec3(0.42, 0.2, 0.13), step(0.62, hash1(seed * 1.7))), 0.45);
    wall = mix(deck * (0.55 + 0.75 * g1.r) * (0.86 + 0.28 * g2.g), wall * 0.95, rim);
    if (style != 9 && style != 11 && W > 7.0 && H > 7.0) {
      gSky *= 0.72 + 0.28 * smoothstep(0.0, 1.6, edge); // the parapet keeps some of the sky away
      vec2 tank = vec2(1.9 + hash1(seed) * (W - 3.8), 1.9 + hash1(seed + 3.0) * (H - 3.8)); float d = length(vec2(u, v) - tank); if (dist > 150.0) wall = mix(wall, vec3(0.02, 0.021, 0.024), 1.0 - smoothstep(0.75, 0.85 + px.x, d));
      if (hash1(seed + 9.0) > 0.72 && dist > 150.0) { vec2 s = vec2(u, v) - vec2(W * 0.55, H * 0.35); float on = span(0.0, min(5.0, W * 0.35), s.x, px.x) * span(0.0, 3.2, s.y, px.y); vec2 c = fract(s / vec2(1.0, 1.6)); wall = mix(wall, mix(vec3(0.012, 0.02, 0.05), vec3(0.4), step(0.95, max(c.x, c.y))), on); rough = mix(rough, 0.2, on); }
    } else if (style == 9) wall *= 0.8 + 0.2 * sin(u * 25.0) * smoothstep(0.12, 0.02, px.x);
  } else {
    float cu = clamp(floor(u / cw), 0.0, n - 1.0), cv = clamp(floor(v / fl), 0.0, floors - 1.0), id = hash1(cu * 7.13 + cv * 31.7 + seed + face * 5.0), idc = hash1(cu * 3.7 + seed * 1.3 + face); vec2 q = vec2(u - (cu + 0.5) * cw, v - cv * fl);
    vec3 N = vec3(-vSide.z, 0.0, vSide.x), V = (vCity - cameraPosition) / dist, d = vec3(dot(V, vSide), V.y, max(-dot(V, N), 0.04)), S = vec3(dot(citySun, vSide), citySun.y, dot(citySun, N));
    // Weather: clouds in the paint, streaks below edges, dirt near the ground.
    float age = style == 2 || style == 7 ? 0.25 : style == 1 ? 1.0 : 0.7;
    wall *= mix(1.0, 0.72 + 0.5 * g1.r, age) * (0.94 + 0.12 * g2.g);
    float streak = texture2D(grain, vec2(u * 0.11 + seed, v * 0.02)).b; wall *= 1.0 - age * 0.34 * smoothstep(0.42, 0.75, streak) * smoothstep(0.0, 1.0, fract(v / fl + 0.35)); wall *= mix(vec3(0.62, 0.58, 0.54), vec3(1.0), smoothstep(-0.2, 1.1 + g1.a, ground));
    float hw = min(K.y, cw - 0.12) * 0.5, y0 = K.w, y1 = min(K.w + K.z, fl - 0.12), deep = 0.16, holes = 1.0; bool curtainWall = style == 2, ribbon = style == 3 || style == 8;
    if (face > 0.5 && !curtainWall && !ribbon && style != 7) holes = step(style == 1 ? 0.35 : 0.42, idc); // fewer windows at the sides and the back
    if (style == 11) holes = 0.0;
    if (style == 6) deep = 0.42; if (curtainWall) { deep = 0.03; y0 = 0.0; y1 = fl; hw = cw * 0.5; } if (ribbon) hw = cw * 0.5;
    bool shop = style == 7 && ground < 3.95; if (style == 7 && !shop) { y0 = 0.7; y1 = fl - 0.5; }
    if (style == 4) { // bricks, as long as they can be told apart
      vec2 b = vec2(u, v) / vec2(0.24, 0.078); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 f = fract(b); float mortar = 1.0 - span(0.04, 0.96, f.x, px.x * 8.0) * span(0.1, 0.9, f.y, px.y * 24.0); wall *= mix(1.0, 0.78 + 0.44 * hash2(floor(b)), smoothstep(0.05, 0.012, px.y)); wall = mix(wall, vec3(0.42, 0.38, 0.33), mortar * 0.55 * smoothstep(0.05, 0.012, px.y));
    }
    if (style == 6) { float j = 1.0 - span(0.012, cw - 0.012, u - cu * cw, px.x) * span(0.012, fl - 0.012, q.y, px.y); wall *= 1.0 - 0.35 * j * smoothstep(0.1, 0.02, px.x); }
    if (style == 9) { wall *= 0.82 + 0.18 * sin(u * 25.13) * smoothstep(0.14, 0.03, px.x); rough = 0.55; metal = 0.25; holes = step(3.0, fl); }
    if (style == 10) { float m = fract(v / 0.62); wall *= 0.72 + 0.36 * smoothstep(0.0, 0.25, m) - 0.3 * smoothstep(0.86, 0.98, m); float k = fract(u / 1.6); wall *= 1.0 - 0.4 * span(0.36, 0.64, k, px.x) * span(0.25, 0.8, fract(v / 1.24), px.y); holes = 0.0; }
    // Bands: the edge of each floor, the cornice at the top.
    float band = style == 1 ? span(fl - 0.24, fl - 0.02, q.y, px.y) : style == 0 || style == 5 ? span(fl - 0.12, fl, q.y, px.y) * 0.6 : 0.0, crown = style == 2 ? 0.0 : span(H - (style == 1 ? 0.45 : 0.2), H + 1.0, v, px.y);
    wall = mix(wall, mix(wall * 1.25, vec3(0.8, 0.76, 0.68), 0.35), max(band, crown) * 0.8); if (style == 1) wall *= 1.0 - 0.35 * span(fl - 0.42, fl - 0.24, q.y, px.y * 2.0);
    if (style == 8) wall = mix(wall, vTrim, span(0.55, 0.8, q.y, px.y) * 0.85);
    // Sun shades above the windows, and their shadow. Balconies as they look from far away.
    bool hood = (style == 0 || style == 5 || style == 4) && holes > 0.5; float top0 = y1 + 0.08;
    bool balcony = face < 0.5 && (style == 0 || style == 1 || style == 5) && (cv > 0.5 || vCity.y - v > 1.0) && ((int(seed + 0.5) >> int(mod(cu, 11.0))) & 1) == 1;
    if (balcony) { holes = 1.0; hood = false; if (style != 1) { y0 = 0.05; y1 = 2.15; hw = min(hw * 1.15, cw * 0.5 - 0.2); } }
    if (hood) { float w0 = hw + 0.18, slab = span(-w0, w0, q.x, px.x) * span(top0, top0 + 0.1, q.y, px.y); wall = mix(wall, wall * 1.2 + 0.03, slab); if (S.z > 0.03) { float t = (top0 - q.y) / max(S.y, 0.05), out0 = t * S.z; gSun *= 1.0 - (1.0 - slab) * step(0.0, t) * step(abs(q.x + t * S.x), w0) * (1.0 - smoothstep(0.42, 0.5, out0)); } gSky *= 1.0 - 0.3 * span(-w0, w0, q.x, 0.2) * smoothstep(0.5, 0.0, top0 - q.y) * step(q.y, top0); }
    float size = max(px.x / max(hw, 0.05), px.y / max(y1 - y0, 0.1)), sharp = 1.0 - smoothstep(0.35, 1.3, size), hole = holes * span(-hw, hw, q.x, px.x) * span(y0, y1, q.y, px.y);
    if (style == 1 && holes > 0.5) { // shutters of slats, folded back
      float s = span(hw, hw + 0.46, abs(q.x), px.x) * span(y0 - 0.02, y1 + 0.02, q.y, px.y), slats = 0.72 + 0.28 * smoothstep(0.2, 0.5, abs(fract(q.y / 0.09) - 0.5) * 2.0); wall = mix(wall, vTrim * mix(0.86, slats, smoothstep(0.05, 0.01, px.y)) * (0.8 + 0.4 * g2.g), s); rough = mix(rough, 0.6, s);
      float arch = span(-hw - 0.1, hw + 0.1, q.x, px.x) * span(y1, y1 + 0.16, q.y, px.y); wall = mix(wall, wall * 1.3, arch * 0.7);
    }
    if (hole > 0.002) {
      vec2 r = q + d.xy / d.z * deep; float in0 = span(-hw, hw, r.x, px.x) * span(y0, y1, r.y, px.y); if (sharp < 0.5) in0 = 1.0;
      vec3 jamb = wall * 0.62; float bar = curtainWall ? 0.035 : 0.055, mid = ribbon || curtainWall || style == 7 ? 0.0 : 1.0; vec2 e = vec2(hw - abs(r.x), min(r.y - y0, y1 - r.y));
      float frame = 1.0 - span(bar, 99.0, min(e.x, curtainWall ? 9.0 : e.y), max(px.x, px.y)); frame = max(frame, mid * (1.0 - span(0.025, 99.0, abs(r.x), px.x))); if (curtainWall) frame = max(frame, span(0.72, 0.82, r.y, px.y)); if (style == 1) frame = max(frame, span(1.45, 1.52, r.y - y0, px.y));
      vec3 frameColour = style == 1 ? vTrim : curtainWall || style == 3 || style == 7 ? vec3(0.06, 0.065, 0.07) : style == 6 ? vec3(0.09, 0.07, 0.05) : vec3(0.72, 0.69, 0.62);
      float late = 0.62, on = night * step(1.0 - (curtainWall || ribbon ? 0.42 : late), id) , blind = curtainWall ? 0.0 : step(0.52, hash1(id * 91.0));
      vec3 warm = mix(vec3(1.0, 0.66, 0.34), vec3(0.85, 0.92, 1.0), curtainWall || ribbon ? 0.7 : step(0.8, hash1(id * 17.0)));
      vec3 tone = curtainWall ? mix(vec3(0.055, 0.085, 0.1), vPaint * 0.16, 0.45) : vec3(0.035, 0.04, 0.045), inside = tone, shine = vec3(0.0);
      float near0 = sharp * (1.0 - smoothstep(70.0, 130.0, dist));
      if (near0 > 0.0) { vec3 room = roomColour(id * 100.0, vec2(r.x, r.y + (curtainWall ? 0.1 : 0.0)), cw, fl, d, on); inside = mix(inside, room * 0.55, near0); shine = room * warm * on * 1.5; }
      shine = mix(warm * on * 0.55, shine, near0);
      if (blind > 0.5) { float part = 0.18 + 0.5 * hash1(id * 53.0), cloth = max(step(hw * (1.0 - part), abs(r.x)), step(hash1(id * 33.0), 0.3)), fold = 0.8 + 0.2 * sin(r.x * 46.0); vec3 c = mix(vec3(0.72, 0.62, 0.48), vTrim * 1.6 + 0.1, step(0.6, hash1(id * 71.0))); inside = mix(inside, c * 0.34 * mix(1.0, fold, near0), cloth); shine = mix(shine, c * warm * on * 0.75, cloth); }
      if (shop) { inside = mix(inside, vec3(0.2, 0.15, 0.1) * (0.6 + 0.8 * hash1(cu + seed)), 0.6); shine = warm * night * 0.9 * (0.5 + 0.5 * smoothstep(3.2, 1.0, q.y)); }
      float glassy = in0 * (1.0 - frame), lit = 1.0; if (S.z > 0.02) { vec2 back = r + S.xy / S.z * deep; lit = span(-hw, hw, back.x, 0.02) * span(-9.0, y1, back.y, 0.02); }
      vec3 c = mix(jamb, mix(inside, frameColour, frame), in0); float hr = mix(0.92, mix(curtainWall ? 0.05 : 0.09, 0.5, frame), in0);
      wall = mix(wall, c, hole); rough = mix(rough, hr, hole); metal = mix(metal, curtainWall ? 0.55 * glassy : 0.0, hole); gSun *= mix(1.0, mix(0.0, lit, in0), hole * sharp); gSky *= mix(1.0, 0.72, hole * (1.0 - in0)); gLight += shine * hole * glassy * lampsOn;
      if (curtainWall) wall = mix(wall, vPaint * 0.25 + 0.02, hole * step(r.y, 0.72) * 0.75);
    }
    if (shop) { float sign = span(3.05, 3.72, v, px.y), pick = hash1(floor(cu * 0.5) + seed); vec3 sc = mix(vTrim, mix(vec3(0.5, 0.06, 0.04), vec3(0.02, 0.14, 0.2), step(0.5, pick)), step(0.35, pick)) * 1.1; wall = mix(wall, sc, sign); gLight += sc * 1.4 * sign * night * lampsOn; }
    if (balcony && vFade < 0.2) { // a slab, a railing, and shade below
      float w0 = cw * 0.5 - 0.08, across = span(-w0, w0, q.x, px.x), rail = across * span(0.05, 1.0, q.y, px.y), bars = mix(0.42, span(0.32, 0.68, fract(q.x / 0.13), px.x / 0.13), smoothstep(0.09, 0.02, px.x)), rim = across * span(0.92, 1.0, q.y, px.y), slab = across * span(-0.02, 0.12, q.y, px.y); float cover = max(max(rail * bars, rim), slab) * step(20.0, dist);
      wall = mix(wall, slab > 0.5 ? vPaint * 0.9 : vTrim * 0.8, cover); rough = mix(rough, 0.7, cover); gLight *= 1.0 - cover;
    }
    gSky *= mix(0.5, 1.0, smoothstep(-0.3, 3.2, ground)) ; // streets are narrow: less sky further down
    // Street lamps wash the lowest floors.
    gLight += vPaint * vec3(1.0, 0.62, 0.3) * 0.32 * night * lampsOn * (0.35 + 0.65 * face * 0.0 + 0.65 * step(face, 0.5)) * smoothstep(7.5, 1.5, ground) * (0.6 + 0.4 * sin(u * 0.24 + seed));
  }
#ifdef DRAWN
  { vec2 e = min(vWall, vSize - vWall); float l = 1.0 - smoothstep(0.0, 1.6, min(e.x / px.x, e.y / px.y)); vec2 c = vec2(abs(fract(u / cw) - 0.5) * cw, 0.0); float w = top || style == 11 || style == 10 ? 0.0 : (1.0 - smoothstep(0.0, 1.2, abs(c.x - cw * 0.3) / px.x)) * span(0.9, 2.3, mod(v, fl), px.y); gLine = max(l, w * 0.4 * smoothstep(0.5, 0.1, px.x)); }
#endif
  diffuseColor.rgb = wall; roughnessFactor = mix(rough, rough * 0.6, wetness * 0.5); metalnessFactor = metal;
}
`;
const PATCH = { head: HEAD, normal: NORMAL, place: 'transformed = massAt(position);', fragHead: FRAG, paint: PAINT, key: 'mass' } satisfies Patch;

const shapes = new Map<string, THREE.BufferGeometry>();
/** Shapes that fill a cube from 0 to 1. Nobody sees the underside. */
function unitShape(shape: Masses['shape']): THREE.BufferGeometry {
  let g = shapes.get(shape); if (g) return g;
  if (shape === 'box') { const b = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5), i = [...b.index!.array].filter((_, k) => Math.floor(k / 6) !== 3); g = new THREE.BufferGeometry(); g.setAttribute('position', b.attributes.position!); g.setAttribute('normal', b.attributes.normal!); g.setIndex(i); }
  else if (shape === 'dome') g = new THREE.SphereGeometry(0.5, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2, 1).translate(0.5, 0, 0.5);
  else if (shape === 'drum') g = new THREE.CylinderGeometry(0.5, 0.5, 1, 20, 1, false).translate(0.5, 0.5, 0.5);
  else { // four slopes: the ridge is found in the shader, where the size is known
    g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([...[0, 0, 1], ...[0, 0, 1], ...[0, 0, 1], ...[0, 0, 1], ...[1, 0, 0], ...[1, 0, 0], ...[1, 0, 0], ...[1, 0, 0], ...[0, 0, -1], ...[0, 0, -1], ...[0, 0, -1], ...[0, 0, -1], ...[-1, 0, 0], ...[-1, 0, 0], ...[-1, 0, 0], ...[-1, 0, 0]], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11, 12, 13, 14, 12, 14, 15]);
  }
  shapes.set(shape, g); return g;
}
const TILES: Patch = {
  key: 'tiles', head: `attribute vec4 boxA, boxB, boxP, boxT; flat varying vec3 vPaint; varying vec2 vTile;`,
  normal: `{ float s = min(boxB.x, boxB.z) * 0.5; objectNormal = normalize(vec3(normal.x * boxB.y, s, normal.z * boxB.y)); }`,
  place: `{ float s = min(boxB.x, boxB.z) * 0.5, g = grow(boxA.xz + boxB.xz * 0.5, fract(boxB.w * 0.37)); vec2 p = position.xz * boxB.xz; if (position.y > 0.5) p = clamp(p, vec2(s), boxB.xz - vec2(s)); transformed = vec3(boxA.x + p.x, (boxA.y + position.y * boxB.y) * g, boxA.z + p.y); vPaint = boxP.rgb * boxP.rgb; vTile = vec2(abs(normal.x) > 0.5 ? p.y : p.x, length(vec2(position.y * boxB.y, position.y * s))); }`,
  fragHead: `flat varying vec3 vPaint; varying vec2 vTile;`,
  paint: `{ vec2 px = fwidth(vTile), t = vTile / vec2(0.24, 0.33); float k = smoothstep(0.12, 0.03, max(px.x, px.y)); vec4 g = texture2D(grain, vTile * 0.09); vec2 f = fract(t); float wave = 0.72 + 0.42 * sin(f.x * 3.14159), lap = 0.6 + 0.4 * smoothstep(0.0, 0.22, f.y); diffuseColor.rgb = vPaint * (0.6 + 0.7 * g.r) * mix(1.0, wave * lap * (0.8 + 0.4 * hash2(floor(t))), k); roughnessFactor = 0.85; }
#ifdef DRAWN
gLine = 0.0;
#endif`,
};
const ROUND: Patch = { key: 'round', head: `attribute vec4 boxA, boxB, boxP, boxT; flat varying vec3 vPaint;`, normal: `objectNormal = normalize(objectNormal / max(boxB.xyz, vec3(0.01)));`, place: `transformed = vec3(boxA.x + position.x * boxB.x, (boxA.y + position.y * boxB.y) * grow(boxA.xz, 0.0), boxA.z + position.z * boxB.z); vPaint = boxP.rgb * boxP.rgb;`, fragHead: `flat varying vec3 vPaint;`, paint: `diffuseColor.rgb = vPaint * (0.75 + 0.4 * texture2D(grain, vCity.xy * 0.1 + vCity.z * 0.07).r); roughnessFactor = 0.8;` };

export class MassPainter {
  private mats: Record<Masses['shape'], THREE.MeshStandardMaterial>; private depths: Record<Masses['shape'], THREE.MeshDepthMaterial>;
  constructor(drawn: boolean) {
    const make = (p: Patch) => cityMaterial(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), { ...p, drawn }), deep = (p: Patch) => shadowMaterial({ ...p, head: `${p.head}`, drawn, place: p.key === 'mass' ? `${NORMAL}\ntransformed = massAt(position);` : p.key === 'tiles' ? p.place : p.place });
    const box = make(PATCH), hip = make(TILES), round = make(ROUND), b = deep(PATCH), h = deep(TILES), r = deep(ROUND); this.mats = { box, hip, dome: round, drum: round }; this.depths = { box: b, hip: h, dome: r, drum: r };
  }
  mesh(m: Masses): THREE.Mesh {
    const unit = unitShape(m.shape), g = new THREE.InstancedBufferGeometry(); g.index = unit.index; g.setAttribute('position', unit.attributes.position!); g.setAttribute('normal', unit.attributes.normal!);
    g.setAttribute('boxA', new THREE.InstancedBufferAttribute(m.a, 4)); g.setAttribute('boxB', new THREE.InstancedBufferAttribute(m.b, 4)); g.setAttribute('boxP', new THREE.InstancedBufferAttribute(m.paint, 4, true)); g.setAttribute('boxT', new THREE.InstancedBufferAttribute(m.trim, 4, true)); g.instanceCount = m.count;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(m.sphere[0], m.sphere[1], m.sphere[2]), m.sphere[3]);
    const mesh = new THREE.Mesh(g, this.mats[m.shape]); mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = this.depths[m.shape]; mesh.matrixAutoUpdate = false; mesh.name = `mass ${m.shape}`;
    return mesh;
  }
  /** The same boxes, for the shadows of the whole city. */
  twin(m: THREE.Mesh): THREE.Mesh { const t = new THREE.Mesh(m.geometry, m.customDepthMaterial as THREE.Material); t.matrixAutoUpdate = false; return t; }
  dispose(): void { for (const m of [...Object.values(this.mats), ...Object.values(this.depths)]) m.dispose(); }
}
