import type { PetKind } from '@s2t/shared';
import * as THREE from 'three';

/** One vertex while the body is being worked on: place, colour as [light, dark], and which bones move it. */
type V = { p: THREE.Vector3; tone: [number, number]; skin: Map<number, number> };
type Mesh = { v: V[]; tri: [number, number, number][] };

/** The parts of the loaded animal as one closed skin, in the model's own space, with vertices shared between faces. */
export function weld(parts: THREE.SkinnedMesh[], bones: THREE.Bone[]): Mesh {
  const out: Mesh = { v: [], tri: [] }, at = new Map<string, number>();
  for (const m of parts) {
    const g = m.geometry, pos = g.attributes.position!, idx = g.index!, si = g.attributes.skinIndex!, sw = g.attributes.skinWeight!, name = (m.material as THREE.Material).name;
    const mats = m.skeleton.bones.map((b, i) => b.matrixWorld.clone().multiply(m.skeleton.boneInverses[i]!)), which = m.skeleton.bones.map((b) => bones.indexOf(b));
    const map = Array.from({ length: pos.count }, (_, i) => {
      const raw = new THREE.Vector3().fromBufferAttribute(pos, i), p = new THREE.Vector3(), skin = new Map<number, number>();
      for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), b = si.getComponent(i, k); if (w > 0) { p.addScaledVector(raw.clone().applyMatrix4(mats[b]!), w); skin.set(which[b]!, (skin.get(which[b]!) ?? 0) + w); } }
      const key = p.toArray().map((q) => Math.round(q * 400)).join(), old = at.get(key), tone: [number, number] = name === 'Main_Light' ? [1, 0] : name === 'Black' ? [0, 1] : [0, 0];
      if (old !== undefined) { const t = out.v[old]!.tone; t[0] = Math.max(t[0], tone[0]); t[1] = Math.max(t[1], tone[1]); return old; }
      at.set(key, out.v.length); out.v.push({ p, tone, skin });
      return out.v.length - 1;
    });
    for (let i = 0; i < idx.count; i += 3) { const t = [map[idx.getX(i)]!, map[idx.getX(i + 1)]!, map[idx.getX(i + 2)]!] as [number, number, number]; if (new Set(t).size === 3) out.tri.push(t); }
  }
  return out;
}

const mix = (from: [V, number][]): V => {
  const p = new THREE.Vector3(), tone: [number, number] = [0, 0], skin = new Map<number, number>();
  for (const [v, w] of from) { p.addScaledVector(v.p, w); tone[0] += v.tone[0] * w; tone[1] += v.tone[1] * w; for (const [b, k] of v.skin) skin.set(b, (skin.get(b) ?? 0) + k * w); }
  return { p, tone, skin };
};
/** One round of Loop subdivision: four faces for each, and every corner rounded off. */
export function rounder(m: Mesh): Mesh {
  const edges = new Map<string, { a: number; b: number; far: number[]; id: number }>(), near = m.v.map(() => new Set<number>()), rim = m.v.map(() => [] as number[]);
  const key = (a: number, b: number) => (a < b ? `${a}_${b}` : `${b}_${a}`);
  for (const t of m.tri) for (let i = 0; i < 3; i++) {
    const a = t[i]!, b = t[(i + 1) % 3]!, k = key(a, b), e = edges.get(k) ?? { a, b, far: [], id: 0 };
    e.far.push(t[(i + 2) % 3]!); edges.set(k, e); near[a]!.add(b); near[b]!.add(a);
  }
  for (const e of edges.values()) if (e.far.length !== 2) { rim[e.a]!.push(e.b); rim[e.b]!.push(e.a); }
  const v = m.v.map((old, i) => {
    if (rim[i]!.length) return rim[i]!.length === 2 ? mix([[old, 0.75], [m.v[rim[i]![0]!]!, 0.125], [m.v[rim[i]![1]!]!, 0.125]]) : old;
    const n = near[i]!.size, c = Math.cos((2 * Math.PI) / n), beta = (0.625 - (0.375 + 0.25 * c) ** 2) / n;
    return mix([[old, 1 - n * beta], ...[...near[i]!].map((j): [V, number] => [m.v[j]!, beta])]);
  });
  for (const e of edges.values()) {
    e.id = v.length;
    v.push(e.far.length === 2 ? mix([[m.v[e.a]!, 0.375], [m.v[e.b]!, 0.375], [m.v[e.far[0]!]!, 0.125], [m.v[e.far[1]!]!, 0.125]]) : mix([[m.v[e.a]!, 0.5], [m.v[e.b]!, 0.5]]));
  }
  const mid = (a: number, b: number) => edges.get(key(a, b))!.id;
  return { v, tri: m.tri.flatMap(([a, b, c]) => { const [x, y, z] = [mid(a, b), mid(b, c), mid(c, a)]; return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]] as [number, number, number][]; }) };
}

