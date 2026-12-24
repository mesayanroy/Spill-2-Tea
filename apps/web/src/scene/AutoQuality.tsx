import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { autoQuality, chosenQuality, rememberAuto } from '../quality';
import { get, set } from '../store';

const WARM_UP = 1.5, MEASURE = 2.5;

/** Unless the player chose a quality, time a few seconds of real frames and step up or down from Medium. */
export function AutoQuality() {
  const s = useRef({ t: 0, frames: 0, done: !!chosenQuality() || !!autoQuality(), moves: 0 });
  useFrame((_, dt) => {
    const m = s.current;
    if (m.done || !get().ready || document.hidden) return;
    m.t += dt;
    if (m.t < WARM_UP) return;
    m.frames++;
    if (m.t < WARM_UP + MEASURE) return;
    const fps = m.frames / (m.t - WARM_UP), q = get().quality;
    // Only step up with plenty to spare: the frame rate is capped by the screen, so ask for the full 58.
    if (q === 'medium' && fps > 58 && matchMedia('(min-resolution: 1.25dppx)').matches === false && m.moves === 0 && navigator.hardwareConcurrency >= 8 && fast()) set({ quality: 'high' });
    else if (q === 'high' && fps < 50) set({ quality: 'medium' });
    else if (q === 'medium' && fps < 38) set({ quality: 'low' });
    else m.done = true;
    if (get().quality !== q || m.done) rememberAuto(get().quality);
    m.t = 0; m.frames = 0;
    if (++m.moves > 2) m.done = true;
  });
  return null;
}
const fast = (): boolean => {
  const gl = document.createElement('canvas').getContext('webgl2'), e = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = e ? String(gl!.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return /nvidia|geforce|rtx|radeon rx|apple m[2-9]/i.test(name);
};
