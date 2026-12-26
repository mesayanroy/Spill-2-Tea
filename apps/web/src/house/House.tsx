import {
  OBJECTS, OPEN_ROOMS, ROOMS, ROOM_IDS, ROOM_INFO, ceilingHeight, rectArea, roomAt, roomCentre,
  roomsFromOutside, visibleRooms, type RoomId,
} from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { QUALITY } from '../quality';
import { useStore } from '../store';
import { live } from '../world';
import { Blankets } from './Blanket';
import { Clocks } from './Clocks';
import { Doors } from './Doors';
import { gardenShapes } from './garden';
import { Furniture } from './Furniture';
import { buildHouse } from './geometry';
import { M, floorMaterial, lampGlass, wallMaterial } from './materials';
import { Mirrors } from './Mirrors';
import { Stairs } from './Stairs';
import { Switched } from './Switched';
import { Windows } from './Windows';

let built: ReturnType<typeof buildHouse> | null = null;
const house = () => (built ??= buildHouse());
const outsideRooms = roomsFromOutside();

/** Each frame: which room am I in, and which rooms can I see through open doors. */
function Visibility({ all }: { all?: boolean }) {
  useFrame(({ camera, size }) => {
    const { x, z } = camera.position;
    live.room = roomAt(x, z);
    if (all) { for (const r of ROOM_IDS) live.visible.add(r); return; }
    if (!live.room) { live.visible = new Set(outsideRooms); return; }
    const d = camera.getWorldDirection(new THREE.Vector3());
    const vfov = ((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360;
    // Looking up or down widens the view across the floor.
    const half = Math.atan(Math.tan(vfov) * (size.width / size.height)) / Math.max(0.35, Math.hypot(d.x, d.z)) + 0.06;
    live.visible = visibleRooms(live.room, x, z, Math.atan2(d.x, d.z), half, (q) => Math.abs(live.doors.get(q.id) ?? 0) > 0.01);
    for (const r of OPEN_ROOMS) live.visible.add(r); // cheap, and seen through windows
  }, -1);
  return null;
}

function RoomShell({ id }: { id: RoomId }) {
  const ref = useRef<THREE.Group>(null);
  const g = house().rooms[id]!, info = ROOM_INFO[id];
  useFrame(() => { if (ref.current) ref.current.visible = live.visible.has(id); });
  return (
    <group ref={ref} name={id}>
      <mesh geometry={g.walls} material={wallMaterial(info.wall)} castShadow receiveShadow />
      <mesh geometry={g.base} material={M.trim} receiveShadow />
      <mesh geometry={g.floor} material={floorMaterial(info.floor, info.floorScale, info.floorTint)} receiveShadow />
      <mesh name="ceiling" geometry={g.ceiling} material={M.ceiling} castShadow receiveShadow />
      <Pendants id={id} />
    </group>
  );
}

function lampSpots(id: RoomId): [number, number][] {
  const r = [...ROOMS[id]].sort((p, q) => rectArea(q) - rectArea(p))[0]!;
  const w = r[2] - r[0], d = r[3] - r[1], [cx, cz] = roomCentre(id);
  if (id === 'living_room') return [[20, 9.7], [24.2, 7.7], [28.2, 9.7]];
  if (id === 'indoor_games') return [[24.4, 0.7], [32.4, 0.7]]; // out of the way of the balls
  if (w > 7) return [[r[0] + w * 0.27, cz], [r[0] + w * 0.73, cz]];
  if (d > 6) return [[cx, r[1] + d * 0.27], [cx, r[1] + d * 0.73]];
  return [[cx, cz]];
}

const globe = new THREE.SphereGeometry(0.13, 28, 18), rod = new THREE.CylinderGeometry(0.006, 0.006, 1, 6), cap = new THREE.CylinderGeometry(0.05, 0.06, 0.03, 20);
/** All pendants of a room as two meshes: glass and brass. */
function Pendants({ id }: { id: RoomId }) {
  const [glass, brass] = useMemo(() => {
    const g: THREE.BufferGeometry[] = [], b: THREE.BufferGeometry[] = [], top = ceilingHeight(id);
    for (const [x, z] of lampSpots(id)) {
      const y = id === 'indoor_games' ? top - 0.17 : Math.max(2.42, top - 1.1), len = top - y - 0.12;
      g.push(globe.clone().translate(x, y, z));
      b.push(cap.clone().translate(x, y + 0.13, z), cap.clone().translate(x, top - 0.015, z), rod.clone().scale(1, len, 1).translate(x, y + 0.12 + len / 2, z));
    }
    return [mergeGeometries(g), mergeGeometries(b)];
  }, [id]);
  return <><mesh geometry={glass} material={lampGlass(`light_${id}`)} /><mesh geometry={brass} material={M.brass} /></>;
}

const LAMPS = 5;
/** A fixed pool of lights handed to the nearest visible rooms, so the shaders never recompile while walking. */
function RoomLights() {
  const refs = useRef<(THREE.PointLight | null)[]>([]);
  const quality = useStore((s) => s.quality), ready = useStore((s) => s.ready), { shadowEvery } = QUALITY[quality];
  // Every shader depends on how many lamps cast shadows. Changing that while playing would freeze the picture for
  // seconds, so it is settled when the door opens. A later change of quality moves everything else.
  const [WITH_SHADOW, settle] = useState(QUALITY[quality].lampShadows);
  if (!ready && WITH_SHADOW !== QUALITY[quality].lampShadows) settle(QUALITY[quality].lampShadows);
  const frame = useRef(0);
  const spots = useMemo(() => ROOM_IDS.filter((r) => !OPEN_ROOMS.has(r)).flatMap((id) => {
    const s = lampSpots(id);
    const area = ROOMS[id].reduce((t, r) => t + rectArea(r), 0) / s.length;
    return s.map(([x, z]) => ({ id, x, z, y: ceilingHeight(id) - 0.75, area, by: `light_${id}` }));
  }).concat(OBJECTS.filter((o) => o.power && ['lamp', 'nightstand'].includes(o.model.kind)).map((o) => ({ id: o.room, x: o.at[0], z: o.at[2], y: o.model.kind === 'lamp' ? 1.42 : 0.82, area: 3, by: o.id }))), []);
  const warm = useMemo(() => new THREE.Color('#ffc98a'), []), cool = useMemo(() => new THREE.Color('#fff1de'), []);
  useFrame(({ camera }, dt) => {
    const power = live.sky.dusk;
    const picks = spots.filter((s) => live.visible.has(s.id) && live.on.get(s.by))
      .map((s) => ({ s, d: Math.hypot(s.x - camera.position.x, s.z - camera.position.z) - (s.id === live.room ? 20 : 0) }))
      .sort((a, b) => a.d - b.d).slice(0, LAMPS).map((p) => p.s);
    // The two shadow-casting lamps belong to the two nearest spots: hand them over when that changes.
    const near = picks.slice(0, WITH_SHADOW);
    refs.current.forEach((l, i) => {
      const spot = l?.userData.spot as (typeof spots)[number] | undefined;
      if (l && spot && i >= WITH_SHADOW && near.includes(spot)) {
        const j = refs.current.findIndex((o, n) => n < WITH_SHADOW && !!o && !near.includes(o.userData.spot));
        const other = refs.current[j];
        if (!other) return;
        const keep = { spot: other.userData.spot, pos: other.position.clone(), power: other.intensity, dist: other.distance };
        other.userData.spot = spot; other.position.copy(l.position); other.intensity = l.intensity; other.distance = l.distance;
        l.userData.spot = keep.spot; l.position.copy(keep.pos); l.intensity = keep.power; l.distance = keep.dist;
      }
    });
    const free = refs.current.filter((l): l is THREE.PointLight => !!l && !picks.some((s) => l.userData.spot === s));
    for (const s of picks) if (!refs.current.some((l) => l?.userData.spot === s)) {
      const l = free.shift();
      if (!l) continue;
      l.userData.spot = s; l.position.set(s.x, s.y, s.z); l.intensity = 0;
      l.distance = Math.sqrt(s.area) * 1.6 + 3;
    }
    const redraw = ++frame.current % shadowEvery === 0;
    for (const l of refs.current) {
      if (!l) continue;
      if (l.castShadow) { l.shadow.autoUpdate = false; if (redraw) l.shadow.needsUpdate = true; }
      const s = l.userData.spot as (typeof spots)[number] | undefined;
      const on = s && picks.includes(s) ? power * (5 + s.area * 0.42) : 0;
      l.color.copy(cool).lerp(warm, THREE.MathUtils.clamp((power - 0.4) / 0.35, 0, 1));
      l.intensity += (on - l.intensity) * Math.min(1, dt * 9);
    }
  });
  return <>{Array.from({ length: LAMPS }, (_, i) => (
    <pointLight key={`${i}/${WITH_SHADOW}`} ref={(l) => { refs.current[i] = l; }} intensity={0} decay={1.7} castShadow={i < WITH_SHADOW}
      shadow-mapSize={[512, 512]} shadow-bias={-0.002} shadow-normalBias={0.04} shadow-radius={5} shadow-camera-near={0.25} />
  ))}</>;
}

/** Balcony decks, railings, garden and boundary wall. */
function Garden() {
  const g = useMemo(() => gardenShapes(), []);
  return (
    <>
      <mesh geometry={g.rail} material={M.iron} castShadow />
      <mesh geometry={g.top} material={M.oak} castShadow />
      <mesh geometry={g.wall} material={M.outside} castShadow receiveShadow />
      <mesh geometry={g.cope} material={M.roof} />
      <mesh geometry={g.path} material={floorMaterial('marble_01', 2.4, '#f3e7d6')} receiveShadow />
      <mesh geometry={g.grass} material={M.grass} receiveShadow />
      {Object.entries(house().decks).map(([id, geo]) => {
        const i = ROOM_INFO[id as RoomId];
        return <mesh key={id} geometry={geo} material={floorMaterial(i.floor, i.floorScale, i.floorTint)} receiveShadow />;
      })}
    </>
  );
}

export function House({ all }: { all?: boolean }) {
  const h = house();
  return (
    <group>
      <Visibility all={all} />
      {ROOM_IDS.filter((r) => !OPEN_ROOMS.has(r)).map((id) => <RoomShell key={id} id={id} />)}
      <mesh geometry={h.outside} material={M.outside} castShadow receiveShadow />
      <mesh name="roof" geometry={h.roof} material={M.roof} castShadow receiveShadow />
      <Furniture />
      <Switched />
      <Clocks />
      <Mirrors />
      <Stairs />
      <Blankets />
      <Doors />
      <Windows />
      <Garden />
      <RoomLights />
    </group>
  );
}
