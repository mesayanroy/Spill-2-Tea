import { AVATARS, OBJECTS, PAIRS, POSES, type PairId, type PairPose, type PairView, type Side, type Vec3 } from '@s2t/shared';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { PerspectiveCamera } from 'three';
import { join, part, type Spot } from '../avatar/moment';
import { useBody } from '../avatar/useBody';
import { placeEye } from '../avatar/eye';
import { Blanket } from '../house/Blanket';
import { Kit } from '../house/kit';
import { furnish } from '../house/models';
import { Sky } from '../house/Sky';
import { fabric } from '../house/materials';

/**
 * Both bodies in one pose, with a slider for every number. Changes live here until "copy JSON" is pasted into poses.json.
 * /dev/pose?pose=hug&a=Female_Adult_08&b=Male_Adult_08&cam=side&t=3&still
 */
type View = 'side' | 'front' | 'back' | 'top' | 'close' | 'legs' | 'a' | 'b';
const VIEWS: View[] = ['side', 'front', 'back', 'top', 'close', 'legs', 'a', 'b'];
let q = new URLSearchParams(location.search);
const lab = { frames: 0, done: 0 };

function furnitureFor(id: PairId) {
  const kind = PAIRS[id].where;
  return OBJECTS.find((o) => o.id === (kind === 'sofa' ? 'sofa_main' : kind === 'bed' ? 'main_bed' : ''));
}

function Scene({ id, a, b, cam, time, version }: { id: PairId; a: string; b: string; cam: View; time: number | null; version: number }) {
  const [A, B] = [useBody(a, cam === 'a'), useBody(b, cam === 'b')], camera = useThree((s) => s.camera) as PerspectiveCamera;
  const clock = useRef(0), pose = POSES[id]!;
  const thing = furnitureFor(id);
  const meshes = useMemo(() => { if (!thing) return []; const k = new Kit(); furnish(k, { ...thing, at: [0, 0, 0], yaw: 0 }); return k.build(); }, [thing]);
  const blanket = useMemo(() => (thing?.model.kind === 'bed' && !q.has('bare') ? new Blanket({ ...thing, at: [0, 0, 0], yaw: 0 }) : null), [thing]);
  const pair: PairView = { id: 'lab', action: id, a: 'a', b: 'b', object: thing?.id ?? '', x: 0, z: 0, yaw: 0, askedAt: 0, startAt: 1500, stopAt: 0 };
  useEffect(() => { clock.current = 0; lab.frames = 0; }, [id, a, b, cam, time, version]);
  useFrame(({ scene }, raw) => {
    if (!A || !B) return;
    const dt = Math.min(raw, 0.05);
    clock.current += dt;
    const now = time === null ? 1500 + ((clock.current * 1000) % 60_000) : Math.min(time * 1000, clock.current * 4000), low = !!thing;
    const from: Record<Side, Spot> = { a: { x: 0, z: low ? 1.2 : -0.7, yaw: low ? Math.PI : 0 }, b: { x: low ? 0.6 : 0, z: low ? 1.2 : 0.7, yaw: Math.PI } };
    const leader = id === 'hold_hands' ? { x: 0, y: 0, z: 0, yaw: 0, look: 0, pitch: 0, speed: Number(q.get('speed') ?? 0) } : null;
    const fast = time === null ? 1 : 4; // reach the asked moment quickly, then hold it
    for (const [body, side] of [[A, 'a'], [B, 'b']] as const) { const p = part(pair, side, from[side], now, leader); body.update(dt * (lab.frames < 90 ? fast : 1), { ...p, look: p.yaw, pitch: 0, talk: 0 }); }
    join(pair, A, B, now, leader);
    blanket?.update(dt, [A, B]);
    if (cam === 'a' || cam === 'b') placeEye(camera, cam === 'a' ? A : B, pose[cam], { yaw: 0, pitch: Number(q.get('pitch') ?? 0) }, 1);
    else {
      const y = low ? 0.75 : 1.15, far = low ? 2.6 : 2.3;
      camera.fov = cam === 'close' || cam === 'legs' ? 30 : 45; camera.near = 0.05; camera.updateProjectionMatrix();
      camera.position.set(...({ side: [far, y + 0.5, 0.05], front: [0, y + 0.55, low ? far : far + 0.2], back: [-far * 0.8, y + 0.6, -far * 0.6], top: [0.01, low ? 3.3 : 3.9, 0], legs: [0.5, 0.75, 2.4], close: low ? [1.1, 1.7, 1.2] : [1.7, 1.75, 0.35] } as Record<string, Vec3>)[cam]!);
      if (cam === 'legs') camera.lookAt(0, 0.35, 0.3);
      else camera.lookAt(0, cam === 'close' ? (low ? 0.8 : 1.42) : y - 0.2, cam === 'close' && low ? -0.3 : 0);
    }
    lab.frames = scene.environment ? lab.frames + 1 : 0;
    if (lab.frames === 110) Object.assign(window, { shotReady: ++lab.done, bodies: { a: A, b: B } });
  });
  const ground = useMemo(() => fabric('#c8b79c'), []);
  return (
    <>
      {A && <primitive object={A.root} />}{B && <primitive object={B.root} />}
      {meshes.map((m) => <primitive key={m.uuid} object={m} />)}
      {blanket && <primitive object={blanket.mesh} />}
      <mesh rotation-x={-Math.PI / 2} receiveShadow material={ground}><circleGeometry args={[6, 48]} /></mesh>
    </>
  );
}

