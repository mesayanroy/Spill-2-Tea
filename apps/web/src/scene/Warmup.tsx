import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { chosenQuality, rememberAuto } from '../quality';
import { get, set, useStore } from '../store';
import { live } from '../world';

const PATIENCE = 25_000, STEADY = 6, PROBE = 36;
let loading = false;
/** How far the door is, for measuring. */
export const door = { stage: '' };
THREE.DefaultLoadingManager.onStart = () => { loading = true; };
THREE.DefaultLoadingManager.onLoad = () => { loading = false; };

/**
 * Prepares shaders without freezing the page. They depend on where the picture is drawn to, and the effects draw into a
 * linear buffer, not to the screen, so the same kind of buffer is set while compiling.
 */
export async function prepare(gl: THREE.WebGLRenderer, what: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene, effects: boolean): Promise<void> {
  const target = effects ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }) : null, was = gl.getRenderTarget();
  if (target) gl.setRenderTarget(target);
  const done = gl.compileAsync(what, camera, scene);
  gl.setRenderTarget(was);
  await done;
  target?.dispose();
}
function textures(of: THREE.Object3D): THREE.Texture[] {
  const all = new Set<THREE.Texture>();
  of.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    for (const x of m ? [m].flat() : []) for (const v of Object.values(x)) if (v instanceof THREE.Texture && v.image) all.add(v);
  });
  return [...all];
}

/** Keeps the door closed until everything in the house can be drawn without a pause, then opens it. */
export function Warmup({ effects }: { effects: boolean }) {
  const { gl, scene, camera } = useThree(), quality = useStore((s) => s.quality);
  const s = useRef({ stage: 'load' as 'load' | 'compile' | 'upload' | 'steady' | 'probe' | 'open', since: 0, queue: [] as THREE.Texture[], frames: 0, time: 0 });
  useEffect(() => { gl.debug.checkShaderErrors = import.meta.env.DEV; }, [gl]); // asking each shader for its mistakes makes the page wait for it
  useEffect(() => { set({ ready: false }); return () => { scene.visible = true; }; }, [scene]);
  // A new level means new shaders, so start over. Only happens behind the closed door.
  useEffect(() => { if (s.current.stage !== 'open') { s.current.stage = 'load'; s.current.frames = 0; } }, [quality]);
  useFrame((_, dt) => {
    const m = s.current;
    door.stage = m.stage;
    if (m.stage === 'open') return;
    m.since ||= performance.now();
    const late = performance.now() - m.since > PATIENCE;
    if (m.stage === 'load') {
      scene.visible = false; // drawing before the sky is there would compile everything twice
      const { partner } = get();
      if (!late && (loading || !scene.environment || !live.body.me || (partner && !live.body.partner))) { m.frames = 0; return; }
      if (++m.frames < 3) return; // let React put everything in the scene
      m.stage = 'compile';
      scene.visible = true;
      const go = () => { scene.visible = true; if (m.stage === 'compile') { m.stage = 'upload'; m.queue = textures(scene); } };
      prepare(gl, scene, camera, scene, effects).then(go, go);
      scene.visible = false; // and drawing now would wait for each shader in turn
    } else if (m.stage === 'compile') { if (late) { scene.visible = true; m.stage = 'steady'; } }
    else if (m.stage === 'upload') {
      for (const t0 = performance.now(); m.queue.length && performance.now() - t0 < 12;) gl.initTexture(m.queue.pop()!);
      if (!m.queue.length) { m.stage = 'steady'; m.frames = 0; }
    } else if (m.stage === 'steady') {
      m.frames = dt < 0.12 ? m.frames + 1 : 0;
      if (m.frames >= STEADY || late) { m.stage = 'probe'; m.frames = m.time = 0; }
    } else if (late || !effects || chosenQuality() || get().quality === 'low') { m.stage = 'open'; set({ ready: true }); }
    else {
      m.time += dt;
      if (++m.frames < PROBE && m.time < 2) return;
      if (m.frames / m.time < 34) { rememberAuto('low'); set({ quality: 'low' }); return; }
      m.stage = 'open'; set({ ready: true });
    }
  });
  return null;
}
