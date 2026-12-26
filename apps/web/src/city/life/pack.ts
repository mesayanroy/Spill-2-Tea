import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/**
 * Our own small file for baked shapes: a list of what is in it as JSON, then the numbers, packed by meshoptimizer.
 * `v` are corners of `size` bytes, `i` are faces.
 */
export type Stream = { name: string; as: 'v' | 'i'; count: number; size: number; at: number; bytes: number };
export type Pack<T> = { about: T; get(name: string): Uint8Array };
const MAGIC = 0x4c543253; // S2TL

export function write(about: unknown, streams: (Omit<Stream, 'at' | 'bytes'> & { data: Uint8Array })[]): Uint8Array {
  let at = 0;
  const list = streams.map(({ data, ...s }) => { const one = { ...s, at, bytes: data.length }; at += Math.ceil(data.length / 4) * 4; return one; }), head = new TextEncoder().encode(JSON.stringify({ about, list })), start = 8 + Math.ceil(head.length / 4) * 4, out = new Uint8Array(start + at), view = new DataView(out.buffer);
  view.setUint32(0, MAGIC, true); view.setUint32(4, head.length, true); out.set(head, 8);
  streams.forEach((s, i) => { out.set(s.data, start + list[i]!.at); });
  return out;
}
export async function read<T>(url: string): Promise<Pack<T>> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const [file] = await Promise.all([r.arrayBuffer(), MeshoptDecoder.ready]), view = new DataView(file);
  if (file.byteLength < 8 || view.getUint32(0, true) !== MAGIC) throw new Error(`not one of our files: ${url}`);
  const size = view.getUint32(4, true), { about, list } = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 8, size))) as { about: T; list: Stream[] }, start = 8 + Math.ceil(size / 4) * 4;
  return {
    about,
    get(name) {
      const s = list.find((l) => l.name === name);
      if (!s) throw new Error(`no ${name} in ${url}`);
      const out = new Uint8Array(s.count * s.size), from = new Uint8Array(file, start + s.at, s.bytes);
      if (s.count) { if (s.as === 'v') MeshoptDecoder.decodeVertexBuffer(out, s.count, s.size, from); else MeshoptDecoder.decodeIndexBuffer(out, s.count, s.size, from); }
      return out;
    },
  };
}