export const HEAD = new THREE.Vector3(0, 2.65, 1.81);
const SNOUT = new THREE.Vector3(0, -0.17, 0.5).normalize();
/** Turns the dog's shape into a cat's: a short round face, a slim body and thin legs. */
export function catlike(p: THREE.Vector3): THREE.Vector3 {
  const q = p.clone(), out = q.clone().sub(HEAD), along = out.dot(SNOUT), head = THREE.MathUtils.smoothstep(p.z, 1.55, 1.85) * THREE.MathUtils.smoothstep(p.y, 2.0, 2.3);
  if (head > 0) {
    const short = along > 0.12 ? 0.1 + (along - 0.1) * 0.3 : along;
    q.addScaledVector(SNOUT, (short - along) * head);
    q.x *= 1 + 0.2 * head * (1 - THREE.MathUtils.smoothstep(p.y, 2.75, 2.95));
    const snout = THREE.MathUtils.smoothstep(along, 0.2, 0.42) * head;
    q.x *= 1 - 0.1 * snout;
    const nose = THREE.MathUtils.smoothstep(along, 0.44, 0.52) * head; // small, and lower than a dog's
    q.x *= 1 - 0.42 * nose; q.y -= 0.05 * nose + 0.02 * snout;
  }
  const leg = 1 - THREE.MathUtils.smoothstep(p.y, 0.9, 1.4), body = (1 - head) * (1 - leg);
  q.x *= 1 - 0.16 * body;
  if (leg > 0) { const mid = Math.sign(p.x) * 0.345; q.x = THREE.MathUtils.lerp(q.x, mid + (p.x - mid) * 0.74, leg); }
  q.y += 0.13 * body * THREE.MathUtils.smoothstep(1.9 - p.y, 0, 0.8) * (p.y > 1 ? 1 : 0);
  return q;
}

