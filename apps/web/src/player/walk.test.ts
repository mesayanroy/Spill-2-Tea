import RAPIER from '@dimforge/rapier3d-compat';
import { ROOM_IDS, sameFlight, standingPlace, walkRoute } from '@s2t/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { colliderBoxes } from './boxes';

/** The same capsule and walls as in the game, stepped without a browser: every room to every other room. */
describe('walking with collisions', () => {
  beforeAll(() => RAPIER.init());
  it('reaches every room from every room without getting stuck', () => {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    for (const b of colliderBoxes()) world.createCollider(RAPIER.ColliderDesc.cuboid(...b.s).setTranslation(...b.p));
    const me = world.createCollider(RAPIER.ColliderDesc.capsule(0.6, 0.24));
    const ctl = world.createCharacterController(0.015);
    world.step();
    const stuck: string[] = [];
    for (const from of ROOM_IDS) for (const to of ROOM_IDS) {
      if (from === to) continue;
      const start = standingPlace(from);
      let [x, z] = [start.x, start.z];
      for (const p of walkRoute(from, to)) {
        if (Math.hypot(p.x - x, p.z - z) > 20 && sameFlight({ x, z }, p)) { x = p.x; z = p.z; continue; } // halfway down the stairs
        let left = Math.hypot(p.x - x, p.z - z) / 0.1 + 40;
        while (Math.hypot(p.x - x, p.z - z) > 0.18 && left-- > 0) {
          const d = Math.hypot(p.x - x, p.z - z), k = Math.min(0.1, d) / d;
          me.setTranslation({ x, y: 0.89, z });
          ctl.computeColliderMovement(me, { x: (p.x - x) * k, y: 0, z: (p.z - z) * k });
          const m = ctl.computedMovement();
          x += m.x; z += m.z;
        }
        if (left <= 0) { stuck.push(`${from} -> ${to} at ${x.toFixed(2)},${z.toFixed(2)}`); break; }
      }
    }
    expect(stuck).toEqual([]);
  });
});
