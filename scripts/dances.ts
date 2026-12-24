/** Fetches the dance clips (MIT, Microsoft Rocketbox), keeps the motion and drops the body. Run: pnpm exec tsx scripts/dances.ts */
import { NodeIO, type Animation, type AnimationChannel, type Document, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune, resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { writeFile } from 'node:fs/promises';

type Q = [number, number, number, number]; type V = [number, number, number];
const mul = ([ax, ay, az, aw]: Q, [bx, by, bz, bw]: Q): Q => [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
const turn = (q: Q, v: V): V => { const r = mul(mul(q, [...v, 0]), [-q[0], -q[1], -q[2], q[3]]); return [r[0], r[1], r[2]]; };

/** Reads a channel at a time: linear, which is how these clips were exported at 30 frames a second. */
function read(c: AnimationChannel | undefined, still: number[], t: number): number[] {
  if (!c) return still;
  const s = c.getSampler()!, times = s.getInput()!, values = s.getOutput()!, n = times.getCount(), a: number[] = [], b: number[] = [];
  let i = 0;
  while (i + 1 < n && times.getScalar(i + 1) <= t) i++;
  values.getElement(i, a); values.getElement(Math.min(n - 1, i + 1), b);
  const t0 = times.getScalar(i), t1 = times.getScalar(Math.min(n - 1, i + 1)), k = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 0;
  const flip = a.length === 4 && a.reduce((x, v, j) => x + v * b[j]!, 0) < 0 ? -1 : 1, out = a.map((v, j) => v + (b[j]! * flip - v) * k), len = Math.hypot(...out);
  return a.length === 4 ? out.map((v) => v / len) : out;
}
/** These files move the hips through an extra parent bone. Our avatars hang the pelvis straight from the root, so fold the parents into it. */
function bakePelvis(doc: Document, clip: Animation) {
  const pelvis = doc.getRoot().listNodes().find((n) => n.getName() === 'Bip01 Pelvis')!, chain: Node[] = [];
  for (let n: Node | null = pelvis; n; n = n.getParentNode()) chain.unshift(n);
  const channel = (n: Node, path: string) => clip.listChannels().find((c) => c.getTargetNode() === n && c.getTargetPath() === path);
  const length = Math.max(...clip.listSamplers().map((s) => s.getInput()!.getMax([])[0]!)), N = Math.round(length * 30) + 1;
  const times = new Float32Array(N), at = new Float32Array(N * 3), q4 = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const t = Math.min(length, i / 30);
    let p: V = [0, 0, 0], q: Q = [0, 0, 0, 1], s = 1;
    for (const n of chain) {
      const move = turn(q, read(channel(n, 'translation'), n.getTranslation(), t) as V);
      p = [p[0] + move[0] * s, p[1] + move[1] * s, p[2] + move[2] * s];
      q = mul(q, read(channel(n, 'rotation'), n.getRotation(), t) as Q);
      s *= n.getScale()[0];
    }
    times[i] = t; at.set(p, i * 3); q4.set(q, i * 4);
  }
  for (const n of chain) for (const path of ['translation', 'rotation', 'scale']) channel(n, path)?.dispose();
  const buffer = doc.getRoot().listBuffers()[0]!, input = doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);
  for (const [path, type, data] of [['translation', 'VEC3', at], ['rotation', 'VEC4', q4]] as const) {
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(doc.createAccessor().setType(type).setArray(data).setBuffer(buffer)).setInterpolation('LINEAR');
    clip.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(pelvis).setTargetPath(path).setSampler(sampler));
  }
  const span = (k: number) => { const v = Array.from({ length: N }, (_, i) => at[i * 3 + k]!); return `${Math.min(...v).toFixed(2)}..${Math.max(...v).toFixed(2)}`; };
  return `${length.toFixed(1)} s, hips x ${span(0)} y ${span(1)} z ${span(2)}, first turn ${[...q4.slice(0, 4)].map((v) => v.toFixed(2)).join(' ')}`;
}

const FROM = 'https://huggingface.co/datasets/codepawl/rocketbox-motions-glb/resolve/main/mobile';
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
for (const [body, id] of [['female', 'f-dancing-silly'], ['male', 'm-dancing-silly']] as const) {
  const r = await fetch(`${FROM}/${id}/${id}.glb`, { headers: { 'User-Agent': 'house-game-asset-script/1.0' } });
  if (!r.ok) throw new Error(`${r.status} ${id}`);
  const doc = await io.readBinary(new Uint8Array(await r.arrayBuffer())), root = doc.getRoot();
  for (const m of [...root.listMeshes(), ...root.listSkins(), ...root.listMaterials(), ...root.listTextures()]) m.dispose();
  const clip = root.listAnimations()[0]!.setName('dance_lively'), about = bakePelvis(doc, clip);
  for (const c of clip.listChannels()) {
    const bone = c.getTargetNode()?.getName() ?? '';
    if (c.getTargetPath() === 'scale' || (c.getTargetPath() === 'translation' && bone !== 'Bip01 Pelvis') || /Nub|Eye|Lip|Brow|Cheek|Jaw|Tongue|Lid/i.test(bone)) c.dispose();
  }
  await doc.transform(resample({ tolerance: 2e-4 }), prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const out = await io.writeBinary(doc);
  await writeFile(`apps/web/public/avatars/dance-${body}.glb`, out);
  console.log(body, `${(out.length / 1024).toFixed(0)} KB, ${clip.listChannels().length} channels, ${about}`);
}
