import type { RolePose } from '@s2t/shared';
import * as THREE from 'three';
import type { Body } from './Body';

const NARROW = 62, NORMAL = 68;
/**
 * The camera at a person's own eyes during a shared pose or on furniture. `look` is relative to where the pose faces.
 * Lying down, "ahead" is up at the ceiling, turned with the roll, so a partner on the next pillow is in view.
 */
export function placeEye(camera: THREE.PerspectiveCamera, body: Body, role: RolePose | null, look: { yaw: number; pitch: number }, w: number) {
  const eye = body.eye(), head = body.rig.frame('Bip01 Head'), ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(head), up = new THREE.Vector3(0, 1, 0).applyQuaternion(head);
  camera.position.copy(eye).addScaledVector(ahead, 0.015);
  const lying = role?.lying !== undefined, base = new THREE.Quaternion();
  if (lying) base.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), ahead, up.lerp(new THREE.Vector3(0, 1, 0), 0.35)));
  else { const flat = Math.atan2(ahead.x, ahead.z); base.setFromEuler(new THREE.Euler(Math.asin(THREE.MathUtils.clamp(ahead.y, -1, 1)) * 0.5, flat + Math.PI, 0, 'YXZ')); }
  camera.quaternion.copy(base).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(look.pitch, look.yaw, 0, 'YXZ')));
  const fov = NORMAL + (NARROW - NORMAL) * w;
  if (Math.abs(camera.fov - fov) > 0.05 || camera.near !== 0.03) { camera.fov = fov; camera.near = 0.03; camera.updateProjectionMatrix(); }
}
