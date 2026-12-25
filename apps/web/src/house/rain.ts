import { HOUSE_SIZE, OPEN_ROOMS, ROOM_INFO, ceilingHeight, roomAt } from '@s2t/shared';
import * as THREE from 'three';
import { GARDEN_RECT, OUTER_HEIGHT } from './geometry';
import { M, floorMaterial, raining } from './materials';

const CELL = 0.25;
/** How high the roof is, in steps of 4 cm. Nought where the rain comes down to the ground. */
function roofs(): THREE.DataTexture {
  const [x0, z0, x1, z1] = GARDEN_RECT, w = Math.round((x1 - x0) / CELL), h = Math.round((z1 - z0) / CELL), data = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL;
    if (x < -0.15 || z < -0.15 || x > HOUSE_SIZE.x + 0.15 || z > HOUSE_SIZE.z + 0.15) continue;
    const r = roomAt(x, z);
    if (!r || !OPEN_ROOMS.has(r)) data[j * w + i] = Math.ceil((r ? Math.max(OUTER_HEIGHT, ceilingHeight(r) + 0.36) : OUTER_HEIGHT) * 25);
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RedFormat); t.needsUpdate = true;
  return t;
}
const share = () => {
  const [x0, z0, x1, z1] = GARDEN_RECT;
  return { time: { value: 0 }, amount: raining, eye: { value: new THREE.Vector3() }, light: { value: new THREE.Color() }, roof: { value: roofs() }, area: { value: new THREE.Vector4(x0, z0, x1 - x0, z1 - z0) } };
};
const UNDER = `uniform sampler2D roof; uniform vec4 area;
float over(vec2 p) { vec2 q = (p - area.xy) / area.zw; return q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0 ? 99.0 : texture2D(roof, q).r * 10.2; }
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }`;

/** Falling drops around the eye and rings where they land. Nothing falls under a roof, whatever is looked through: a window, a door or a skylight. */
export function makeRain(drops: number, rings: number): { group: THREE.Group; tick: (time: number, eye: THREE.Vector3, light: THREE.Color) => void; dispose: () => void } {
  const uniforms = share(), group = new THREE.Group(), end = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>';
  const many = (n: number, shape: THREE.BufferGeometry) => {
    const g = new THREE.InstancedBufferGeometry(); g.index = shape.index; g.setAttribute('position', shape.attributes.position!);
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, Math.random), 4)); g.instanceCount = n;
    return g;
  };
  const base = { transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms };
  const fall = new THREE.Mesh(many(drops, new THREE.PlaneGeometry(1, 1)), new THREE.ShaderMaterial({ ...base, name: 'rain',
    vertexShader: `uniform float time, amount; uniform vec3 eye; attribute vec4 seed; varying float vA; varying vec2 vP;
${UNDER}
void main() {
  const float L = 26.0, H = 9.0; float fast = 7.5 + seed.w * 2.5, y = H - mod(seed.y * H + time * fast, H);
  vec3 p = vec3(mod(seed.x * L - eye.x, L) + eye.x - L * 0.5, y, mod(seed.z * L - eye.z, L) + eye.z - L * 0.5);
  float far = distance(p.xz, eye.xz); vec2 side = normalize(vec2(p.z - eye.z, eye.x - p.x) + 1e-4);
  vA = seed.w * 0.999 < amount && far > 0.7 && y > over(p.xz) ? 0.34 * smoothstep(0.7, 2.0, far) * (1.0 - smoothstep(9.0, 13.0, far)) : 0.0; vP = position.xy;
  float wide = 0.0045 + far * 0.0009;
  p.xz += side * position.x * wide; p.y += position.y * (0.34 + 0.2 * seed.w); p.x += position.y * 0.035;
  gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(0.0, 0.0, 2.0, 1.0);
}`,
    fragmentShader: `uniform vec3 light; varying float vA; varying vec2 vP; void main() { gl_FragColor = vec4(light, vA * (1.0 - abs(vP.x) * 1.6) * smoothstep(-0.5, 0.1, -abs(vP.y) + 0.1)); ${end}\n}` }));
  const land = new THREE.Mesh(many(rings, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.ShaderMaterial({ ...base, name: 'splashes',
    vertexShader: `uniform float time, amount; uniform vec3 eye; attribute vec4 seed; varying vec2 vP; varying float vT, vA;
${UNDER}
void main() {
  const float L = 16.0; float t = time / (0.45 + seed.w * 0.2) + seed.y, n = floor(t); vT = fract(t); vP = position.xz;
  vec2 r = vec2(hash(n + seed.x * 91.7), hash(n * 1.7 + seed.z * 57.3)) * L, p = mod(r - eye.xz, L) + eye.xz - L * 0.5;
  vA = seed.w < amount && over(p) < 0.1 ? 0.55 * (1.0 - vT) * (1.0 - smoothstep(5.0, 8.0, distance(p, eye.xz))) : 0.0;
  float size = 0.03 + 0.11 * vT;
  gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(p.x + position.x * size, 0.012, p.y + position.z * size, 1.0) : vec4(0.0, 0.0, 2.0, 1.0);
}`,
    fragmentShader: `uniform vec3 light; varying vec2 vP; varying float vT, vA; void main() { float d = length(vP) * 2.0; float ring = smoothstep(0.62, 0.82, d) * (1.0 - smoothstep(0.86, 1.0, d)); gl_FragColor = vec4(light, vA * ring); ${end}\n}` }));
  for (const m of [fall, land]) { m.frustumCulled = false; m.renderOrder = 5; group.add(m); }
  return {
    group,
    tick(time, eye, light) { uniforms.time.value = time; uniforms.eye.value.copy(eye); uniforms.light.value.copy(light); },
    dispose() { for (const m of [fall, land]) { m.geometry.dispose(); m.material.dispose(); } uniforms.roof.value.dispose(); },
  };
}

let ground: { m: THREE.MeshStandardMaterial; colour: THREE.Color; rough: number }[] | null = null, soaked = -1;
/** Everything out of doors darkens and shines when it is wet. */
export function soak(wet: number): void {
  if (Math.abs(wet - soaked) < 0.004 && !(wet !== soaked && (wet === 0 || wet === 1))) return;
  soaked = wet;
  ground ??= [M.grass, M.roof, floorMaterial('marble_01', 2.4, '#f3e7d6'), ...[...OPEN_ROOMS].map((r) => floorMaterial(ROOM_INFO[r].floor, ROOM_INFO[r].floorScale, ROOM_INFO[r].floorTint))]
    .filter((m, i, all) => all.indexOf(m) === i).map((m) => ({ m, colour: m.color.clone(), rough: m.roughness }));
  for (const g of ground) { g.m.color.copy(g.colour).multiplyScalar(1 - 0.38 * wet); g.m.roughness = g.rough * (1 - 0.62 * wet); }
}
