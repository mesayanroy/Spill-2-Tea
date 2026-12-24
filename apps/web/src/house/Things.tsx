import { objectById, toHouse, type Vec3 } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { live } from '../world';
import { dish, giftBox } from './models';

/** Where the nth thing on a surface stands. Shared with the code that decides what you are looking at. */
export function slot(objectId: string, n: number, count: number): Vec3 | null {
  const o = objectById(objectId);
  if (!o || o.surface === undefined) return null;
  const [w, , d] = o.model.size, step = Math.min(0.42, (w - 0.3) / Math.max(1, count));
  return toHouse(o, [(n - (count - 1) / 2) * step, o.surface, o.model.kind === 'bed' ? d / 2 - 0.4 : 0]);
}
export function placed(): { id: string; kind: 'gift' | 'dish'; dirty: boolean; to: string; at: Vec3; place: string }[] {
  const by = new Map<string, string[]>();
  for (const [id, t] of live.things) if (t.place) by.set(t.place, [...(by.get(t.place) ?? []), id]);
  return [...by].flatMap(([place, ids]) => ids.flatMap((id, n) => { const at = slot(place, n, ids.length), t = live.things.get(id)!; return at ? [{ id, kind: t.kind, dirty: t.dirty, to: t.to, at, place }] : []; }));
}

/** Gifts and dishes standing about the house. */
export function Things() {
  const group = useRef<THREE.Group>(null), seen = useRef('');
  const make = useMemo(() => ({ gift: () => giftBox(), dish: () => dish(false), dirty: () => dish(true) }), []);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    if (seen.current !== live.thingsVersion) {
      seen.current = live.thingsVersion;
      g.clear();
      for (const t of placed()) { const m = make[t.dirty ? 'dirty' : t.kind](); m.position.set(...t.at); m.userData.room = objectById(t.place)!.room; g.add(m); }
    }
    for (const m of g.children) m.visible = live.visible.has(m.userData.room);
  });
  return <group ref={group} />;
}
