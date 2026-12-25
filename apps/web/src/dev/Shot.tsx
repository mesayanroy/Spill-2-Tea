import { goods } from '../house/goods';
import { HOUR_OF, type Tod, ITEMS, AVATARS, LOOK_START, type Look, HOUSE_SIZE, ROOMS, rectArea, type RoomId } from '@s2t/shared';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useState } from 'react';
import type { PerspectiveCamera } from 'three';
import { useBody } from '../avatar/useBody';
import { GymMoves } from '../house/GymMoves';
import { House } from '../house/House';
import { Sky } from '../house/Sky';
import { Effects } from '../scene/Effects';
import { live } from '../world';

/**
 * Fixed camera for screenshots. window.shotReady counts up once each picture has settled,
 * and window.shoot(query) moves to another view without loading the house again.
 * /dev/shot?room=main_kitchen&view=2&time=golden
 * /dev/shot?room=living_room&view=avatar&who=Female_Adult_01,Male_Adult_08&speed=1.3
 * /dev/shot?view=top   /dev/shot?at=x,y,z&to=x,y,z
 */
let q = new URLSearchParams(location.search);
const nums = (k: string) => q.get(k)?.split(',').map(Number) as [number, number, number] | undefined;

function aim(): { at: [number, number, number]; to: [number, number, number] } {
  const at = nums('at'), to = nums('to'), room = (q.get('room') ?? 'entry') as RoomId, view = q.get('view') ?? '1';
  if (at && to) return { at, to };
  if (view === 'top') return { at: [HOUSE_SIZE.x / 2, 34, HOUSE_SIZE.z / 2 + 0.01], to: [HOUSE_SIZE.x / 2, 0, HOUSE_SIZE.z / 2] };
  const r = [...ROOMS[room]].sort((a, b) => rectArea(b) - rectArea(a))[0]!, m = 0.45;
  const [cx, cz] = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
  if (view === 'avatar' || view === 'face') {
    const d = view === 'face' ? 0.75 : 2.6, y = view === 'face' ? 1.58 : 1.25;
    return { at: [cx, y, cz + d], to: [cx, view === 'face' ? 1.58 : 0.92, cz] };
  }
  return view === '2'
    ? { at: [r[2] - m, 1.62, r[3] - m], to: [r[0] + 0.6, 0.95, r[1] + 0.6] }
    : { at: [r[0] + m, 1.62, r[1] + m], to: [r[2] - 0.6, 0.95, r[3] - 0.6] };
}

const settle = { frames: 0, bodies: 0, wanted: 0, done: 0 };

function Rig({ query }: { query: string }) {
  const { gl } = useThree();
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  useEffect(() => {
    const { at, to } = aim(), view = q.get('view');
    camera.fov = view === 'face' ? 32 : 68;
    camera.near = Number(q.get('near') ?? 0.06);
    camera.updateProjectionMatrix();
    camera.position.set(...at);
    camera.lookAt(...to);
    live.partner = q.has('open') ? { x: at[0], y: 0, z: at[2], yaw: 0, look: 0, pitch: 0, speed: 0 } : null;
    settle.frames = 0;
  }, [camera, query]);
  useFrame(({ scene }) => {
    const ready = !!scene.environment && live.sky.ready && settle.bodies >= settle.wanted;
    settle.frames = ready ? settle.frames + 1 : 0;
    if (settle.frames === 45) { // long enough for lamps to fade up and doors to swing
      settle.done++;
      Object.assign(window, { shotReady: settle.done, shotInfo: { calls: gl.info.render.calls, tris: gl.info.render.triangles, rooms: [...live.visible].length } });
    }
    gl.info.reset();
  }, -10);
  return null;
}

/** Everything from the shop that stands the same way, in rows on the floor of the ball room. */
function Goods({ how }: { how: string }) {
  const [step, row] = how === 'top' ? [0.36, 10] : how === 'floor' ? [2.1, 5] : how === 'wall' ? [1.35, 4] : [4, 1];
  return <>{ITEMS.filter((i) => i.stands === how).map((i, n) => <primitive key={i.id} object={goods(i)} position={[16.5 + ((n % row) - (row - 1) / 2) * step, how === 'wall' ? 0.8 + Math.floor(n / row) * 1.1 : 0.001, 18.6 - Math.floor(n / row) * (how === 'wall' ? 0 : step)]} />)}</>;
}

function Person({ id, x, z, yaw, own }: { id: string; x: number; z: number; yaw: number; own?: boolean }) {
  const body = useBody(id, !!own);
  useEffect(() => { if (!body) return; settle.bodies++; return () => { settle.bodies--; }; }, [body]);
  const wear = q.get('wear');
  useEffect(() => { if (body) body.wear(wear ? { ...LOOK_START, ...(JSON.parse(wear) as Partial<Look>) } : LOOK_START); }, [body, wear]);
  const speed = Number(q.get('speed') ?? 0), pitch = Number(q.get('pitch') ?? 0), turn = Number(q.get('turn') ?? 0), talk = Number(q.get('talk') ?? 0);
  useFrame((_, dt) => {
    if (!body) return;
    body.update(Math.min(dt, 0.05), { x, z, yaw, look: yaw + turn, pitch, speed, talk });
  }, -2);
  return body ? <primitive object={body.root} /> : null;
}

/** `time` is an hour, or dawn, day, golden or night. `rain` goes from 0 to 1. */
const sky = () => { const t = q.get('time') ?? 'golden'; live.forced.hour = t in HOUR_OF ? HOUR_OF[t as Tod] : Number(t); live.forced.rain = Number(q.get('rain') ?? 0); };

export default function Shot() {
  const [query, setQuery] = useState(location.search);
  useEffect(() => {
    live.me.x = -99;
    Object.assign(window, { shoot: (next: string) => { q = new URLSearchParams(next); sky(); setQuery(next); } });
    sky();
  }, []);
  const view = q.get('view') ?? '1', { to } = aim(), top = view === 'top';
  const who = (q.get('who') ?? (view === 'avatar' || view === 'face' ? AVATARS[0]!.id : '')).split(',').filter(Boolean);
  const gap = view === 'face' ? 0.42 : 0.85;
  settle.wanted = who.length;
  return (
    <Canvas key={top ? 'top' : 'house'} shadows="percentage" dpr={1} gl={{ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
      camera={{ fov: 68, near: 0.06, far: 220 }} onCreated={({ gl }) => {
        gl.info.autoReset = false;
        const x = gl.getContext(), e = x.getExtension('WEBGL_debug_renderer_info');
        Object.assign(window, { gpu: e ? x.getParameter(e.UNMASKED_RENDERER_WEBGL) as string : 'unknown' });
      }}>
      <Suspense fallback={null}>
        {top ? <TopView /> : <><House all={q.has('all')} /><GymMoves /></>}
        {q.get('goods') && <Goods how={q.get('goods')!} />}
        {who.map((id, i) => <Person key={id} id={id} x={to[0] + (i - (who.length - 1) / 2) * gap} z={to[2]} yaw={Number(q.get('yaw') ?? 0)} />)}
        <Rig query={query} />
        <Sky />
        {!top && !q.has('plain') && <Effects />}
      </Suspense>
    </Canvas>
  );
}

/** Plan view with the roof and ceilings off. */
function TopView() {
  useFrame(({ scene }) => {
    scene.traverse((o) => {
      const m = (o as { material?: { name?: string } }).material;
      if (o.name === 'ceiling' || o.name === 'roof' || m?.name === 'glass' || m?.name === 'lamp') o.visible = false;
    });
  });
  return <House all />;
}