/** The skin and `shells` layers of fur over it as one geometry, so the whole animal is one draw. */
export function pelt(m: Mesh, kind: PetKind, bones: THREE.Bone[], shells: number): THREE.BufferGeometry {
  const n = m.v.length, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), at = m.v.map((v) => (kind === 'cat' ? catlike(v.p) : v.p));
  at.forEach((p, i) => { p.toArray(pos, i * 3); });
  const one = new THREE.BufferGeometry();
  one.setAttribute('position', new THREE.BufferAttribute(pos, 3)); one.setIndex(m.tri.flat()); one.computeVertexNormals();
  const normal = one.attributes.normal!.array as Float32Array, N = shells + 1, copy = (a: Float32Array | Uint16Array) => { const all = new (a.constructor as Float32ArrayConstructor)(a.length * N); for (let k = 0; k < N; k++) all.set(a as Float32Array, a.length * k); return all; };
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), tone = new Float32Array(n * 3);
  m.v.forEach((v, i) => {
    const top = [...v.skin].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, [, w]) => s + w, 0);
    top.forEach(([b, w], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = w / sum; });
    const bone = bones[top[0]![0]]!.name, p = v.p, face = THREE.MathUtils.smoothstep(p.clone().sub(HEAD).dot(SNOUT), 0.02, 0.3) * (p.y > 2 ? 1 : 0);
    const long = bone.startsWith('Tail') ? 1.35 : bone.startsWith('Ear') ? 0.35 : /Lower|FF|IK/.test(bone) ? 0.3 : p.y > 2.75 ? 0.4 : /Neck|Torso3/.test(bone) ? 1.15 : 0.9;
    if (kind === 'cat' && Math.abs(v.p.x) > 0.13) v.tone[1] = 0; // the rims of the eyes are drawn by the eyes
    tone.set([v.tone[0], v.tone[1], long * (1 - 0.85 * face) * (1 - v.tone[1]) * (kind === 'cat' ? 0.75 : 1)], i * 3);
  });
  const shell = new Float32Array(n * N), index: number[] = [];
  for (let k = 0; k < N; k++) { shell.fill(k / shells, n * k, n * (k + 1)); for (const t of m.tri) index.push(t[0] + n * k, t[1] + n * k, t[2] + n * k); }
  g.setAttribute('position', new THREE.BufferAttribute(copy(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(copy(normal), 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(copy(si), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(copy(sw), 4));
  g.setAttribute('tone', new THREE.BufferAttribute(copy(tone), 3)); g.setAttribute('shell', new THREE.BufferAttribute(shell, 1));
  g.setIndex(index);
  return g;
}

/** Fur: each layer keeps only the strands that reach that far out. */
export function furMaterial(coat: readonly [string, string, string], kind: PetKind, coatName: string): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, side: THREE.FrontSide });
  const uniforms = { uBack: { value: new THREE.Color(coat[0]) }, uBelly: { value: new THREE.Color(coat[1]) }, uNose: { value: new THREE.Color(coat[2]) }, uLong: { value: kind === 'cat' ? 0.13 : 0.12 }, uStripe: { value: kind === 'cat' && (coatName === 'ginger' || coatName === 'grey') ? 1 : 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tone; attribute float shell; uniform float uLong; varying vec3 vTone; varying float vShell; varying vec3 vAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTone = tone; vShell = shell; vAt = position; transformed += normalize(objectNormal + vec3(0.0, -0.45, -0.35) * shell * shell) * shell * uLong * tone.z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uBack, uBelly, uNose; uniform float uStripe; varying vec3 vTone; varying float vShell; varying vec3 vAt;
      vec3 rnd3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`)
      .replace('#include <color_fragment>', `
      vec3 cellAt = vAt * 30.0, cellId = floor(cellAt), r3 = rnd3(cellId);
      float blur = clamp(length(fwidth(cellAt)) * 0.9 - 0.35, 0.0, 1.0), thin = length(fract(cellAt) - 0.5 - (r3 - 0.5) * 0.5) * 1.55;
      if (vShell > 0.01 && (vTone.z < 0.05 || mix(thin, 0.55, blur) > 1.05 - vShell * (0.75 + 0.35 * r3.y))) discard;
      float wave = sin(vAt.z * 13.0 + sin(vAt.x * 5.0 + vAt.y * 3.0) * 1.1) * 0.5 + 0.5, stripes = uStripe * smoothstep(0.55, 0.85, wave) * smoothstep(1.1, 1.7, vAt.y) * 0.45;
      vec3 fur = mix(uBack * (1.0 - stripes), uBelly, smoothstep(0.25, 0.75, vTone.x + (r3.x - 0.5) * 0.25));
      fur = mix(fur, uNose, smoothstep(0.35, 0.7, vTone.y));
      fur *= mix(0.62 + 0.38 * (1.0 - min(1.0, vTone.z * 2.0)), 1.08, sqrt(vShell)) * (0.9 + 0.2 * r3.z);
      diffuseColor.rgb = fur;`);
  };
  m.customProgramCacheKey = () => 'fur';
  return m;
}
