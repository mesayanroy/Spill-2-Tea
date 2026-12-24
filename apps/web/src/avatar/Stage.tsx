import { POSES, doing, spotOf, type Hands as Doing, type PairId, type RolePose } from '@s2t/shared';
import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { dish, giftBox, handTools, wideTools, type Tool } from '../house/models';
import { get } from '../store';
import { live, serverNow } from '../world';
import { inMoment, leader, occasion, soloHands } from './actors';
import { placeEye } from './eye';
import { join, taken } from './moment';

const FOV = 68, CLEAR = 0.3;
/**
 * Runs after both bodies have moved and before the picture is drawn: hands find each other, things sit in hands,
 * and the camera goes to my own eyes.
 */
export function Stage() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const s = useRef({ near: 0, occasion: '', turn: 0 }), calm = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05), { me, partner } = live.body, p = live.pair, id = get().memberId, now = serverNow();
    if (p && me && partner && !live.seat.me) { const [a, b] = p.a === id ? [me, partner] : [partner, me]; join(p, a, b, now, p.action === 'hold_hands' ? leader(p.a) : null); }
    soloHands('me'); soloHands('partner');
    if (!me) return;

    const spot = spotOf(live.seat.me), shared = inMoment() && p && !live.seat.me ? p : null, pose = shared ? POSES[shared.action as PairId]?.[shared.a === id ? 'a' : 'b'] ?? null : null;
    const close = shared && !['hold_hands', 'dance'].includes(shared.action) ? taken(shared, now) : spot && (spot.anchor.pose !== 'stand' || doing(live.busy.me || live.pair?.action || '')?.hands === 'squat') ? 1 : 0;
    s.current.near += THREE.MathUtils.clamp(close - s.current.near, -dt / 0.5, dt / 0.5);
    const k = THREE.MathUtils.smoothstep(s.current.near, 0, 1);
    if (k > 0) {
      const walk = camera.position.clone(), turn = camera.quaternion.clone(), lying = pose?.lying !== undefined ? pose : spot?.anchor.pose === 'lie' ? LYING : null;
      if (lying) {
        const st = s.current;
        if (st.occasion !== occasion()) { st.occasion = occasion(); st.turn = 2.2; }
        if (st.turn > 0 && k > 0.5) { // settle on the face beside me, unless we lie back to back
          st.turn -= dt;
          placeEye(camera, me, lying, { yaw: 0, pitch: 0 }, k);
          const head = shared && shared.action !== 'sleep_back' ? partner?.rig.at('Bip01 Head') : null;
          const d = head ? head.clone().addScaledVector(new THREE.Vector3(0, 1, 0), 0.02).sub(camera.position).normalize().applyQuaternion(camera.quaternion.clone().invert()) : null, ease = 1 - Math.exp(-5 * dt);
          live.view.yaw += (THREE.MathUtils.clamp(d ? Math.atan2(-d.x, -d.z) : 0, -1.2, 1.2) - live.view.yaw) * ease;
          live.me.pitch += (THREE.MathUtils.clamp(d ? Math.asin(d.y) : 0, -1.1, 1.1) - live.me.pitch) * ease;
        }
        placeEye(camera, me, lying, { yaw: live.view.yaw, pitch: live.me.pitch }, k);
      }
      else {
        camera.position.copy(me.eye()).add(new THREE.Vector3(Math.sin(live.me.look), 0, Math.cos(live.me.look)).multiplyScalar(!shared || shared.object ? 0.1 : 0.02)); // seated: ahead of my own collar
        camera.quaternion.copy(turn);
        lens(camera, FOV - 6 * k * (shared ? 1 : 0.4), 0.03);
      }
      // In an embrace the eyes stay just outside the other one's hair.
      const other = shared && !lying && !shared.action.startsWith('kiss') ? partner?.rig.at('Bip01 Head') : null;
      if (other) {
        const away = camera.position.clone().sub(other).setY(0), far = away.length();
        if (far < CLEAR && far > 0.001) camera.position.addScaledVector(away.normalize(), CLEAR - far);
      }
      // Heads breathe and sway. The view follows softly, so nobody gets seasick.
      if (s.current.near >= 1) calm.lerp(camera.position, 1 - Math.exp(-9 * dt)); else calm.copy(camera.position);
      camera.position.lerpVectors(walk, calm, k);
      if (lying) camera.quaternion.copy(turn.slerp(camera.quaternion, k));
    } else lens(camera, FOV, 0.06);
  }, -1.5);
  return <><Hands who="me" /><Hands who="partner" /></>;
}
const LYING = { at: [0, 0, 0], yaw: 0, clip: 'idle', spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], contacts: [], lying: 0 } as RolePose;
function lens(c: THREE.PerspectiveCamera, fov: number, near: number) {
  if (Math.abs(c.fov - fov) < 0.05 && c.near === near) return;
  c.fov = fov; c.near = near; c.updateProjectionMatrix();
}

