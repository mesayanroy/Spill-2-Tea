import { doing, objectById, type HouseObject } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { beat, jabs, turns } from '../avatar/actors';
import { live, serverNow } from '../world';
import { bar, guitarBody } from './extras';
import { barbell } from './gym';
import { Kit } from './kit';
import { M, paint } from './materials';
import type { Who } from './oven';

type Bike = { x: number; seat: string };
const BIKES: Bike[] = [{ x: -0.45, seat: 'bikes/a' }, { x: 0.45, seat: 'bikes/b' }];
const crank = (k: Kit, x = 0, y = 0) => { const steel = paint('#c3c8ca', 0.25, 0.9); for (const s of [-1, 1]) { bar(k, steel, [x + s * 0.07, y, 0], [x + s * 0.07, y + s * -0.15, 0], 0.011); k.box(paint('#2d3033', 0.45, 0.4), 0.1, 0.022, 0.08, [x + s * 0.13, y + s * -0.15 - 0.011, 0], 0.006); } k.put(steel, new THREE.CylinderGeometry(0.06, 0.06, 0.02, 24), [x + 0.075, y, 0], [0, 0, Math.PI / 2]); };
const sledge = (k: Kit) => { k.box(paint('#232426', 0.7), 0.3, 0.05, 0.24, [0, 0.27, 0], 0.024); k.box(paint('#2d3033', 0.45, 0.4), 0.16, 0.03, 0.16, [0, 0.245, 0], 0.008); };
const HELD: [number, number, number] = [0, 0.5, 0.66];
const handle = (k: Kit, [x, y, z] = [0, 0, 0]) => { k.put(paint('#2a2b2e', 0.6), new THREE.CylinderGeometry(0.015, 0.015, 0.5, 14), [x!, y!, z!], [0, 0, Math.PI / 2]); };
/** The bag, hanging from y. */
const sack = (k: Kit, y = 0) => {
  k.rod(paint('#7d2f45', 0.45), 0.17, 1.12, [0, y - 1.36, 0], 0.17, undefined, 36); for (const h of [-1.3, -0.82, -0.32]) k.put(paint('#2a2b2e', 0.6), new THREE.CylinderGeometry(0.173, 0.173, 0.05, 36), [0, y + h, 0]);
  k.put(paint('#6b2839', 0.5), new THREE.SphereGeometry(0.17, 30, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.24, 1), [0, y - 0.24, 0]); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; bar(k, M.iron, [Math.sin(a) * 0.14, y - 0.23, Math.cos(a) * 0.14], [0, y, 0], 0.006, 6); } k.put(paint('#e9e0cf', 0.8), new THREE.CylinderGeometry(0.1715, 0.1715, 0.16, 36, 1, true), [0, y - 0.62, 0]);
};
const made = (f: (k: Kit) => void) => { const k = new Kit(); f(k); return new THREE.Group().add(...k.build(true)); };
const at = (o: HouseObject, ...parts: THREE.Object3D[]) => { const g = new THREE.Group().add(...parts); g.position.set(...(o.at as [number, number, number])); g.rotation.y = o.yaw; g.userData.room = o.room; return g; };
/** Who is at this place and busy with it. */
const using = (seat: string, hands: string): Who | null => (['me', 'partner'] as const).find((w) => live.seat[w] === seat && doing(live.busy[w] || live.pair?.action || '')?.hands === hands) ?? null;

