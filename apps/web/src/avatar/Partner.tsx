import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { partnerPose } from '../net/session';
import { prepare } from '../scene/Warmup';
import { get, useStore } from '../store';
import { live } from '../world';
import { driveOf, talkOf } from './actors';
import { useBody } from './useBody';

export function Partner({ effects }: { effects: boolean }) {
  const partner = useStore((s) => s.partner), look = useStore((s) => s.looks.partner);
  const body = useBody(partner?.avatar, false);
  const { gl, scene, camera } = useThree(), shown = useRef(false);
  useEffect(() => {
    if (!body) return;
    // Someone who arrives later is prepared first, so their coming never freezes the house.
    shown.current = !get().ready;
    if (!shown.current) { const show = () => { shown.current = true; }; prepare(gl, body.root, camera, scene, effects).then(show, show); }
    live.body.partner = body; live.bodies.push(body);
    return () => { live.body.partner = null; live.bodies = live.bodies.filter((b) => b !== body); };
  }, [body, gl, scene, camera, effects]);
  useEffect(() => { body?.wear(look); }, [body, look]);
  useFrame((_, dt) => {
    live.partnerAt = performance.now();
    live.partner = partner ? partnerPose(live.partnerAt) : null;
    const p = live.partner;
    if (!body) return;
    body.root.visible = !!p && shown.current;
    if (p) body.update(Math.min(dt, 0.1), { ...driveOf('partner', p), talk: talkOf('partner') });
  }, -2);
  return body && partner ? <primitive object={body.root} /> : null;
}