const TOOL: Partial<Record<Doing, Tool>> = { brush: 'toothbrush', paint: 'brush', pour: 'can', iron: 'iron', write: 'pen', read: 'book', curl: 'dumbbell', feed: 'cup' };
const WIDE: Partial<Record<Doing, 'bar' | 'cloth' | 'handle'>> = { squat: 'bar', bench: 'bar', fold: 'cloth', pull: 'handle' };
/** The gift or the dish someone is carrying, between their two hands. */
function Hands({ who }: { who: 'me' | 'partner' }) {
  const things = useMemo(() => ({ gift: giftBox(), dish: dish(false) }), []), tools = useMemo(() => handTools(), []), v = useMemo(() => new THREE.Vector3(), []);
  const wide = useMemo(() => wideTools(), []), other = useMemo(() => handTools().dumbbell, []), across = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const body = live.body[who], thing = live.things.get(live.carry[who]);
    const busy = live.busy[who], pair = live.pair?.action, seat = live.seat[who];
    const act = doing(busy || pair || '')?.hands;
    const tool: Tool | null = !body ? null : act ? TOOL[act] ?? null : busy === 'cook' ? (seat.endsWith('chop') ? 'knife' : 'spatula') : busy === 'tea' || pair === 'tea' ? 'cup' : (busy === 'eat' || pair === 'eat') && seat ? 'spoon' : null;
    for (const [k, t] of Object.entries(tools)) t.visible = k === tool;
    if (tool && body) { // held in the right fist, between the palm and the fingertips
      const t = tools[tool], yaw = body.at.yaw;
      t.position.copy(body.rig.at('Bip01 R Hand')).lerp(v.copy(body.rig.at('Bip01 R Finger2')), 1.05);
      t.rotation.set(0, yaw, 0);
      if (tool === 'book') { t.position.copy(body.rig.at('Bip01 R Hand')).add(v.copy(body.rig.at('Bip01 L Hand'))).multiplyScalar(0.5); t.position.x += Math.sin(yaw) * 0.1; t.position.z += Math.cos(yaw) * 0.1; t.position.y += 0.05; t.rotation.set(0.6, yaw + Math.PI, 0, 'YXZ'); }
    }
    const both = act && !seat.endsWith('/spot') ? WIDE[act] : undefined;
    for (const [k, t] of Object.entries(wide)) t.visible = !!body && k === both;
    other.visible = tool === 'dumbbell';
    if (body && (both || tool === 'dumbbell')) {
      const palm = (h: 'L' | 'R', to: THREE.Vector3) => to.copy(body.rig.at(`Bip01 ${h} Hand`)).lerp(body.rig.at(`Bip01 ${h} Finger2`), 1.05);
      if (both) {
        const t = wide[both]; palm('L', v); palm('R', across);
        t.position.copy(v).add(across).multiplyScalar(0.5); across.sub(v);
        t.rotation.set(0, Math.atan2(-across.z, across.x), 0);
        if (both === 'cloth') t.scale.set(Math.max(0.12, across.length()), 1, 1);
      } else { palm('L', other.position); other.rotation.y = body.at.yaw; }
    }
    for (const k of ['gift', 'dish'] as const) things[k].visible = !!body && thing?.kind === k;
    if (!body || !thing) return;
    const l = body.rig.at('Bip01 L Hand'), r = body.rig.at('Bip01 R Hand'), t = things[thing.kind];
    t.position.copy(l).add(r).multiplyScalar(0.5).add(new THREE.Vector3(Math.sin(body.at.yaw), 0, Math.cos(body.at.yaw)).multiplyScalar(0.1)).setY((l.y + r.y) / 2 - (thing.kind === 'gift' ? 0.06 : 0));
    t.rotation.y = body.at.yaw;
  }, -1.4);
  return <><primitive object={things.gift} /><primitive object={things.dish} />{Object.values(tools).map((t) => <primitive key={t.uuid} object={t} />)}{Object.values(wide).map((t) => <primitive key={t.uuid} object={t} />)}<primitive object={other} /></>;
}
