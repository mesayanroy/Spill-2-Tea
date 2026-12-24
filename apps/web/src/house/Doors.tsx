import { DOORS, DOOR_HEIGHT, WALLS, type Door } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { live } from '../world';
import { Mesh } from './geometry';
import { M } from './materials';

const T = 0.042; // leaf thickness
const H = DOOR_HEIGHT - 0.003;
const wallOf = (d: Door) => WALLS.find((w) => w.doors.includes(d))!;
const isGlass = (d: Door) => ['glass_door', 'sliding_glass', 'glass_exit_door'].includes(d.kind);
const leaves = (d: Door): number => (['double_door', 'glass_exit_door', 'sliding_glass'].includes(d.kind) || d.width >= 1.6 ? 2 : 1);

type LeafGeo = { solid: THREE.BufferGeometry; glass: THREE.BufferGeometry | null; metal: THREE.BufferGeometry };
const leafCache = new Map<string, LeafGeo>();

/** A leaf from x = 0 (hinge) to x = w, centred on z = 0. */
function leaf(kind: Door['kind'], w: number): LeafGeo {
  const key = `${kind} ${w}`;
  const hit = leafCache.get(key);
  if (hit) return hit;
  const s = new Mesh(), g = new Mesh(), m = new Mesh();
  const box = (q: Mesh, x0: number, y0: number, x1: number, y1: number, t = T) => q.box(x0, y0, -t / 2, x1, y1, t / 2);
  let hasGlass = false;
  if (kind === 'garden_gate') {
    const h = 1.02;
    for (const [a, b] of [[0, 0.05], [w - 0.05, w]] as const) box(m, a, 0.06, b, h, 0.04);
    box(m, 0.05, 0.1, w - 0.05, 0.14, 0.03); box(m, 0.05, h - 0.05, w - 0.05, h, 0.03);
    for (let x = 0.15; x < w - 0.08; x += 0.11) box(m, x, 0.14, x + 0.014, h - 0.05, 0.014);
  } else if (isGlassKind(kind)) {
    const f = 0.075;
    box(s, 0, 0.005, f, H); box(s, w - f, 0.005, w, H); box(s, f, 0.005, w - f, 0.16); box(s, f, H - f, w - f, H);
    if (kind === 'glass_door') box(s, f, 1.0, w - f, 1.045);
    box(g, f, 0.16, w - f, H - f, 0.008);
    hasGlass = true;
  } else {
    box(s, 0, 0.005, w, H, 0.03);
    const f = Math.min(0.11, w * 0.16);
    box(s, 0, 0.005, f, H); box(s, w - f, 0.005, w, H);
    const rails = kind === 'carved_door' ? [0.005, 0.5, 0.95, 1.4, 1.85] : kind === 'front_door' ? [0.005, 0.72, 1.38] : [0.005, 0.95];
    rails.forEach((y, i) => {
      const y1 = y + (i === 0 ? 0.2 : 0.11), next = rails[i + 1] ?? H - 0.12;
      box(s, f, y, w - f, y1);
      box(s, f + 0.05, y1 + 0.05, w - f - 0.05, next - 0.05, T - 0.004); // raised panel
      if (kind === 'carved_door') { // small brass lozenge in the middle of each panel
        const cx = w / 2, cy = (y1 + next) / 2;
        box(m, cx - 0.045, cy - 0.045, cx + 0.045, cy + 0.045, T + 0.012);
      }
    });
    box(s, f, H - 0.12, w - f, H);
  }
  if (kind !== 'garden_gate') { // lever handle on both faces
    const x = w - 0.07, y = 1.0;
    for (const z of [-1, 1]) {
      const a = z * (T / 2), b = z * (T / 2 + 0.045), c = z * (T / 2 + 0.06);
      m.box(x - 0.022, y - 0.09, Math.min(a, a + z * 0.006), x + 0.022, y + 0.09, Math.max(a, a + z * 0.006));
      m.box(x - 0.009, y - 0.009, Math.min(a, b), x + 0.009, y + 0.009, Math.max(a, b));
      m.box(x - 0.12, y - 0.009, Math.min(b, c), x + 0.009, y + 0.009, Math.max(b, c));
    }
  }
  const out = { solid: s.build(), glass: hasGlass ? g.build() : null, metal: m.build() };
  leafCache.set(key, out);
  return out;
}
function isGlassKind(k: Door['kind']) { return k === 'glass_door' || k === 'sliding_glass' || k === 'glass_exit_door'; }

const nearest = (d: Door): { dist: number; side: number } => {
  let best = { dist: 99, side: 1 };
  for (const p of [live.me, live.partner]) {
    if (!p) continue;
    const across = d.axis === 'x' ? p.x - d.wall : p.z - d.wall;
    const along = Math.max(0, Math.abs((d.axis === 'x' ? p.z : p.x) - d.centre) - d.width / 2);
    const dist = Math.hypot(across, along);
    if (dist < best.dist) best = { dist, side: Math.sign(across) || 1 };
  }
  return best;
};

