import { HURRY_SPEED, JUMP, SPRINT_SPEED, WALK_SPEED, changeLevel, floorY, lerpAngle, sameFlight, spotOf, walkFactor } from '@s2t/shared';
import { useFrame, useThree } from '@react-three/fiber';
import { CapsuleCollider, CuboidCollider, RigidBody, useRapier, type RapierCollider } from '@react-three/rapier';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useBody } from '../avatar/useBody';
import { aim, driveOf, held, occasion, talkOf } from '../avatar/actors';
import { sendMove, stopAll, wish } from '../net/session';
import { voiceKey } from '../net/voice';
import { get, useStore } from '../store';
import { live, renderInfo, serverNow } from '../world';
import { colliderBoxes } from './boxes';
import { mirrorYaw } from './dressing';
import { axis, bindInput, input } from './input';

const R = 0.24, HALF = 0.6;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function Colliders() {
  const boxes = useMemo(colliderBoxes, []);
  return <RigidBody type="fixed" colliders={false}>{boxes.map((b, i) => <CuboidCollider key={i} args={b.s} position={b.p} />)}</RigidBody>;
}

export function Player() {
  const avatar = useStore((s) => s.draft?.avatar ?? s.avatar), look = useStore((s) => s.draft?.look ?? s.looks.me);
  const body = useBody(avatar, true);
  const { gl, camera } = useThree();
  const { world } = useRapier();
  const collider = useRef<RapierCollider>(null);
  const v = useRef({ speed: 0, vx: 0, vz: 0, eye: 1.6, bob: 0, turning: false, stood: 0, was: false, occasion: '', turn: 0, yaw: 0, hop: -1, dip: 0, fov: 68 });
  const controller = useMemo(() => {
    const c = world.createCharacterController(0.015);
    c.setSlideEnabled(true);
    return c;
  }, [world]);

  /** One short step of walking, at most a twentieth of a second long. */
  const walk = (dt: number, a: ReturnType<typeof axis>) => {
    const me = live.me, s = v.current, k = (rate: number) => 1 - Math.exp(-rate * dt);
    const goal = live.route[0];
    if (goal) { // test autopilot: look at the next waypoint and walk
      const [gx, gz] = [goal.x - me.x, goal.z - me.z];
      if (Math.hypot(gx, gz) < 0.18) live.route.shift();
      else if (Math.hypot(gx, gz) > 20 && sameFlight(me, goal)) { me.x = goal.x; me.z = goal.z; live.route.shift(); }
      else { me.look = lerpAngle(me.look, Math.atan2(gx, gz), k(14)); a.z = Math.cos(wrap(Math.atan2(gx, gz) - me.look)) > 0.9 ? 1 : 0; a.x = 0; a.hurry = true; a.slow = 1; }
    }

    // Forward is (sin look, cos look); right is a quarter turn clockwise from above.
    const f = [Math.sin(me.look), Math.cos(me.look)] as const, r = [-Math.cos(me.look), Math.sin(me.look)] as const;
    const len = Math.hypot(a.x, a.z) || 1, top = (a.run && a.z > 0 ? SPRINT_SPEED : a.hurry ? HURRY_SPEED : WALK_SPEED) * (a.slow ?? 1) * walkFactor(get().life?.needs.energy ?? 100);
    const wx = ((f[0] * a.z + r[0] * a.x) / len) * top, wz = ((f[1] * a.z + r[1] * a.x) / len) * top;
    const quick = a.run ? 5 : 10;
    s.vx += (wx - s.vx) * k(quick); s.vz += (wz - s.vz) * k(quick);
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

    const level = changeLevel(me); // halfway down the stairs
    if (level) { me.x = level.x; me.z = level.z; if (live.route[0] && Math.hypot(live.route[0].x - me.x, live.route[0].z - me.z) < 0.5) live.route.shift(); }
  };

  useEffect(() => () => { world.removeCharacterController(controller); }, [world, controller]);
  const away = useStore((s) => !!s.zone); // the city listens to the keys itself
  useEffect(() => (away ? undefined : bindInput(gl.domElement, voiceKey)), [gl, away]);
  useEffect(() => {
    if (!body) return;
    live.body.me = body; live.bodies.push(body);
    return () => { live.body.me = null; live.bodies = live.bodies.filter((b) => b !== body); };
  }, [body]);

  useEffect(() => { body?.wear(look); }, [body, look]);
  useEffect(() => { gl.info.autoReset = false; }, [gl]);
  useFrame((_, raw) => {
    renderInfo.current = { calls: gl.info.render.calls, triangles: gl.info.render.triangles, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures };
    gl.info.reset();
    const dt = Math.min(raw, 0.05), me = live.me, s = v.current, k = (rate: number) => 1 - Math.exp(-rate * dt);
    if (held()) {
      const d = driveOf('me', me), a = axis(), lying = spotOf(live.seat.me)?.anchor.pose === 'lie' || d.pose?.lying !== undefined;
      if (!s.was) { s.was = true; live.view.yaw = 0; me.speed = 0; s.vx = s.vz = 0; }
      if (s.occasion !== occasion()) { s.occasion = occasion(); s.turn = 1.1; s.yaw = d.yaw; }
      me.look = wrap(me.look + wrap(d.yaw - s.yaw)); // dancing turns the view with the body
      s.yaw = d.yaw;
      if (s.turn > 0 && !lying) {
        const to = aim(d.yaw), near = 1 - Math.exp(-6 * dt);
        me.look = wrap(me.look + wrap(to.look - me.look) * near); me.pitch += (to.pitch - me.pitch) * near;
        s.turn = live.pair && serverNow() < live.pair.startAt ? 1.1 : s.turn - dt;
        if (Math.abs(input.dx) + Math.abs(input.dy) > 12) s.turn = 0;
      }
      const turn = input.dx * 0.0021, up = input.dy * 0.0021, off = wrap(me.look - turn - d.yaw), reach = 1.22; // 70 degrees to each side
      if (lying) live.view.yaw = THREE.MathUtils.clamp(live.view.yaw - turn, -reach, reach);
      me.look = wrap(d.yaw + (Math.abs(off) > reach ? THREE.MathUtils.lerp(off, Math.sign(off) * reach, k(8)) : off));
      me.pitch = THREE.MathUtils.clamp(me.pitch - up, -1.2, 1.1);
      input.dx = input.dy = 0;
      me.x = d.x; me.z = d.z; me.yaw = d.yaw; me.speed = d.speed;
      // Walking off is the natural way to get up, unless something shared or busy is going on. X always works.
      if (live.seat.me && !live.busy.me && !live.pair && (a.x || a.z) && performance.now() - s.stood > 600) { s.stood = performance.now(); wish('stand', { x: d.x, z: d.z }); }
      live.route = [];
      sendMove(performance.now());
      camera.position.set(me.x, (d.lift ?? 0) + (s.eye += ((body?.eyeHeight ?? 1.6) - s.eye) * k(8)), me.z);
      camera.rotation.set(me.pitch, me.look + Math.PI, 0, 'YXZ');
      const behind = spotOf(live.seat.me)?.anchor.pose === 'stand' ? 0.2 : 0; // at a counter my own collar stays out of my eyes
      body?.update(dt, { ...d, x: d.x - Math.sin(d.yaw) * behind, z: d.z - Math.cos(d.yaw) * behind, talk: talkOf('me') });
      live.frames++;
      return;
    }
    s.was = false; s.occasion = '';
    if (get().panel === 'closet') live.me.yaw = live.me.look = mirrorYaw(dt);
    if (live.correct) { me.x = live.correct.x; me.z = live.correct.z; live.placed = live.correct.n; live.correct = null; }

    me.look = wrap(me.look - input.dx * 0.0021);
    me.pitch = THREE.MathUtils.clamp(me.pitch - input.dy * 0.0021, -1.45, 1.4);
    input.dx = input.dy = 0;
    const a = axis(), free = !live.pair && !live.busy.me && !live.carry.me; // running and jumping are for empty hands and nothing going on
    if (!free) { a.hurry ||= !!a.run; a.run = false; }

    // Walking away from the pet ends the stroking, like getting up ends sitting.
    if (live.busy.me && (a.x || a.z || live.route[0]) && performance.now() - s.stood > 600) { s.stood = performance.now(); stopAll(); }

    // A slow computer draws fewer pictures, but walks just as fast: the time since the last one is walked in short steps.
    const time = Math.min(raw, 0.25), steps = Math.max(1, Math.ceil(time / 0.05 - 0.01));
    const now = performance.now();
    if (input.hop) { if (free && s.hop < 0 && now - input.hop < 500) s.hop = 0; input.hop = 0; }
    for (let n = 1; n <= steps; n++) {
      walk(time / steps, { ...a });
      if (s.hop >= 0 && (s.hop += time / steps) > JUMP.seconds) { s.hop = -1; s.dip = 1; }
      const u = Math.max(0, s.hop) / JUMP.seconds;
      me.y = floorY(me.x, me.z) + 4 * JUMP.height * u * (1 - u);
      if (n < steps) sendMove(now - (1 - n / steps) * time * 1000); // the way around a corner, not a line straight through it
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
    sendMove(now);

    s.bob += ground * dt * 5.2;
    const eye = body?.eyeHeight ?? 1.6;
    s.eye += (eye - s.eye) * k(8);
    s.dip *= Math.exp(-9 * dt); // the knees give a little on landing
    const fov = 68 + (calm.matches ? 0 : 5 * THREE.MathUtils.smoothstep(ground, HURRY_SPEED + 0.2, SPRINT_SPEED - 0.2));
    if (Math.abs(fov - s.fov) > 0.02) { s.fov += (fov - s.fov) * k(5); (camera as THREE.PerspectiveCamera).fov = s.fov; camera.updateProjectionMatrix(); }
    camera.position.set(me.x, me.y + s.eye - 0.07 * s.dip + Math.sin(s.bob) * 0.012 * Math.min(1.7, ground), me.z);
    camera.rotation.set(me.pitch, me.look + Math.PI, 0, 'YXZ');
    if (body) {
      // Stand the body a little behind the eyes, so looking down shows chest, hands and feet and not the inside of the neck.
      const back = 0.13 + Math.max(0, -me.pitch) * 0.09;
      const d = driveOf('me', me);
      body.update(dt, { ...d, x: d.x - Math.sin(me.yaw) * back, z: d.z - Math.cos(me.yaw) * back, talk: live.talk.me });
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