/** One slider for each number in the pose, found by walking through it. */
function Numbers({ value, path, onChange }: { value: unknown; path: string; onChange: () => void }) {
  if (Array.isArray(value) && value.every((x) => typeof x === 'number')) {
    const angle = /spine|neck|head/.test(path), span = angle ? 60 : /elbow|fingers|palm/.test(path) ? 1 : 0.6;
    return <div className="row"><b>{path}</b>{value.map((x: number, i) => (
      <label key={i}><input type="range" min={/\.at$/.test(path) && i === 1 ? 0 : /offset/.test(path) && i === 1 ? -0.6 : -span} max={/offset/.test(path) && i === 1 ? 2 : span} step={angle ? 1 : 0.005} value={x} onChange={(e) => { value[i] = Number(e.target.value); onChange(); }} /><i>{x}</i></label>))}</div>;
  }
  if (value && typeof value === 'object') return <>{Object.entries(value).map(([k, v]) => {
    if (typeof v !== 'number') return <Numbers key={k} value={v} path={path ? `${path}.${k}` : k} onChange={onChange} />;
    const o = value as Record<string, number>;
    const max = /yaw/.test(k) ? 3.142 : /lying|knee|hip/.test(k) ? 90 : /turn/.test(k) ? 40 : 1;
    return <div className="row" key={k}><b>{path}.{k}</b><label><input type="range" min={/yaw|lying/.test(k) ? -max : 0} max={max} step={max > 5 ? 1 : 0.01} value={v} onChange={(e) => { o[k] = Number(e.target.value); onChange(); }} /><i>{v}</i></label></div>;
  })}</>;
  return null;
}

export default function PoseLab() {
  const [query, setQuery] = useState(location.search), [version, touch] = useReducer((n: number) => n + 1, 0);
  useEffect(() => { Object.assign(window, { shoot: (next: string) => { q = new URLSearchParams(next); setQuery(next); } }); }, []);
  const p = new URLSearchParams(query), id = (p.get('pose') ?? 'hug') as PairId, a = p.get('a') ?? 'Female_Adult_08', b = p.get('b') ?? 'Male_Adult_08', cam = (p.get('cam') ?? 'side') as View;
  const go = (k: string, v: string) => { p.set(k, v); q = new URLSearchParams(p); history.replaceState(null, '', `?${p}`); setQuery(`?${p}`); };
  const pose: PairPose = POSES[id]!;
  return (
    <div className="lab">
      <Canvas shadows="percentage" dpr={1} gl={{ antialias: true, preserveDrawingBuffer: true }} camera={{ fov: 45, near: 0.05, far: 60 }}>
        <Suspense fallback={null}>
          <Scene id={id} a={a} b={b} cam={cam} time={p.has('t') ? Number(p.get('t')) : null} version={version} />
          <Sky />
        </Suspense>
      </Canvas>
      {!p.has('still') && (
        <aside>
          <select value={id} onChange={(e) => { go('pose', e.target.value); }}>{Object.keys(POSES).map((k) => <option key={k}>{k}</option>)}</select>
          {(['a', 'b'] as const).map((s) => <select key={s} value={s === 'a' ? a : b} onChange={(e) => { go(s, e.target.value); }}>{AVATARS.map((x) => <option key={x.id}>{x.id}</option>)}</select>)}
          <div>{VIEWS.map((v) => <button key={v} className={v === cam ? 'primary' : ''} onClick={() => { go('cam', v); }}>{v}</button>)}</div>
          <button onClick={() => void navigator.clipboard.writeText(JSON.stringify(pose, null, 2))}>Copy JSON</button>
          <Numbers value={pose} path="" onChange={touch} />
        </aside>
      )}
    </div>
  );
}
