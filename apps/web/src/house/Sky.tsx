import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { QUALITY } from '../quality';
import { useStore, type Tod } from '../store';

type Look = { hdr: string; sun: string; power: number; dir: [number, number, number]; env: number; back: number; fill: number; sky: string; ground: string };
/** `dir` points from the house to the sun. x is east and z is south, so golden hour comes from the west. */
export const LOOKS: Record<Tod, Look> = {
  dawn: { hdr: 'qwantani_dawn_puresky', sun: '#ffc9a0', power: 2.2, dir: [0.86, 0.36, 0.35], env: 0.3, back: 0.9, fill: 0.55, sky: '#f3d9cf', ground: '#b89a80' },
  day: { hdr: 'qwantani_afternoon_puresky', sun: '#fff3df', power: 4.2, dir: [0.35, 0.85, 0.4], env: 0.35, back: 1, fill: 0.9, sky: '#f2f4f5', ground: '#c9b294' },
  golden: { hdr: 'belfast_sunset_puresky', sun: '#ffb673', power: 4.6, dir: [-0.84, 0.34, 0.42], env: 0.25, back: 1, fill: 0.6, sky: '#ffe3c4', ground: '#b98f6c' },
  night: { hdr: 'dikhololo_night', sun: '#9db4e8', power: 0.35, dir: [-0.4, 0.8, -0.45], env: 0.12, back: 0.5, fill: 0.14, sky: '#8fa0cc', ground: '#4b4038' },
};

const cache = new Map<string, Promise<THREE.DataTexture>>();
const load = (id: string) => {
  let p = cache.get(id);
  if (!p) cache.set(id, (p = new HDRLoader().loadAsync(`/skies/${id}.hdr`)));
  return p;
};

export function Sky() {
  const { sunMap: shadow, shadowEvery } = QUALITY[useStore((s) => s.quality)];
  const frame = useRef(0);
  const tod = useStore((s) => s.tod), look = LOOKS[tod];
  const { scene } = useThree();
  const sun = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    let stale = false;
    void load(look.hdr).then((t) => {
      if (stale) return;
      t.mapping = THREE.EquirectangularReflectionMapping;
      scene.background = t; scene.environment = t;
      scene.backgroundIntensity = look.back; scene.environmentIntensity = look.env;
    });
    return () => { stale = true; };
  }, [look, scene]);
  useFrame(({ camera }) => {
    const l = sun.current;
    if (!l) return;
    l.shadow.autoUpdate = false;
    if (frame.current++ % shadowEvery) return; // keep last frame's map and the light it was drawn from
    l.shadow.needsUpdate = true;
    // Follow the player in whole shadow texels, so shadow edges do not crawl.
    const step = 30 / shadow, snap = (v: number) => Math.round(v / step) * step;
    const [x, z] = [snap(camera.position.x), snap(camera.position.z)];
    l.target.position.set(x, 0, z);
    l.position.set(x + look.dir[0] * 40, look.dir[1] * 40, z + look.dir[2] * 40);
    l.target.updateMatrixWorld();
  });
  return (
    <>
      <directionalLight key={shadow} ref={sun} color={look.sun} intensity={look.power} castShadow shadow-mapSize={[shadow, shadow]} shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-15} shadow-camera-right={15} shadow-camera-top={15} shadow-camera-bottom={-15} shadow-camera-near={1} shadow-camera-far={90} />
      <hemisphereLight args={[look.sky, look.ground, look.fill]} />
    </>
  );
}