/** The parts of the gym that move: bars that wait on their rack, pedals, the rowing seat, the bag. And the guitar, off its stand while someone plays. */
export function GymMoves() {
  const all = useMemo(() => {
    const rack = objectById('squat_rack')!, bench = objectById('bench_press')!, floor = objectById('deadlift_bar')!, bikes = objectById('bikes')!, rower = objectById('rower')!, bag = objectById('punch_bag')!, guitar = objectById('guitar')!;
    const rests = [[rack, 1.256, rack.model.size[2] / 2 + 0.025, 'squat'], [bench, 1.036, -bench.model.size[2] / 2 + 0.23, 'bench'], [floor, 0.236, 0, 'lift']] as const;
    const bars = rests.map(([o, y, z, hands]) => ({ g: at(o, made((k) => { barbell(k, y, z); })), seat: `${o.id}/lift`, hands }));
    const cranks = BIKES.map(({ x, seat }) => { const g = made((k) => { crank(k); }); g.position.set(x, 0.31, 0); return { g, seat }; });
    const sled = made(sledge), grip = made((k) => { handle(k); }), strap = made((k) => { k.box(paint('#2d3033', 0.45, 0.4), 0.02, 0.004, 1, [0, -0.002, 0.5], 0.001); });
    grip.position.set(...HELD);
    const swing = made((k) => { sack(k); });
    swing.position.y = bag.model.size[1];
    // Most of the time nobody trains. Then all of it is one mesh.
    const still = made((k) => { for (const [o, y, z] of rests) { k.at(o); barbell(k, y, z); } k.at(bikes); for (const { x } of BIKES) crank(k, x, 0.31); k.at(rower); sledge(k); handle(k, HELD); k.at(bag); sack(k, bag.model.size[1]); });
    const resting = made((k) => { guitarBody(k, 0, 0, 0); }), gx = guitar.model.size[0] / 2 - 0.24; resting.position.set(gx, 0.38, 0.04); resting.rotation.set(-0.2, 0, Math.PI / 2, 'XYZ');
    return { still, bars, cranks, sled, grip, strap, swing, resting, bikes: at(bikes, ...cranks.map((c) => c.g)), rower: at(rower, sled, grip, strap), bag: at(bag, swing), guitar: at(guitar, resting), v: new THREE.Vector3(), drum: new THREE.Vector3(0, 0.44, rower.model.size[2] / 2 - 0.42), hang: 0 };
  }, []);
  useFrame((_, dt) => {
    all.guitar.visible = live.visible.has('studio') && !using('guitar/stool', 'strum');
    const seen = live.visible.has('gym');
    const busy = all.hang > 0.002 || (['me', 'partner'] as const).some((w) => /^(squat_rack|bench_press|deadlift_bar|bikes|rower|punch_bag)\//.test(live.seat[w]));
    all.still.visible = seen && !busy;
    for (const g of [all.bikes, all.rower, all.bag]) g.visible = seen && busy;
    for (const b of all.bars) b.g.visible = seen && busy && !using(b.seat, b.hands);
    if (!seen || !busy) return;
    for (const c of all.cranks) if (using(c.seat, 'cycle')) c.g.rotation.x = turns() * Math.PI * 2;
    const who = using('rower/seat', 'row'), body = who && live.body[who], k = body ? beat(2.8) : 0;
    all.sled.position.z = -0.3 * k; all.grip.visible = !body;
    const end = all.v.copy(all.grip.position);
    if (body) all.rower.worldToLocal(end.copy(body.rig.at('Bip01 L Hand')).add(body.rig.at('Bip01 R Hand')).multiplyScalar(0.5));
    all.strap.position.copy(end); all.strap.scale.z = Math.max(0.05, end.distanceTo(all.drum)); all.rower.updateMatrixWorld(); all.strap.lookAt(all.rower.localToWorld(all.drum.clone()));
    // Pushed by each punch, held a little by whoever stands behind it, and back to rest by itself.
    const hit = using('punch_bag/hit', 'box'), j = jabs(), t = serverNow() / 1000;
    all.hang += ((hit ? 0.05 + 0.06 * Math.max(j.l, j.r) : 0) * (live.pair?.action === 'box' ? 0.5 : 1) - all.hang) * (1 - Math.exp(-7 * dt));
    all.swing.rotation.set(-all.hang, 0, hit ? 0.02 * Math.sin(t * 2.1) : 0);
  }, -1.2);
  return <>{[all.still, ...all.bars.map((b) => b.g), all.bikes, all.rower, all.bag, all.guitar].map((g) => <primitive key={g.uuid} object={g} />)}</>;
}
