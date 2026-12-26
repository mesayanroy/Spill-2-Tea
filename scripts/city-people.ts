/**
 * Bakes the people of the city out of Microsoft Rocketbox avatars (MIT): fewer joints, one mesh, one picture and three levels of detail each,
 * and every act as the turns of the joints, once for each of the two skeletons.
 *   pnpm exec tsx scripts/city-people.ts <folder with *.low.glb>      ONLY=0,5 bakes just these, ACTS=1 just the acts
 * Adults only: the script refuses the child and the military models of the library.
 */
import { NodeIO, type Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { acts, JOINTS, PARENTS, Puppet, type Clip } from '../apps/web/src/city/life/make/acts';
import { THREE } from '../apps/web/src/city/life/make/three';
import { write, type Stream } from '../apps/web/src/city/life/pack';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const from = process.argv[2]!, OUT = 'apps/web/public/city/people', only = process.env.ONLY?.split(',').map(Number), io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
/** Who is who, how freely their clothes change colour (a uniform does not), and at which height the top ends and trousers begin. 0: one piece. */
const CAST: [file: string, role: string, dye: number, hem: number][] = [
  ['Female_Adult_02', 'street', 1, 0.95], ['Male_Adult_15', 'street', 0.8, 0], ['Female_Adult_06', 'street', 1, 0], ['Male_Adult_07', 'street', 1, 0.84], ['Female_Adult_11', 'street', 1, 0], ['Male_Adult_14', 'street', 0.9, 0.98],
  ['Female_Adult_14', 'street', 1, 0.93], ['Male_Adult_09', 'street', 1, 0.87], ['Female_Adult_15', 'street', 1, 0.92], ['Male_Adult_03', 'street', 0.7, 0.8], ['Female_Adult_07', 'street', 1, 1.0], ['Male_Adult_17', 'street', 1, 0.88],
  ['Sports_Male_04', 'jogger', 1, 0.88], ['Sports_Female_02', 'jogger', 1, 0.95], ['Male_Adult_11', 'jogger', 1, 0.9], ['Female_Adult_05', 'shop', 0.8, 0.93], ['Male_Adult_13', 'shop', 0.4, 0.9], ['Business_Male_06', 'waiter', 0, 1], ['Chef_Female_01', 'waiter', 0, 0],
  ['Medical_Female_02', 'doctor', 0, 0], ['Medical_Male_03', 'doctor', 0, 0], ['Pilot_Female_02', 'pilot', 0, 0], ['Pilot_Male_01', 'pilot', 0, 0], ['Security_Male_01', 'security', 0, 0], ['Police_Male_01', 'police', 0, 0], ['Construction_Male_08', 'worker', 0, 0],
  ['Business_Female_01', 'office', 0.5, 0.9], ['Business_Male_02', 'office', 0.4, 0.83],
];
if (CAST.some(([f]) => /child|military/i.test(f))) throw new Error('adults in plain clothes only');
const FACES = [4600, 1400, 350] as const, WIDE = 768, HIGH = 512;

type Tree = { root: THREE.Object3D; of: Map<string, THREE.Object3D> };
/** The joints of a file as plain objects. */
function tree(doc: Document): Tree {
  const root = new THREE.Object3D(), of = new Map<string, THREE.Object3D>();
  const grow = (n: ReturnType<ReturnType<Document['getRoot']>['listNodes']>[number], into: THREE.Object3D) => { const o = new THREE.Object3D(); o.name = n.getName(); o.position.fromArray(n.getTranslation()); o.quaternion.fromArray(n.getRotation()); o.scale.fromArray(n.getScale()); into.add(o); of.set(o.name, o); for (const c of n.listChildren()) grow(c, o); };
  for (const n of doc.getRoot().listScenes()[0]!.listChildren()) grow(n, root);
  root.updateMatrixWorld(true); return { root, of };
}
async function clips(who: 'female' | 'male'): Promise<Map<string, Clip>> {
  const doc = await io.read(`apps/web/public/avatars/rocketbox-anims-${who}.glb`), out = new Map<string, Clip>();
  for (const a of doc.getRoot().listAnimations()) {
    const tracks: Clip['tracks'] = []; let seconds = 0;
    for (const c of a.listChannels()) {
      const s = c.getSampler()!, i = s.getInput()!, o = s.getOutput()!, path = c.getTargetPath(), w = o.getElementSize(); if (path !== 'rotation' && path !== 'translation') continue;
      const times = Float32Array.from({ length: i.getCount() }, (_, k) => i.getScalar(k)), values = new Float32Array(o.getCount() * w), e: number[] = []; for (let k = 0; k < o.getCount(); k++) values.set(o.getElement(k, e), k * w);
      seconds = Math.max(seconds, times[times.length - 1]!); tracks.push({ node: c.getTargetNode()!.getName(), path, times, values });
    }
    out.set(a.getName(), { name: a.getName(), tracks, seconds });
  }
  return out;
}
type Made = Omit<Stream, 'at' | 'bytes'> & { data: Uint8Array };
const v = (name: string, data: Uint8Array, count: number, size: number): Made => ({ name, as: 'v', count, size, data: MeshoptEncoder.encodeVertexBuffer(data, count, size) });
const read = (file: string) => io.read(`${from}/${file}.low.glb`);

// ---- What they do -------------------------------------------------------------------------------------------------
const STRIDE = 1.92, MODELS = { female: 'Female_Adult_02', male: 'Male_Adult_07' } as const, streams: Made[] = [], doing: Record<string, unknown> = {}, phone: Record<string, number[]> = {};
for (const who of ['female', 'male'] as const) {
  const t = tree(await read(MODELS[who])), p = new Puppet(t.root, await clips(who)), list = acts(p, STRIDE), total = list.reduce((n, a) => n + a.frames.length, 0);
  // One joint after the other, each through all its frames: neighbours are alike, which packs well.
  const turns = new Int16Array(total * JOINTS.length * 4), hips = new Int16Array(total * 4), about: Record<string, { from: number; frames: number; seconds: number }> = {}; let at = 0;
  for (const a of list) {
    about[a.name] = { from: at, frames: a.frames.length, seconds: +a.seconds.toFixed(4) };
    a.frames.forEach((f, i) => { [f.hip.x, f.hip.y, f.hip.z].forEach((c, k) => { hips[(at + i) * 4 + k] = Math.round(c * 10000); }); });
    JOINTS.forEach((_, j) => { let was = new THREE.Quaternion(); a.frames.forEach((f, i) => { const q = f.turns[j]!.clone(); if (i ? q.dot(was) < 0 : q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); was = q; q.toArray().forEach((c, k) => { turns[(j * total + at + i) * 4 + k] = Math.round(c * 32767); }); }); });
    at += a.frames.length;
  }
  streams.push(v(`${who}/turns`, new Uint8Array(turns.buffer), total * JOINTS.length, 8), v(`${who}/hips`, new Uint8Array(hips.buffer), total, 8));
  doing[who] = { total, acts: about, leg: +(p.rig.home('Bip01 L Thigh').distanceTo(p.rig.home('Bip01 L Calf')) + p.rig.home('Bip01 L Calf').distanceTo(p.rig.home('Bip01 L Foot'))).toFixed(4) };
  // Where the phone lies in the hand that writes.
  p.pose('phone_text', 8); const [l, r] = (['L', 'R'] as const).map((s) => p.rig.at(`Bip01 ${s} Hand`)), s = 'R', hand = p.rig.bone(`Bip01 ${s} Hand`), tips = p.rig.at(`Bip01 ${s} Finger2`), thumb = p.rig.at(`Bip01 ${s} Finger01`), eyes = p.rig.at('Bip01 Head').add(new THREE.Vector3(0, 0.08, 0.1)), mid = tips.clone().add(thumb).multiplyScalar(0.5), look = eyes.sub(mid).normalize(), up = new THREE.Vector3(0, 1, 0).addScaledVector(look, -look.y).normalize();
  phone[who] = new THREE.Matrix4().copy(hand.matrixWorld).invert().multiply(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, look), up, look).setPosition(mid.addScaledVector(up, 0.03).addScaledVector(look, 0.012))).elements.map((e) => +e.toFixed(5));
  console.log(who, total, 'frames; hands while writing', l!.toArray().map((c) => +c.toFixed(2)).join(' '), '|', r!.toArray().map((c) => +c.toFixed(2)).join(' '));
}

