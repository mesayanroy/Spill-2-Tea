import { HURRY_SPEED, WALK_SPEED, lerpAngle } from '@s2t/shared';
import { useFrame, useThree } from '@react-three/fiber';
import { CapsuleCollider, CuboidCollider, RigidBody, useRapier, type RapierCollider } from '@react-three/rapier';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useBody } from '../avatar/useBody';
import { sendMove } from '../net/session';
import { toggleMute } from '../net/voice';
import { set, useStore } from '../store';
import { live, renderInfo } from '../world';
import { colliderBoxes } from './boxes';
import { axis, bindInput, input } from './input';

const R = 0.24, HALF = 0.6;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function Colliders() {
  const boxes = useMemo(colliderBoxes, []);
  return <RigidBody type="fixed" colliders={false}>{boxes.map((b, i) => <CuboidCollider key={i} args={b.s} position={b.p} />)}</RigidBody>;
}

export function Player() {
  const avatar = useStore((s) => s.avatar);
  const body = useBody(avatar, true);
  const { gl, camera } = useThree();
  const { world } = useRapier();
  const collider = useRef<RapierCollider>(null);
  const v = useRef({ speed: 0, vx: 0, vz: 0, eye: 1.6, bob: 0, turning: false });
  const controller = useMemo(() => {
    const c = world.createCharacterController(0.015);
    c.setSlideEnabled(true);
    return c;
  }, [world]);

  useEffect(() => () => { world.removeCharacterController(controller); }, [world, controller]);
  useEffect(() => bindInput(gl.domElement, toggleMute), [gl]);
  useEffect(() => { if (body) set({ ready: true }); }, [body]);

  useEffect(() => { gl.info.autoReset = false; }, [gl]);
  useFrame((_, raw) => {
    renderInfo.current = { calls: gl.info.render.calls, triangles: gl.info.render.triangles, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures };
    gl.info.reset();
    const dt = Math.min(raw, 0.05), me = live.me, s = v.current, k = (rate: number) => 1 - Math.exp(-rate * dt);
    if (live.correct) { me.x = live.correct.x; me.z = live.correct.z; live.correct = null; }

    me.look = wrap(me.look - input.dx * 0.0021);
    me.pitch = THREE.MathUtils.clamp(me.pitch - input.dy * 0.0021, -1.45, 1.4);
    input.dx = input.dy = 0;
    const a = axis();
    const goal = live.route[0];
    if (goal) { // test autopilot: look at the next waypoint and walk
      const [gx, gz] = [goal.x - me.x, goal.z - me.z];
      if (Math.hypot(gx, gz) < 0.18) live.route.shift();
      else { me.look = lerpAngle(me.look, Math.atan2(gx, gz), k(14)); a.z = Math.cos(wrap(Math.atan2(gx, gz) - me.look)) > 0.9 ? 1 : 0; a.x = 0; a.hurry = true; }
    }

    // Forward is (sin look, cos look); right is a quarter turn clockwise from above.
    const f = [Math.sin(me.look), Math.cos(me.look)] as const, r = [-Math.cos(me.look), Math.sin(me.look)] as const;
    const len = Math.hypot(a.x, a.z) || 1, top = a.hurry ? HURRY_SPEED : WALK_SPEED;
    const wx = ((f[0] * a.z + r[0] * a.x) / len) * top, wz = ((f[1] * a.z + r[1] * a.x) / len) * top;
    s.vx += (wx - s.vx) * k(10); s.vz += (wz - s.vz) * k(10);
    if (Math.hypot(s.vx, s.vz) < 0.01) s.vx = s.vz = 0;

    const col = collider.current;
    if (col) {
      col.setTranslation({ x: me.x, y: HALF + R + 0.05, z: me.z });
      controller.computeColliderMovement(col, { x: s.vx * dt, y: 0, z: s.vz * dt });
      const m = controller.computedMovement();
      me.x += m.x; me.z += m.z;
      if (dt > 0) { // do not walk on the spot against a wall
        const real = Math.hypot(m.x, m.z) / dt, want = Math.hypot(s.vx, s.vz);
        if (want > 0.01 && real < want * 0.6) { s.vx = m.x / dt; s.vz = m.z / dt; }
      }
    }

    // The body faces where it walks. Going backwards it faces forwards and steps back.
    const ground = Math.hypot(s.vx, s.vz);
    if (ground > 0.15) {
      let heading = Math.atan2(s.vx, s.vz), sign = 1;
      if (Math.cos(heading - me.look) < -0.2) { heading += Math.PI; sign = -1; }
      me.yaw = lerpAngle(me.yaw, heading, k(9));
      me.speed = ground * sign;
      s.turning = false;
    } else {
      me.speed = 0;
      const off = wrap(me.look - me.yaw);
      if (Math.abs(off) > Math.PI / 3) s.turning = true;
      if (s.turning) {
        me.yaw = wrap(me.yaw + Math.sign(off) * Math.min(Math.abs(off), 3.2 * dt));
        if (Math.abs(off) < 0.05) s.turning = false;
      }
    }
    sendMove(performance.now());

    s.bob += ground * dt * 5.2;
    const eye = body?.eyeHeight ?? 1.6;
    s.eye += (eye - s.eye) * k(8);
    camera.position.set(me.x, s.eye + Math.sin(s.bob) * 0.012 * Math.min(1, ground), me.z);
    camera.rotation.set(me.pitch, me.look + Math.PI, 0, 'YXZ');
    if (body) {
      // Stand the body a little behind the eyes, so looking down shows chest, hands and feet and not the inside of the neck.
      const back = 0.13 + Math.max(0, -me.pitch) * 0.09;
      body.root.position.set(me.x - Math.sin(me.yaw) * back, 0, me.z - Math.cos(me.yaw) * back);
      body.update(dt, { ...me, talk: live.talk.me });
    }
    live.frames++;
  }, -3);

  return (
    <>
      <RigidBody type="fixed" colliders={false}><CapsuleCollider ref={collider} args={[HALF, R]} position={[41.6, HALF + R + 0.05, 20.3]} /></RigidBody>
      {body && <primitive object={body.root} />}
    </>
  );
}
