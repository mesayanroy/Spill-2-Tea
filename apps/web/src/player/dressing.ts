import { OBJECTS, footprint, roomAt } from '@s2t/shared';
import * as THREE from 'three';
import { HEAD_LAYER, type Body } from '../avatar/Body';
import { get } from '../store';
import { live } from '../world';

/** The character creator is the one place inside the house where I see myself from outside. */
export const turntable = { turn: 0.35, spin: 0 };
const s = { on: false, out: 0, far: 2, near: 0 };

/** The side of the room with the most space, for standing back and looking at myself. */
function clear(): { out: number; far: number } {
  const { x, z } = live.me, room = roomAt(x, z), tall = OBJECTS.filter((o) => o.room === room && footprint(o).height > 0.9).map(footprint);
  let best = { out: live.me.look, far: 0 };
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    let far = 0;
    while (far < 2.35) {
      const px = x + Math.sin(a) * (far + 0.25), pz = z + Math.cos(a) * (far + 0.25);
      if (roomAt(px, pz) !== room || tall.some((f) => px > f.x0 && px < f.x1 && pz > f.z0 && pz < f.z1)) break;
      far += 0.1;
    }
    if (far > best.far + 0.05) best = { out: a, far };
  }
  return best;
}
/** Which way I stand while choosing: facing the picture, turned by the slider or by dragging. */
export function mirrorYaw(dt: number): number {
  if (!s.on) { Object.assign(s, clear(), { on: true, near: get().draft?.near ? 1 : 0 }); turntable.turn = 0.35; turntable.spin = 0; }
  turntable.turn += turntable.spin * dt;
  return s.out + turntable.turn;
}
/** Takes the camera while the wardrobe is open. */
export function dressing(camera: THREE.PerspectiveCamera, me: Body | null, dt: number): boolean {
  if (get().panel !== 'closet') {
    if (s.on) { s.on = false; camera.layers.disable(HEAD_LAYER); camera.clearViewOffset(); live.me.yaw = live.me.look = s.out; }
    return false;
  }
  if (!me || !s.on) return true;
  s.near += ((get().draft?.near ? 1 : 0) - s.near) * (1 - Math.exp(-6 * dt));
  const far = THREE.MathUtils.lerp(Math.max(1.2, s.far), 0.8, s.near), eye = me.eyeHeight, high = THREE.MathUtils.lerp(1.15, eye - 0.02, s.near), at = THREE.MathUtils.lerp(0.9, eye - 0.04, s.near);
  camera.layers.enable(HEAD_LAYER);
  camera.position.set(live.me.x + Math.sin(s.out) * far, high, live.me.z + Math.cos(s.out) * far);
  camera.lookAt(live.me.x, at, live.me.z);
  const fov = THREE.MathUtils.lerp(THREE.MathUtils.clamp(2 * THREE.MathUtils.radToDeg(Math.atan(1.02 / far)), 48, 78), 32, s.near);
  camera.fov = fov; camera.near = 0.06;
  // The panel covers the right side, or the lower half of an upright phone (see .sheet.side): stand in the middle of what is left.
  const upright = innerWidth <= 760 && innerHeight >= innerWidth;
  if (!upright) camera.setViewOffset(innerWidth, innerHeight, Math.min(400, innerWidth * 0.62) / 2 + 8, 0, innerWidth, innerHeight); else camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.22, innerWidth, innerHeight);
  camera.updateProjectionMatrix();
  return true;
}
