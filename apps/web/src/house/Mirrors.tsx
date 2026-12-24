import { OBJECTS, toHouse, type RoomId } from '@s2t/shared';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { HEAD_LAYER } from '../avatar/Body';
import { QUALITY } from '../quality';
import { useStore } from '../store';
import { live } from '../world';

type Glass = { room: RoomId; at: THREE.Vector3; yaw: number; out: THREE.Vector3; shape: () => THREE.BufferGeometry; half: number };
/** The glass of every mirror in the house. The numbers follow the shapes in fittings.ts. */
const GLASS: Glass[] = OBJECTS.flatMap((o) => {
  const [w, h, d] = o.model.size, k = o.model.kind;
  const g = k === 'mirror' ? { y: 0.05 + (h - 0.05) / 2, z: -d / 2 + 0.021, w: w - 0.045, h: h - 0.11 } : k === 'basin' ? { y: h + 0.73, z: -d / 2 + 0.027, w: w - 0.1, h: 0.82 } : k === 'dresser' ? { y: h + 0.31, z: -d / 2 + 0.067, w: 0, h: 0 } : null;
  return g ? [{ room: o.room, at: new THREE.Vector3(...toHouse(o, [0, g.y, g.z])), yaw: o.yaw, out: new THREE.Vector3(Math.sin(o.yaw), 0, Math.cos(o.yaw)), half: g.w / 2, shape: () => (g.w ? new THREE.PlaneGeometry(g.w, g.h) : new THREE.CircleGeometry(0.24, 48)) }] : [];
});
const NEAR = 5;
/** The reflection as it is, a breath darker. The stock shader adds contrast, which burns in linear light. */
const PLAIN = {
  name: 'mirror', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; void main() { vUv = textureMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec4 vUv;\nvoid main() { gl_FragColor = vec4(texture2DProj(tDiffuse, vUv).rgb * vec3(0.93, 0.95, 0.94), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
};

/** One real reflection at a time: the mirror in view within five metres, at half resolution. The others stay plain glass. */
export function Mirrors() {
  const { size, camera } = useThree(), quality = useStore((s) => s.quality);
  const mirror = useMemo(() => {
    const k = 0.5 * QUALITY[quality].dpr;
    const m = new Reflector(new THREE.PlaneGeometry(1, 1), { textureWidth: Math.round(size.width * k * 1.2), textureHeight: Math.round(size.height * k * 1.2), shader: PLAIN, multisample: quality === 'high' ? 4 : 0, clipBias: 0.002 });
    m.getReflectionCamera(camera).layers.enable(HEAD_LAYER); // there you do have a face
    m.visible = false;
    return m;
  }, [size, quality, camera]);
  useEffect(() => () => { mirror.dispose(); mirror.geometry.dispose(); }, [mirror]);
  const s = useMemo(() => ({ now: null as Glass | null, to: new THREE.Vector3(), look: new THREE.Vector3() }), []);
  useEffect(() => { s.now = null; }, [mirror, s]);
  useFrame(() => {
    camera.getWorldDirection(s.look);
    let best: Glass | null = null, score = Infinity;
    for (const g of GLASS) {
      if (g.room !== live.room) continue;
      s.to.copy(g.at).sub(camera.position);
      const front = -s.to.dot(g.out), across = Math.abs(s.to.x * g.out.z - s.to.z * g.out.x), far = Math.hypot(front, Math.max(0, across - g.half));
      if (front < 0.05 || far > NEAR || s.to.normalize().dot(s.look) < (g.half > 1 || far < 1.2 ? -0.2 : 0.35)) continue;
      if (far < score) { score = far; best = g; }
    }
    mirror.visible = !!best;
    if (best && best !== s.now) { mirror.geometry.dispose(); mirror.geometry = best.shape(); mirror.position.copy(best.at); mirror.rotation.y = best.yaw; mirror.updateMatrixWorld(true); s.now = best; }
  }, -0.5);
  return <primitive object={mirror} />;
}