// ---- Who they are ------------------------------------------------------------------------------------------------
type Corner = { p: THREE.Vector3; n: THREE.Vector3; uv: [number, number]; j: number[]; w: number[]; kind: number };
type Img = { data: Buffer; w: number; h: number };
const raw = async (b: Uint8Array | null | undefined): Promise<Img | null> => { if (!b) return null; const { data, info } = await sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, w: info.width, h: info.height }; };
const lab = (r: number, g: number, b: number): [number, number, number] => { const f = (c: number) => { c /= 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; }, q = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), [R, G, B] = [f(r), f(g), f(b)], x = q((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = q(0.2126 * R + 0.7152 * G + 0.0722 * B), z = q((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };

/** 0 body, 1 head, 2 hair, 3 other things they carry or wear. */
const kindOf = (m: string) => (/_body$/.test(m) ? 0 : /_head$/.test(m) ? 1 : /_opacity$/.test(m) ? 2 : 3);
async function person(id: number, file: string) {
  const doc = await read(file), t = tree(doc), root = doc.getRoot(), corners: Corner[] = [], hard: number[] = [], soft: number[] = [], prims = root.listNodes().flatMap((n) => (n.getMesh() ? n.getMesh()!.listPrimitives().map((p) => ({ p, skin: n.getSkin()! })) : [])).filter(({ p }) => !/pistol/i.test(p.getMaterial()!.getName()));
  const place = (name: string): number => { let o: THREE.Object3D | null = t.of.get(name) ?? null; while (o) { const s = o.name.replace('Bip01 ', ''), f = /^([LR]) Finger[1-4]/.exec(s), i = (JOINTS as readonly string[]).indexOf(f ? `${f[1]} Finger2` : s); if (i >= 0) return i; o = o.parent; } return 0; };
  // The picture: the body to the left, the head to the right of it, hair and hats below.
  const mats = [...new Set(prims.map(({ p }) => p.getMaterial()!))].sort((a, b) => kindOf(a.getName()) - kindOf(b.getName())), extra = mats.filter((m) => kindOf(m.getName()) > 1), rect = (m: (typeof mats)[number]): [number, number, number, number] => { const k = kindOf(m.getName()); return k === 0 ? [0, 0, 512, 512] : k === 1 ? [512, 0, 256, extra.length ? 256 : 512] : [512, 256 + (extra.indexOf(m) * 256) / extra.length, 256, 256 / extra.length]; };
  const boxes = new Map(mats.map((m) => { const b = [1, 1, 0, 0]; for (const { p } of prims) if (p.getMaterial() === m) { const u = p.getAttribute('TEXCOORD_0')!, e = [0, 0]; for (let i = 0; i < u.getCount(); i++) { u.getElement(i, e); b[0] = Math.min(b[0]!, e[0]!); b[1] = Math.min(b[1]!, e[1]!); b[2] = Math.max(b[2]!, e[0]!); b[3] = Math.max(b[3]!, e[1]!); } } return [m, [Math.max(0, b[0]! - 0.004), Math.max(0, b[1]! - 0.004), Math.min(1, b[2]! + 0.004), Math.min(1, b[3]! + 0.004)]] as const; }));
  for (const { p, skin } of prims) {
    const m = p.getMaterial()!, kind = kindOf(m.getName()), base = corners.length, [x, y, w, h] = rect(m), box = boxes.get(m)!, joints = skin.listJoints(), ibm = skin.getInverseBindMatrices()!, pull = joints.map((j, i) => new THREE.Matrix4().multiplyMatrices(t.of.get(j.getName())!.matrixWorld, new THREE.Matrix4().fromArray(ibm.getElement(i, [])))), to = joints.map((j) => place(j.getName()));
    const [P, N, U, J, W] = ['POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'].map((s) => p.getAttribute(s)!), e: number[] = [];
    for (let i = 0; i < P!.getCount(); i++) {
      const pos = new THREE.Vector3().fromArray(P!.getElement(i, e)), nor = new THREE.Vector3().fromArray(N!.getElement(i, e)), uv = U!.getElement(i, []) as number[], j = J!.getElement(i, []), wt = W!.getElement(i, []), sum = wt.reduce((a, b) => a + b, 0) || 1, at = new THREE.Vector3(), no = new THREE.Vector3(), by = new Map<number, number>();
      j.forEach((q, k) => { const g = wt[k]! / sum; if (!g) return; at.addScaledVector(pos.clone().applyMatrix4(pull[q]!), g); no.addScaledVector(nor.clone().transformDirection(pull[q]!), g); by.set(to[q]!, (by.get(to[q]!) ?? 0) + g); });
      const best = [...by].sort((a, b) => b[1] - a[1]).slice(0, 4), all = best.reduce((a, [, g]) => a + g, 0);
      corners.push({ p: at, n: no.normalize(), uv: [(x + 0.5 + ((uv[0]! - box[0]) / (box[2] - box[0])) * (w - 1)) / WIDE, (y + 0.5 + ((uv[1]! - box[1]) / (box[3] - box[1])) * (h - 1)) / HIGH], j: best.map(([q]) => q), w: best.map(([, g]) => g / all), kind });
    }
    const idx = p.getIndices()!; for (let i = 0; i < idx.getCount(); i++) (kind === 2 ? soft : hard).push(base + idx.getScalar(i));
  }
  // ---- picture
  const colour = Buffer.alloc(WIDE * HIGH * 4), dent = new Float32Array(WIDE * HIGH);
  for (const m of mats) {
    const [x, y, w, h] = rect(m), box = boxes.get(m)!, k = kindOf(m.getName()), base = (await raw(m.getBaseColorTexture()?.getImage()))!, crop = { left: Math.floor(box[0] * base.w), top: Math.floor(box[1] * base.h), width: 0, height: 0 }; crop.width = Math.max(1, Math.min(base.w - crop.left, Math.round((box[2] - box[0]) * base.w))); crop.height = Math.max(1, Math.min(base.h - crop.top, Math.round((box[3] - box[1]) * base.h)));
    const cut = async (img: Uint8Array) => { const meta = await sharp(img).metadata(), s = meta.width / base.w, c = { left: Math.floor(crop.left * s), top: Math.floor(crop.top * s), width: Math.max(1, Math.floor(crop.width * s)), height: Math.max(1, Math.floor(crop.height * s)) }; return sharp(img).ensureAlpha().extract(c).resize(w, h, { fit: 'fill', kernel: 'lanczos3' }).raw().toBuffer(); };
    const c = await cut(m.getBaseColorTexture()!.getImage()!), normal = m.getNormalTexture()?.getImage(), n = normal ? await cut(normal) : null;
    // Hair: the colour runs on under what is see-through, or a dark seam would show.
    if (k === 2) { let [r, g, b, s] = [0, 0, 0, 0]; for (let i = 0; i < c.length; i += 4) if (c[i + 3]! > 200) { r += c[i]!; g += c[i + 1]!; b += c[i + 2]!; s++; } s ||= 1; for (let i = 0; i < c.length; i += 4) { const a = Math.min(1, c[i + 3]! / 90); c[i] = c[i]! * a + (r / s) * (1 - a); c[i + 1] = c[i + 1]! * a + (g / s) * (1 - a); c[i + 2] = c[i + 2]! * a + (b / s) * (1 - a); } }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const s = (j * w + i) * 4, d = (y + j) * WIDE + x + i; c.copy(colour, d * 4, s, s + 4); if (k !== 2) colour[d * 4 + 3] = 255;
      if (n && k !== 2) { const at = (a: number, b: number, q: number) => n[(Math.min(h - 1, Math.max(0, b)) * w + Math.min(w - 1, Math.max(0, a))) * 4 + q]! / 127.5 - 1; dent[d] = (at(i + 1, j, 0) - at(i - 1, j, 0)) * 0.5 - (at(i, j + 1, 1) - at(i, j - 1, 1)) * 0.5; }
    }
  }
  // One jacket carries a mark that looks like a maker's. The other half of the chest covers it.
  if (file === 'Male_Adult_17') for (let y = 246; y < 272; y++) for (let x = 262; x < 304; x++) { const from = y * WIDE + 512 - x, to = y * WIDE + x; colour.copy(colour, to * 4, from * 4, from * 4 + 4); dent[to] = dent[from]!; }
  // And one T-shirt a print of somebody else's drawing: plain cloth over it, from the cloth beside it.
  if (file === 'Male_Adult_09') for (let y = 268; y < 352; y++) for (let x = 222; x < 302; x++) for (let c = 0; c < 3; c++) { const u = (x - 222) / 80, l = colour[(y * WIDE + 214 + (x % 7)) * 4 + c]!, r = colour[(y * WIDE + 303 + (x % 7)) * 4 + c]!; colour[(y * WIDE + x) * 4 + c] = l + (r - l) * u; }
  // Folds and seams of the normal map go into the colour, as shade.
  for (let i = 0; i < dent.length; i++) { const k = Math.min(1.12, Math.max(0.62, 1 + dent[i]! * (i % WIDE < 512 ? 0.75 : 0.35))); for (let c = 0; c < 3; c++) colour[i * 4 + c] = Math.min(255, colour[i * 4 + c]! * k); }
  // Skin on the picture of the body: like the face, or part of a hand.
  const face: [number, number, number][] = [], head = corners.filter((c) => c.kind === 1), topY = Math.max(...head.map((c) => c.p.y)), front = Math.max(...head.filter((c) => c.p.y < topY - 0.09).map((c) => c.p.z));
  for (const c of head) if (c.p.z > front - 0.07 && c.p.y < topY - 0.13 && c.p.y > topY - 0.2) { const d = (Math.floor(c.uv[1] * HIGH) * WIDE + Math.floor(c.uv[0] * WIDE)) * 4; face.push(lab(colour[d]!, colour[d + 1]!, colour[d + 2]!)); }
  const med = (k: number) => { const s = face.map((f) => f[k]!).sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0; }, tone = [med(0), med(1), med(2)], cloth = Buffer.alloc(512 * 512), hands = new Uint8Array(512 * 512);
  for (let i = 0; i < hard.length; i += 3) {
    const q = [hard[i]!, hard[i + 1]!, hard[i + 2]!].map((k) => corners[k]!); if (q[0]!.kind || !q.every((c) => /Hand|Finger/.test(JOINTS[c.j[0]!]!))) continue;
    const xs = q.map((c) => c.uv[0] * WIDE), ys = q.map((c) => c.uv[1] * HIGH); for (let y = Math.max(0, Math.floor(Math.min(...ys)) - 1); y <= Math.min(511, Math.max(...ys) + 1); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs)) - 1); x <= Math.min(511, Math.max(...xs) + 1); x++) hands[y * 512 + x] = 1;
  }
  const palm: [number, number, number][] = []; hands.forEach((h, i) => { if (!h) return; const d = (Math.floor(i / 512) * WIDE + (i % 512)) * 4; palm.push(lab(colour[d]!, colour[d + 1]!, colour[d + 2]!)); });
  const middle = (k: number) => { const q = palm.map((f) => f[k]!).sort((a, b) => a - b); return q[Math.floor(q.length / 2)] ?? tone[k]!; }, tones = [tone, [middle(0), middle(1), middle(2)]];
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const d = (y * WIDE + x) * 4, [L, a, b] = lab(colour[d]!, colour[d + 1]!, colour[d + 2]!), strong = Math.hypot(a, b);
    const far = Math.min(...tones.map(([l, p, q]) => { const like = strong / Math.max(1, Math.hypot(p!, q!)), turn = Math.abs(Math.atan2(b, a) - Math.atan2(q!, p!)); return Math.max((turn - 0.36) / 0.12, (0.5 - like) / 0.12, (like - 1.9) / 0.3, (L - l! - 34) / 8, (l! - 26 - L) / 6); }));
    cloth[y * 512 + x] = hands[y * 512 + x] ? 0 : Math.round(255 * Math.min(1, Math.max(0, far)));
  }
  const mask = await sharp(cloth, { raw: { width: 512, height: 512, channels: 1 } }).median(9).blur(1.2).resize(256, 256).extractChannel(0).raw().toBuffer(), side = Buffer.alloc(1024 * HIGH * 3);
  for (let y = 0; y < HIGH; y++) for (let x = 0; x < 1024; x++) { const d = (y * 1024 + x) * 3; if (x < WIDE) colour.copy(side, d, (y * WIDE + x) * 4, (y * WIDE + x) * 4 + 3); else { const g = y < 256 ? mask[y * 256 + x - WIDE]! : colour[(y * WIDE + 512 + x - WIDE) * 4 + 3]!; side[d] = side[d + 1] = side[d + 2] = g; } }
  const picture = await sharp(side, { raw: { width: 1024, height: HIGH, channels: 3 } }).webp({ quality: 84, smartSubsample: true, effort: 6 }).toBuffer();
  // ---- shape
  const pos = new Float32Array(corners.flatMap((c) => c.p.toArray())), more = new Float32Array(corners.flatMap((c) => [c.n.x, c.n.y, c.n.z, c.uv[0] * 1.5, c.uv[1]]));
  const thin = (list: number[], faces: number, error: number, whole = false) => { if (list.length / 3 <= faces) return new Uint32Array(list); const go = (prune: boolean) => MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(list), pos, 3, more, 5, [0.25, 0.25, 0.25, 0.6, 0.6], null, Math.round(faces) * 3, error, prune ? ['Prune'] : [])[0], a = go(true); return whole && a.length < faces * 3 * 0.7 ? go(false) : a; };
  const share = soft.length / (hard.length + soft.length), levels = FACES.map((f, k) => { const h = thin(soft, f * share * [0.5, 0.42, 0.3][k]!, 1), b = thin(hard, Math.max(f * 0.6, f - (h.length / 3) * 2), 1, true), both = new Uint32Array(b.length + h.length * 2); both.set(b); both.set(h, b.length); for (let i = 0; i < h.length; i += 3) both.set([h[i]!, h[i + 2]!, h[i + 1]!], b.length + h.length + i); return both; });
  // The back of a lock of hair needs its own corners, looking the other way.
  const extraCorners: Corner[] = [], turned = new Map<number, number>(); for (const l of levels) { let i = l.length; while (i >= 3 && corners[l[i - 3]!]!.kind === 2) i -= 3; const start = i + (l.length - i) / 2; for (let k = start; k < l.length; k++) { const c = l[k]!; let q = turned.get(c); if (q === undefined) { q = corners.length + extraCorners.length; turned.set(c, q); extraCorners.push({ ...corners[c]!, n: corners[c]!.n.clone().multiplyScalar(-1) }); } l[k] = q; } }
  const all = [...corners, ...extraCorners], girl = file.includes('Female'), box = new THREE.Box3().setFromPoints(all.map((c) => c.p));
  // The phone, which only shows while they write on it.
  const inHand = new THREE.Matrix4().multiplyMatrices(t.of.get('Bip01 R Hand')!.matrixWorld, new THREE.Matrix4().fromArray(phone[girl ? 'female' : 'male']!)), slab: number[] = [], S = [0.037, 0.075, 0.0045];
  for (let ax = 0; ax < 3; ax++) for (const s of [1, -1]) { const base = all.length; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const c = [0, 0, 0], n = [0, 0, 0]; c[ax] = s * S[ax]!; c[(ax + 1) % 3] = a * S[(ax + 1) % 3]!; c[(ax + 2) % 3] = b * S[(ax + 2) % 3]!; n[ax] = s; all.push({ p: new THREE.Vector3().fromArray(c).applyMatrix4(inHand), n: new THREE.Vector3().fromArray(n).transformDirection(inHand), uv: [0, 0], j: [JOINTS.indexOf('R Hand')], w: [1], kind: ax === 2 && s > 0 ? 5 : 4 }); } slab.push(...(s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((i) => base + i)); }
  const lists = levels.map((l, k) => (k === 2 ? l : new Uint32Array([...l, ...slab]))), min = box.min.clone().subScalar(0.05), size = Math.max(...box.getSize(new THREE.Vector3()).toArray()) + 0.1;
  const [order, count] = MeshoptEncoder.reorderMesh(new Uint32Array(lists.flatMap((l) => [...l])), true, true), out = new Uint8Array(count * 24), view = new DataView(out.buffer);
  all.forEach((c, i) => {
    const to = order[i]!; if (to === undefined || to === 0xffffffff) return; const o = to * 24;
    [c.p.x - min.x, c.p.y - min.y, c.p.z - min.z].forEach((q, k) => { view.setUint16(o + k * 2, Math.min(65535, Math.max(0, Math.round((q / size) * 65535))), true); }); view.setUint16(o + 6, c.kind, true);
    [c.n.x, c.n.y, c.n.z].forEach((q, k) => { view.setInt8(o + 8 + k, Math.round(q * 127)); }); view.setUint16(o + 12, Math.round(c.uv[0] * 65535), true); view.setUint16(o + 14, Math.round(c.uv[1] * 65535), true);
    const w = [0, 1, 2, 3].map((k) => Math.round((c.w[k] ?? 0) * 255)); w[0]! += 255 - w.reduce((a, b) => a + b, 0); for (let k = 0; k < 4; k++) { view.setUint8(o + 16 + k, c.j[k] ?? 0); view.setUint8(o + 20 + k, w[k]!); }
  });
  const file2 = write(null, [v('v', out, count, 24), ...lists.map((l, k): Made => { const i = l.map((q) => order[q]!); return { name: `${k}`, as: 'i', count: i.length, size: 4, data: MeshoptEncoder.encodeIndexBuffer(new Uint8Array(i.buffer), i.length, 4) }; })]);
  await writeFile(`${OUT}/${id}.bin`, file2); await writeFile(`${OUT}/${id}.webp`, picture);
  const counts = lists.map((l) => new Set(l).size), at = JOINTS.map((j) => t.of.get(`Bip01 ${j}`)!), n5 = (e: number) => +e.toFixed(5);
  console.log(id, file, lists.map((l) => l.length / 3).join('/'), 'faces', counts.join('/'), 'corners', (file2.length / 1024).toFixed(0), '+', (picture.length / 1024).toFixed(0), 'KB; high', box.max.y.toFixed(2), 'low', box.min.y.toFixed(3), 'skin', tone.map((x) => x.toFixed(0)).join(' '));
  return { skeleton: girl ? 'female' : 'male', min: min.toArray().map(n5), size: n5(size), corners: counts, faces: lists.map((l) => l.length / 3), high: n5(box.max.y), offsets: at.map((o, i) => (PARENTS[i]! < 0 ? [0, 0, 0] : o.position.toArray().map(n5))), back: at.map((o) => o.matrixWorld.clone().invert().elements.filter((_, i) => i % 4 < 3).map(n5)), leg: n5(at[17]!.position.length() + at[18]!.position.length()) };
}
await mkdir(OUT, { recursive: true });
const keep = `${process.env.TEMP ?? '/tmp'}/city-people.json`, had = (await stat(keep).catch(() => null)) ? (JSON.parse(await readFile(keep, 'utf8')) as Record<string, unknown>) : {};
if (!process.env.ACTS) for (const [id, [file]] of CAST.entries()) if (!only || only.includes(id)) had[file] = await person(id, file);
await writeFile(keep, JSON.stringify(had));
const file = write({ joints: PARENTS, doing, people: CAST.map(([f, role, dye, hem]) => ({ id: f.toLowerCase(), role, dye, hem, ...(had[f] as object) })), picture: [WIDE, HIGH] }, streams);
await writeFile('apps/web/public/city/people.bin', file); console.log('acts', (file.length / 1024).toFixed(0), 'KB');
