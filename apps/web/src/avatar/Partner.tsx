import { useFrame } from '@react-three/fiber';
import { partnerPose } from '../net/session';
import { useStore } from '../store';
import { live } from '../world';
import { useBody } from './useBody';

export function Partner() {
  const partner = useStore((s) => s.partner);
  const body = useBody(partner?.avatar, false);
  useFrame((_, dt) => {
    live.partnerAt = performance.now();
    live.partner = partner ? partnerPose(live.partnerAt) : null;
    const p = live.partner;
    if (!body) return;
    body.root.visible = !!p;
    if (!p) return;
    body.root.position.set(p.x, p.y, p.z);
    body.update(Math.min(dt, 0.1), { ...p, talk: live.talk.partner });
  }, -2);
  return body && partner ? <primitive object={body.root} /> : null;
}