function DoorView({ d }: { d: Door }) {
  const root = useRef<THREE.Group>(null);
  const parts = useRef<(THREE.Group | null)[]>([]);
  const n = leaves(d), w = (d.width - 0.006) / n;
  const geo = useMemo(() => leaf(d.kind, w), [d, w]);
  const thick = wallOf(d).thickness;
  const wood = d.kind === 'front_door' || d.kind === 'carved_door' ? M.walnut : isGlass(d) ? M.trim : M.oak;

  useFrame((_, dt) => {
    const near = nearest(d);
    const open = live.doors.get(d.id) ?? 0;
    // Swing away from whoever is walking up to it, and keep that direction until it is shut again.
    const dir = open !== 0 ? Math.sign(open) : -near.side;
    const target = near.dist < (open !== 0 ? 1.7 : 1.45) ? dir : 0;
    let next = open + Math.sign(target - open) * Math.min(Math.abs(target - open), dt * 2.4);
    if (Math.abs(next) < 1e-3) next = 0;
    live.doors.set(d.id, next);
    if (!root.current) return;
    root.current.visible = [d.a, d.b].some((r) => r !== 'OUT' && live.visible.has(r)) || live.room === null;
    const e = Math.abs(next), k = e * e * (3 - 2 * e);
    parts.current.forEach((g, i) => {
      if (!g) return;
      if (d.kind === 'sliding_glass') g.position.x = i === 0 ? -d.width / 2 + 0.003 : d.width / 2 - 0.003 - k * (w - 0.12);
      else g.rotation.y = (i === 0 ? -1 : 1) * Math.sign(next) * k * 1.62;
    });
  });

  // Local frame: x along the wall, z across it towards the higher coordinate.
  const rot: [number, number, number] = d.axis === 'x' ? [0, -Math.PI / 2, 0] : [0, 0, 0];
  const pos: [number, number, number] = d.axis === 'x' ? [d.wall, 0, d.centre] : [d.centre, 0, d.wall];
  // Turning the frame by -90 degrees points local z at -x, so mirror the swing for walls along z.
  return (
    <group ref={root} position={pos} rotation={rot} scale={d.axis === 'x' ? [1, 1, -1] : [1, 1, 1]}>
      {Array.from({ length: n }, (_, i) => (
        <group key={i} ref={(g) => { parts.current[i] = g; }}
          position={[i === 0 ? -d.width / 2 + 0.003 : d.width / 2 - 0.003, 0, d.kind === 'sliding_glass' ? (i ? 0.03 : -0.03) : thick / 2 - T / 2]}>
          <group scale={i === 0 ? [1, 1, 1] : [-1, 1, 1]}>
            <mesh geometry={geo.solid} material={wood} castShadow receiveShadow />
            {geo.glass && <mesh geometry={geo.glass} material={M.glass} />}
            <mesh geometry={geo.metal} material={d.kind === 'garden_gate' ? M.iron : M.brass} />
          </group>
        </group>
      ))}
    </group>
  );
}

/** Frames and thresholds for every door, as one mesh each. */
function useCasings() {
  return useMemo(() => {
    const frame = new Mesh(), sill = new Mesh();
    for (const d of DOORS) {
      const w = wallOf(d);
      if (w.kind === 'railing') continue;
      const a = d.centre - d.width / 2, b = d.centre + d.width / 2, F = 0.07, half = w.thickness / 2 + 0.018;
      const put = (m: Mesh, u0: number, u1: number, y0: number, y1: number, c0: number, c1: number) =>
        d.axis === 'x' ? m.box(w.at + c0, y0, u0, w.at + c1, y1, u1) : m.box(u0, y0, w.at + c0, u1, y1, w.at + c1);
      // Each side of the wall gets its own flat trim, plus a thin lining inside the opening.
      for (const [c0, c1] of [[w.thickness / 2 - 0.002, half], [-half, -w.thickness / 2 + 0.002]] as const) {
        put(frame, a - F, a + 0.004, 0, DOOR_HEIGHT + F, c0, c1);
        put(frame, b - 0.004, b + F, 0, DOOR_HEIGHT + F, c0, c1);
        put(frame, a + 0.004, b - 0.004, DOOR_HEIGHT - 0.004, DOOR_HEIGHT + F, c0, c1);
      }
      put(sill, a, b, -0.01, 0.006, -w.thickness / 2, w.thickness / 2);
    }
    return { frame: frame.build(), sill: sill.build() };
  }, []);
}

export function Doors() {
  const { frame, sill } = useCasings();
  return (
    <>
      <mesh geometry={frame} material={M.trim} castShadow receiveShadow />
      <mesh geometry={sill} material={M.oak} receiveShadow />
      {DOORS.filter((d) => d.kind !== 'opening').map((d) => <DoorView key={d.id} d={d} />)}
    </>
  );
}
