import { OBJECTS, type RoomId } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Group } from 'three';
import { live } from '../world';
import { Kit } from './kit';
import { furnish } from './models';

/** All furniture, from the registry. One group per room, shown only when the room can be seen. */
export function Furniture() {
  const rooms = useMemo(() => {
    const kits = new Map<RoomId, Kit>();
    for (const o of OBJECTS) { const k = kits.get(o.room) ?? new Kit(); furnish(k, o); kits.set(o.room, k); }
    return [...kits].map(([id, k]) => ({ id, meshes: k.build() }));
  }, []);
  const refs = useRef(new Map<RoomId, Group>());
  useFrame(() => { for (const [id, g] of refs.current) g.visible = live.visible.has(id); });
  return <>{rooms.map(({ id, meshes }) => (
    <group key={id} ref={(g) => { if (g) refs.current.set(id, g); }}>{meshes.map((m) => <primitive key={m.uuid} object={m} />)}</group>
  ))}</>;
}
