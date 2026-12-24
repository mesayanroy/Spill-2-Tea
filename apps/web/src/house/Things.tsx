import { aimSpot, itemById, misplaced, objectById, recipeById, roomAt, spotPrint, toHouse, type FloorSpot, type Item, type ThingKind, type Vec3 } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { live } from '../world';
import { goods, noteCard } from './goods';
import { fridge } from './Moving';
import { dish, giftBox } from './models';

/** Where the nth thing on a surface stands. Shared with the code that decides what you are looking at. */
export function slot(objectId: string, n: number, count: number): Vec3 | null {
  const o = objectById(objectId);
  if (!o || o.surface === undefined) return null;
  const [w, , d] = o.model.size, step = Math.min(0.42, (w - 0.3) / Math.max(1, count));
  return toHouse(o, [(n - (count - 1) / 2) * step, o.surface + 0.002, o.model.kind === 'bed' ? d / 2 - 0.4 : o.model.kind === 'shoe_rack' ? 0.02 : 0]);
}
export type Placed = { id: string; kind: ThingKind; what: string; dirty: boolean; by: string; to: string; at: Vec3; yaw: number; place: string; room: string | null; spot: FloorSpot | null; /** Where on its object, for what is stuck to one. */ local?: Vec3 };
const FRIDGE = objectById('fridge')!;
/** On beds a note lies on the pillow. On fridges and mirrors it is stuck to the front. */
const NOTE_PILLOW: Vec3 = [0.44, 0.69, -0.72];
export function placed(): Placed[] {
  const by = new Map<string, string[]>(), out: Placed[] = [];
  for (const [id, t] of live.things) {
    if (!t.place) continue;
    if (t.spot) { out.push({ id, ...t, spot: t.spot, at: [t.spot.x, t.spot.y, t.spot.z], yaw: t.spot.yaw, room: roomAt(t.spot.x, t.spot.z) }); continue; }
    const o = objectById(t.place);
    if (t.kind === 'note' && o && (o.pin || o.model.kind === 'bed')) {
      const n = out.filter((x) => x.kind === 'note' && x.place === t.place).length, p = o.pin ?? NOTE_PILLOW;
      const local: Vec3 = [p[0] - (n % 3) * 0.13, p[1] - Math.floor(n / 3) * 0.11, p[2]];
      out.push({ id, ...t, at: toHouse(o, local), yaw: o.yaw, room: o.room, local }); continue;
    }
    by.set(t.place, [...(by.get(t.place) ?? []), id]);
  }
  for (const [place, ids] of by) for (const [n, id] of ids.entries()) { const at = slot(place, n, ids.length), t = live.things.get(id)!, o = objectById(place); if (at && o) out.push({ id, ...t, at, yaw: o.yaw, room: o.room }); }
  return out;
}
/** The dish in its own colour, or its remains. */
export const served = (what: string, dirty: boolean): THREE.Group => dish(dirty, recipeById(what)?.colours.done, what === 'lemon_cake' ? 'cake' : what === 'dal' ? 'bowl' : 'plate');
export const standing = (): { item: Item; spot: FloorSpot }[] => [...live.things.values()].flatMap((t) => { const item = itemById(t.what); return t.kind === 'item' && t.spot && item ? [{ item, spot: t.spot }] : []; });

function build(t: Placed): THREE.Object3D {
  if (t.kind === 'dish') return served(t.what, t.dirty);
  if (t.kind === 'note') return noteCard(!objectById(t.place)?.pin);
  const item = itemById(t.what);
  return t.kind === 'item' && item ? goods(item) : giftBox();
}
/** Everything lying about the house, and what you are about to put down. */
export function Things() {
  const group = useRef<THREE.Group>(null), seen = useRef('');
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    if (seen.current !== live.thingsVersion) {
      seen.current = live.thingsVersion;
      g.clear();
      for (const t of placed()) { const m = build(t); m.position.set(...t.at); m.rotation.y = t.yaw; m.userData.room = t.room; if (t.kind === 'note' && t.place === 'fridge') m.userData.door = t.local; g.add(m); }
    }
    for (const m of g.children) {
      m.visible = m.userData.room === null || live.visible.has(m.userData.room);
      if (m.userData.door) { const [x, y, z] = m.userData.door as Vec3, a = fridge.open * 1.5, c = Math.cos(a), s = Math.sin(a), u = x - fridge.hinge, v = z - fridge.back; m.position.set(...toHouse(FRIDGE, [fridge.hinge + u * c + v * s, y, fridge.back - u * s + v * c])); m.rotation.y = FRIDGE.yaw + a; }
    }
  });
  return <><group ref={group} /><Preview /></>;
}

/** What is being carried, if it goes on a floor or a wall, and where it would stand. */
export const aiming = { item: null as Item | null, spot: null as FloorSpot | null, why: null as string | null, turn: 0 };
function Preview() {
  const ref = useRef<THREE.Group>(null), shown = useRef(''), mats = useMemo(() => ({ yes: new THREE.MeshBasicMaterial({ color: '#8fc48a', transparent: true, opacity: 0.4, depthWrite: false }), no: new THREE.MeshBasicMaterial({ color: '#c4455a', transparent: true, opacity: 0.35, depthWrite: false }) }), []);
  useFrame(() => {
    const g = ref.current, t = live.things.get(live.carry.me), item = t?.kind === 'item' ? itemById(t.what) ?? null : null;
    if (!g) return;
    aiming.item = item && item.stands !== 'top' && !live.pair && !live.busy.me ? item : null;
    if (!aiming.item) { g.visible = false; aiming.spot = null; aiming.turn = 0; return; }
    const spot = aimSpot(aiming.item, live.me, live.me.look);
    if (spot && aiming.item.stands === 'floor') spot.yaw += (aiming.turn * Math.PI) / 2;
    aiming.spot = spot; aiming.why = spot ? misplaced(aiming.item, spot, standing()) : null;
    g.visible = !!spot;
    if (!spot) return;
    if (shown.current !== aiming.item.id) { shown.current = aiming.item.id; g.clear(); g.add(goods(aiming.item)); }
    g.position.set(spot.x, spot.y, spot.z); g.rotation.y = spot.yaw;
    const m = aiming.why ? mats.no : mats.yes;
    g.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh) { q.material = m; q.castShadow = false; } });
  });
  return <group ref={ref} visible={false} />;
}

/** Bought furniture can be bumped into, like the rest. */
export function ThingColliders() {
  const [list, setList] = useState<{ item: Item; spot: FloorSpot }[]>([]), seen = useRef('');
  useFrame(() => { if (seen.current !== live.thingsVersion) { seen.current = live.thingsVersion; setList(standing().filter((x) => x.item.stands === 'drive' || (x.item.stands === 'floor' && x.item.shape !== 'rug'))); } });
  return <RigidBody type="fixed" colliders={false}>{list.map(({ item, spot }) => { const f = spotPrint(item, spot); return <CuboidCollider key={`${item.id}${spot.x}${spot.z}${spot.yaw}`} args={[(f.x1 - f.x0) / 2, f.height / 2, (f.z1 - f.z0) / 2]} position={[spot.x, f.height / 2, spot.z]} />; })}</RigidBody>;
}
