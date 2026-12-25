import { OBJECTS, ROOMS, type RoomId } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Group } from 'three';
import { live } from '../world';
import { Kit } from './kit';
import { furnish } from './models';

/** All furniture, from the registry. One group per room, shown only when the room can be seen. */
export function Furniture() {
  const rooms = useMemo(() => {
    const kits = new Map<RoomId, Map<string, Kit>>();
    for (const o of OBJECTS) { // big rooms in pieces, so that what is behind you is not drawn
      const cells = kits.get(o.room) ?? new Map<string, Kit>(), [x, z] = ROOMS[o.room][0]!, cell = `${Math.floor((o.at[0] - x) / 8)}/${Math.floor((o.at[2] - z) / 11)}`, k = cells.get(cell) ?? new Kit();
      furnish(k, o); cells.set(cell, k); kits.set(o.room, cells);
    }
    return [...kits].map(([id, cells]) => ({ id, meshes: [...cells.values()].flatMap((k) => k.build(true)) }));
  }, []);
  const refs = useRef(new Map<RoomId, Group>());
  useFrame(() => { for (const [id, g] of refs.current) g.visible = live.visible.has(id); });
  return <>{rooms.map(({ id, meshes }) => (
    <group key={id} ref={(g) => { if (g) refs.current.set(id, g); }}>{meshes.map((m) => <primitive key={m.uuid} object={m} />)}</group>
  ))}</>;
}
