import { BANISTERS, FLIGHTS, SLOPE, STEP, type RectT } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { live } from '../world';
import { Kit } from './kit';
import { M, wallMaterial } from './materials';

const LOW = -2.7;
/** Steps, stringers and banisters of one flight. `y0` is the height of its top edge. */
function flight(k: Kit, r: RectT, along: 'x' | 'z', y0: number, foot: number) {
  const len = along === 'x' ? r[2] - r[0] : r[3] - r[1], wide = along === 'x' ? r[3] - r[1] : r[2] - r[0], n = Math.round(len / STEP);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) * STEP, y = y0 - SLOPE * u - 0.06, h = Math.max(0.05, y - foot); // the middle of a tread lies on the slope people walk on
    const p: [number, number] = along === 'x' ? [r[0] + u, (r[1] + r[3]) / 2] : [(r[0] + r[2]) / 2, r[1] + u];
    const w = wide - 0.02, [x, z] = along === 'x' ? [STEP, w] : [w, STEP];
    k.box(M.trim, x, h, z, [p[0], foot, p[1]], 0);
    k.box(M.oak, x + (along === 'x' ? 0.03 : 0), 0.04, z + (along === 'z' ? 0.03 : 0), [p[0], y, p[1]], 0.006);
  }
}
export function Stairs() {
  const [up, low] = useMemo(() => {
    const make = (level: 'house' | 'gym') => {
      const k = new Kit(), shaft = wallMaterial('#cbbfae');
      for (const f of FLIGHTS) {
        const r = f[level], len = f.along === 'x' ? r[2] - r[0] : r[3] - r[1], top = level === 'house' ? 0 : len * SLOPE;
        flight(k, r, f.along, top, level === 'house' ? LOW : 0);
        // The well the stairs hang in: below the floor of the house, above the ceiling of the gym.
        const [y0, y1] = level === 'house' ? [LOW, -0.001] : [3, 4.6], cx = (r[0] + r[2]) / 2, cz = (r[1] + r[3]) / 2, w = r[2] - r[0], d = r[3] - r[1];
        for (const s of [-1, 1]) { k.box(shaft, 0.02, y1 - y0, d, [cx + s * (w / 2 + 0.009), y0, cz], 0); k.box(shaft, w, y1 - y0, 0.02, [cx, y0, cz + s * (d / 2 + 0.009)], 0); }
        k.box(shaft, w, 0.02, d, [cx, level === 'house' ? LOW - 0.02 : 4.6, cz], 0);
      }
      const mine = BANISTERS.filter((b) => (level === 'house') === (b.z0 < 40));
      for (const b of mine) {
        const x = b.x1 - b.x0 > b.z1 - b.z0, long = x ? b.x1 - b.x0 : b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
        if (level === 'gym') { // a plastered side that follows the stairs, with a rail on top
          const f = FLIGHTS.find((q) => b.x0 >= q.gym[0] - 0.01 && b.x1 <= q.gym[2] + 0.01 && b.z0 >= q.gym[1] - 0.01 && b.z1 <= q.gym[3] + 0.01)!, back = (f.along === 'x') !== x;
          if (back) { k.box(M.trim, x ? long : 0.04, b.y1, x ? 0.04 : long, [cx, 0, cz], 0); continue; }
          const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(long, 0), new THREE.Vector2(long, 0.9), new THREE.Vector2(0, Math.min(2.98, b.y1 + 0.9))]);
          k.put(wallMaterial('#cbbfae'), new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: false }), x ? [b.x0, 0, b.z0] : [b.x0 + 0.045, 0, b.z0], x ? [0, 0, 0] : [0, -Math.PI / 2, 0]);
          k.put(M.oak, new THREE.CylinderGeometry(0.025, 0.025, Math.hypot(long, b.y1), 12), [cx, b.y1 / 2 + 0.92, cz], x ? [0, 0, Math.PI / 2 - Math.atan2(b.y1, long)] : [Math.PI / 2 + Math.atan2(b.y1, long), 0, 0]);
          continue;
        }
        k.box(M.oak, x ? long : 0.06, 0.05, x ? 0.06 : long, [cx, 0.98, cz], 0.02);
        const n = Math.round(long / 0.13);
        for (let i = 0; i <= n; i++) { const u = -long / 2 + 0.03 + ((long - 0.06) * i) / n; k.rod(M.iron, i % 9 ? 0.008 : 0.018, 0.98, [cx + (x ? u : 0), 0, cz + (x ? 0 : u)]); }
      }
      return new THREE.Group().add(...k.build());
    };
    return [make('house'), make('gym')];
  }, []);
  const refs = useRef({ up, low });
  useFrame(() => {
    refs.current.up.visible = live.visible.has('stairs_w') || live.visible.has('stairs_e');
    refs.current.low.visible = live.visible.has('gym');
  });
  return <><primitive object={up} /><primitive object={low} /></>;
}
