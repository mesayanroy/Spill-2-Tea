import { OBJECTS, ROOMS, ceilingHeight, objectById, type HouseObject } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { tell } from '../store';
import { live, serverNow } from '../world';
import { Kit } from './kit';
import { M, glow, lit, paint } from './materials';
import { HOLLOW } from './models';
import { DING, baking, busyFor, loading } from './oven';

const at = (o: HouseObject, ...parts: THREE.Object3D[]) => { const g = new THREE.Group().add(...parts); g.position.set(o.at[0], o.at[1], o.at[2]); g.rotation.y = o.yaw; g.userData.room = o.room; return g; };
const pivot = (x: number, y: number, z: number, build: (k: Kit) => void) => { const k = new Kit(), g = new THREE.Group(); build(k); g.add(...k.build()); g.position.set(x, y, z); return g; };
let soft: THREE.Texture | null = null;
/** A round, soft spot of light. Added on top of what is there, so it costs no real lamp. */
function halo(): THREE.Texture {
  if (soft) return soft;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return (soft = new THREE.CanvasTexture(c));
}
const beam = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, map: halo(), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

/** How far the fridge stands open, 0 to 1. The notes on its door move with it. */
export const fridge = { open: 0, hinge: 0.36, back: 0.275 };

function kitchen() {
  const stove = objectById('stove')!, cold = objectById('fridge')!, dish = objectById('counter_left')!;
  const green = paint(stove.model.colour!, 0.55), [, , sd] = stove.model.size, oven = HOLLOW.oven, wash = HOLLOW.dishwasher, [fw, fh, fd] = cold.model.size;
  const ovenDoor = pivot(0, oven.y, sd / 2 - 0.008, (k) => {
    for (const x of [-1, 1]) k.box(green, 0.075, oven.high, 0.026, [x * (oven.wide / 2 - 0.0375), 0, 0], 0.004);
    k.box(green, oven.wide - 0.15, 0.09, 0.026, [0, 0, 0], 0.004); k.box(green, oven.wide - 0.15, 0.1, 0.026, [0, oven.high - 0.1, 0], 0.004);
    k.box(M.brass, 0.46, 0.014, 0.02, [0, oven.high - 0.055, 0.036], 0.005); for (const x of [-0.2, 0.2]) k.box(M.brass, 0.014, 0.012, 0.03, [x, oven.high - 0.054, 0.02], 0.003);
  });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(oven.wide - 0.15, oven.high - 0.19), new THREE.MeshStandardMaterial({ color: '#191411', transparent: true, opacity: 0.42, roughness: 0.08, depthWrite: false }));
  pane.position.set(0, 0.09 + (oven.high - 0.19) / 2, 0.006); ovenDoor.add(pane);
  const rack = pivot(0, oven.y + 0.14, 0, (k) => { for (let i = 0; i < 9; i++) k.rod(M.iron, 0.003, 0.42, [-0.24 + i * 0.06, -0.21, 0.02], 0.003, [Math.PI / 2, 0, 0], 6); for (const z of [-0.18, 0.22]) k.rod(M.iron, 0.004, 0.54, [0, -0.27, z], 0.004, [0, 0, Math.PI / 2], 6); });
  const tin = pivot(0, 0, 0, (k) => { k.box(paint('#5b5e63', 0.35, 0.7), 0.25, 0.055, 0.14, [0, 0, 0], 0.012); });
  const dough = new THREE.Mesh(new THREE.SphereGeometry(0.5, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.85 }));
  dough.position.y = 0.05; tin.add(dough);
  const fridgeDoor = pivot(fridge.hinge, 0, fridge.back, (k) => {
    const c = paint(cold.model.colour!, 0.35), white = paint('#fdfaf2', 0.4), tall = fh - 0.69;
    k.box(c, fw - 0.006, tall - 0.006, 0.055, [-fw / 2, 0.692, 0.03], 0.016); k.box(white, fw - 0.06, tall - 0.06, 0.012, [-fw / 2, 0.72, -0.002], 0.006);
    k.rod(M.brass, 0.009, 0.4, [-fw + 0.07, 0.78, 0.085]); for (const y of [0.8, 1.16]) k.box(M.brass, 0.012, 0.012, 0.04, [-fw + 0.07, y, 0.064], 0.002);
    for (const y of [0.8, 1.12, 1.44]) { k.box(paint('#cfe3e2', 0.1), fw - 0.12, 0.07, 0.008, [-fw / 2, y, -0.075], 0.003); k.box(white, fw - 0.12, 0.01, 0.075, [-fw / 2, y, -0.04], 0.002); for (let i = 0; i < 4; i++) if ((i + Math.round(y * 10)) % 4) k.rod(paint(['#c4703f', '#e8c98a', '#6f9c4a', '#a8323a'][(i + Math.round(y * 7)) % 4]!, 0.25), 0.028, 0.14 + (i % 2) * 0.05, [-fw / 2 - 0.2 + i * 0.13, y + 0.01, -0.038], 0.02); }
  });
  const washDoor = pivot(0, wash.y, sd / 2 - 0.008, (k) => { k.box(paint(dish.model.colour!, 0.55), wash.wide, wash.high, 0.026, [0, 0, 0], 0.004); k.box(paint('#c3c8ca', 0.3, 0.8), wash.wide - 0.04, wash.high - 0.04, 0.004, [0, 0.02, -0.015], 0.001); k.box(M.brass, wash.wide - 0.2, 0.014, 0.02, [0, wash.high - 0.06, 0.034], 0.005); });
  const crockery = pivot(0, wash.y + 0.06, 0, (k) => { for (let i = 0; i < 8; i++) k.put(paint(i % 3 ? '#e9e0cf' : '#c8714d', 0.35), new THREE.CylinderGeometry(0.11, 0.1, 0.01, 26), [-0.25 + i * 0.07, 0.11, 0], [0.12, 0, Math.PI / 2 - 0.12]); for (let i = 0; i < 6; i++) k.rod(paint('#cfe3e2', 0.08), 0.028, 0.1, [-0.24 + i * 0.095, 0.32, 0.05], 0.032); for (const y of [0, 0.3]) for (const z of [-0.2, 0.2]) k.rod(M.iron, 0.004, 0.6, [0, y - 0.3, z], 0.004, [0, 0, Math.PI / 2], 6); });
  void fd;
  return { ovenDoor, rack, tin, dough: dough.material, fridgeDoor, washDoor, crockery, groups: [at(stove, ovenDoor, rack), at(cold, fridgeDoor), at(dish, washDoor, crockery)], stove };
}

/** Two places laid across from each other. */
function tableForTwo(): THREE.Group {
  const o = objectById('table_set')!, k = new Kit(), steel = paint('#c9ccce', 0.25, 0.9);
  for (const s of [-1, 1]) {
    const x = -0.65, z = s * 0.29;
    k.box(paint('#e2d6c2', 0.95), 0.44, 0.004, 0.3, [x, 0, z], 0.001);
    k.turned(paint('#e9e0cf', 0.35), [[0, 0.004], [0.08, 0.004], [0.12, 0.016], [0.118, 0.019], [0.078, 0.009], [0, 0.009]], [x, 0, z], 40);
    k.box(paint('#a5573c', 0.95), 0.05, 0.007, 0.16, [x - s * 0.17, 0.004, z], 0.002);
    k.box(steel, 0.008, 0.003, 0.15, [x - s * 0.17, 0.012, z], 0.001); k.box(steel, 0.026, 0.003, 0.045, [x - s * 0.17, 0.012, z - s * 0.075], 0.001); // fork, on their left
    k.box(steel, 0.013, 0.003, 0.18, [x + s * 0.155, 0.005, z], 0.001); k.box(steel, 0.007, 0.003, 0.13, [x + s * 0.18, 0.005, z], 0.001); k.put(steel, new THREE.SphereGeometry(0.018, 14, 8).scale(1, 0.25, 1.4), [x + s * 0.18, 0.008, z - s * 0.07]);
    k.turned(paint('#dcecec', 0.05), [[0, 0], [0.03, 0], [0.036, 0.1], [0.033, 0.1], [0.028, 0.012], [0, 0.01]], [x + s * 0.2, 0.004, z - s * 0.14], 26);
  }
  return at(o, ...k.build());
}

/** What a desk shows: faces while in a meeting, a page of work otherwise. */
class Monitor {
  readonly group: THREE.Group;
  private screens: { g: CanvasRenderingContext2D; t: THREE.CanvasTexture }[] = [];
  private last = 0;
  constructor(readonly desk: HouseObject) {
    const [, h, d] = desk.model.size;
    this.group = at(desk);
    for (const x of [-1, 1]) {
      const c = document.createElement('canvas'); c.width = 320; c.height = 184;
      const t = new THREE.CanvasTexture(c), m = new THREE.Mesh(new THREE.PlaneGeometry(0.575, 0.325), new THREE.MeshBasicMaterial({ map: t, color: '#c9c9c9' })), turn = x * -0.16;
      t.colorSpace = THREE.SRGBColorSpace;
      m.position.set(x * 0.31 + Math.sin(turn) * 0.0135, h + 0.305, -d / 2 + 0.16 + Math.cos(turn) * 0.0135); m.rotation.y = turn;
      this.group.add(m); this.screens.push({ g: c.getContext('2d')!, t });
    }
  }
  update(now: number) {
    const chair = this.desk.id.replace('desk', 'desk_chair'), who = (['me', 'partner'] as const).find((w) => live.seat[w].startsWith(chair) && ['work', 'meeting'].includes(live.busy[w]));
    this.group.visible = !!who && live.visible.has(this.desk.room);
    if (!this.group.visible || now - this.last < 125) return;
    this.last = now;
    if (live.busy[who!] === 'meeting') { this.faces(now / 1000); this.page(this.screens[1]!.g, now / 1000, true); } else { this.page(this.screens[0]!.g, now / 1000, false); this.page(this.screens[1]!.g, now / 1000 + 40, true); }
    for (const s of this.screens) s.t.needsUpdate = true;
  }
  private faces(t: number) {
    const g = this.screens[0]!.g, speaker = Math.floor(t / 4) % 4;
    g.fillStyle = '#23211f'; g.fillRect(0, 0, 320, 184);
    for (const [i, [wall, shirt, skin, hair]] of ([['#7d8f86', '#a5573c', '#a9704a', '#241a16'], ['#c9a77a', '#34507a', '#e0b08c', '#6b4630'], ['#5f6f86', '#d8b45a', '#7a4b33', '#17120f'], ['#a98a96', '#4f7a45', '#caa07c', '#8a8580']] as const).entries()) {
      const x = 6 + (i % 2) * 156, y = 6 + Math.floor(i / 2) * 88, nod = Math.sin(t * (1.1 + i * 0.3) + i) * 1.6, says = i === speaker ? 1.5 + 2.5 * Math.abs(Math.sin(t * 9)) : 1;
      g.save(); g.beginPath(); g.rect(x, y, 152, 84); g.clip();
      g.fillStyle = wall; g.fillRect(x, y, 152, 84);
      g.fillStyle = shirt; g.beginPath(); g.ellipse(x + 76, y + 92, 42, 28, 0, 0, 7); g.fill();
      g.fillStyle = hair; g.beginPath(); g.ellipse(x + 76, y + 38 + nod, 21, 25, 0, 0, 7); g.fill();
      g.fillStyle = skin; g.fillRect(x + 69, y + 56, 14, 14); g.beginPath(); g.ellipse(x + 76, y + 43 + nod, 16, 20, 0, 0, 7); g.fill();
      g.fillStyle = '#2a201b'; for (const e of [-6, 6]) { g.beginPath(); g.arc(x + 76 + e, y + 40 + nod, 1.7, 0, 7); g.fill(); }
      g.beginPath(); g.ellipse(x + 76, y + 53 + nod, 4.5, says, 0, 0, 7); g.fill(); g.restore();
      if (i === speaker) { g.strokeStyle = '#8fd0a0'; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, 149, 81); }
    }
  }
  private page(g: CanvasRenderingContext2D, t: number, light: boolean) {
    g.fillStyle = light ? '#f4efe4' : '#22262b'; g.fillRect(0, 0, 320, 184); g.fillStyle = light ? '#d9cdb8' : '#31373d'; g.fillRect(0, 0, 320, 16);
    const typed = 160 + (Math.floor(t * 9) % 300), ink = light ? ['#5a5148', '#a5573c', '#34507a'] : ['#d8c08a', '#8fb7c9', '#c98f73', '#9dbb8a'];
    for (let i = 0, left = typed; i < 14 && left > 0; i++) { let x = 12 + (light ? 0 : ((i * 7) % 3) * 12); for (let j = 0; j < 4 && left > 0; j++) { const w = 18 + ((i * 31 + j * 17) % 44), n = Math.min(w, left * 1.4); g.fillStyle = ink[(i * 3 + j) % ink.length]!; g.fillRect(x, 26 + i * 11, n, 4.5); x += w + 7; left -= w / 1.4; } }
  }
}

/** Slow coloured spots over the dance floor, and a mirror ball to throw them. */
function lightShow() {
  const r = ROOMS.ball_room[0]!, top = ceilingHeight('ball_room'), cx = (r[0] + r[2]) / 2, cz = (r[1] + r[3]) / 2, g = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 4).toNonIndexed(), new THREE.MeshStandardMaterial({ color: '#dfe3e6', metalness: 1, roughness: 0.12, flatShading: true }));
  ball.geometry.computeVertexNormals(); ball.position.set(cx, top - 0.75, cz);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.6, 6), M.brass); rod.position.set(cx, top - 0.3, cz);
  const colours = ['#ff7a5c', '#ffc45c', '#7fd4ff', '#d58bff', '#8affb0', '#ff8fc0'], disc = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const cone = new THREE.CylinderGeometry(0.02, 0.5, 1, 24, 1, true).translate(0, -0.5, 0);
  const spots = colours.map((c, i) => { const m = new THREE.Mesh(disc, beam(c, 0.8)), ray = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.position.y = 0.02 + i * 0.001; ray.position.copy(ball.position); return { m, ray, i }; });
  const flecks = Array.from({ length: 46 }, (_, i) => { const m = new THREE.Mesh(disc, beam('#fff0d0', 0.55)); m.scale.setScalar(0.12 + (i % 4) * 0.03); m.position.y = 0.03; return { m, a: i * 2.399, far: 0.6 + 4.6 * Math.sqrt(i / 46) }; });
  const show = new THREE.Group().add(...spots.flatMap((s) => [s.m, s.ray]), ...flecks.map((f) => f.m));
  g.add(ball, rod, show);
  const down = new THREE.Vector3(0, -1, 0), to = new THREE.Vector3(), inX = (x: number) => THREE.MathUtils.clamp(x, r[0] + 0.7, r[2] - 0.7), inZ = (z: number) => THREE.MathUtils.clamp(z, r[1] + 0.7, r[3] - 0.7);
  return { g, update(now: number, k: number) {
    g.visible = live.visible.has('ball_room'); show.visible = k > 0.02;
    if (!g.visible || !show.visible) return;
    const t = (now % 3.6e6) / 1000;
    ball.rotation.y = t * 0.35;
    for (const { m, ray, i } of spots) {
      const x = inX(cx + 4.2 * Math.sin(t * (0.21 + i * 0.03) + i * 1.9)), z = inZ(cz + 2.2 * Math.sin(t * (0.27 + i * 0.025) + i * 2.7)), s = 1.5 + 0.35 * Math.sin(t * 0.8 + i);
      m.position.x = x; m.position.z = z; m.scale.set(s, 1, s); m.material.opacity = 0.75 * k;
      to.set(x, 0.02, z).sub(ray.position); const far = to.length(); ray.scale.set(s * 0.9, far, s * 0.9); ray.quaternion.setFromUnitVectors(down, to.normalize()); ray.material.opacity = 0.045 * k;
    }
    for (const { m, a, far } of flecks) { const x = cx + Math.cos(a + t * 0.12) * far, z = cz + Math.sin(a + t * 0.12) * far * 0.75; m.visible = x > r[0] + 0.2 && x < r[2] - 0.2 && z > r[1] + 0.2 && z < r[3] - 0.2; m.position.x = x; m.position.z = z; m.material.opacity = 0.5 * k; }
  } };
}

/** Doors, racks, screens and lights that move by themselves or with somebody's hands. */
export function Moving() {
  const all = useMemo(() => {
    const flame = objectById('candles')!, light = at(flame), pool = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.95).rotateX(-Math.PI / 2), beam('#ffb25e', 0.3)), air = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: '#ffb25e', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.3 }));
    pool.position.y = 0.008; air.position.y = 0.26; air.scale.setScalar(0.65); light.add(pool, air);
    return { kitchen: kitchen(), table: tableForTwo(), flame: lit('candles'), light, pool, air, monitors: OBJECTS.filter((o) => o.model.kind === 'desk').map((o) => new Monitor(o)), show: lightShow(), bulb: glow('#ffdca8', 1) };
  }, []);
  const s = useRef({ table: 0, candles: 0, show: 0, ding: false });
  useFrame((_, dt) => {
    const now = serverNow(), k = all.kitchen, ease = (from: number, on: boolean | undefined, rate: number) => from + ((on ? 1 : 0) - from) * (1 - Math.exp(-rate * dt));
    for (const g of k.groups) g.visible = live.visible.has(g.userData.room);
    fridge.open = ease(fridge.open, live.on.get('fridge'), 5);
    k.fridgeDoor.rotation.y = fridge.open * 1.5;
    lit('fridge').emissiveIntensity = 0.75 * Math.min(1, fridge.open * 3);

    const cake = busyFor('bake'), b = baking(cake?.t ?? 1e3), body = cake && live.body[cake.who];
    k.ovenDoor.rotation.x = b.door * 1.5; k.rack.position.z = b.rack * 0.3;
    lit('oven').emissive.set('#ff8a3c'); lit('oven').emissiveIntensity = b.glow * 1.1;
    k.tin.visible = !!cake && !!body;
    if (cake && body) {
      if (b.inside) { if (k.tin.parent !== k.rack) { k.rack.add(k.tin); k.tin.position.set(0, 0.03, 0); k.tin.rotation.y = 0; } }
      else {
        if (k.tin.parent !== root.current) root.current?.add(k.tin);
        const l = body.rig.at('Bip01 L Hand').clone(), r = body.rig.at('Bip01 R Hand');
        k.tin.position.copy(l.add(r).multiplyScalar(0.5)); k.tin.position.x += Math.sin(body.at.yaw) * 0.1; k.tin.position.z += Math.cos(body.at.yaw) * 0.1; k.tin.rotation.y = body.at.yaw;
      }
      k.tin.children.at(-1)!.scale.set(0.23, 0.03 + 0.11 * b.rise, 0.125);
      k.dough.color.set('#f2e6b8').lerp(new THREE.Color('#c9812e'), b.rise);
      if (cake.who === 'me' && cake.t >= DING && !s.current.ding) tell('Ding. It smells of lemon.');
    }
    s.current.ding = !!cake && cake.t >= DING;

    const wash = busyFor('load'); // the plates wait inside while it runs
    k.washDoor.rotation.x = (wash ? loading(wash.t) : 0) * 1.45;
    k.crockery.visible = !!wash; k.crockery.position.z = wash ? loading(wash.t) * 0.22 : 0;
    lit('counter_left').emissiveIntensity = live.on.get('counter_left') ? 1.2 + 0.6 * Math.sin(now / 400) : 0;

    const inside = live.visible.has('living_room');
    s.current.table = ease(s.current.table, live.on.get('dining_table'), 7);
    all.table.visible = inside && s.current.table > 0.03; all.table.position.y = 0.75 + 0.06 * (1 - s.current.table);
    s.current.candles = ease(s.current.candles, live.on.get('candles'), 5);
    const flick = 0.88 + 0.12 * Math.sin(now / 83) * Math.sin(now / 47 + 1);
    all.flame.visible = s.current.candles > 0.04; all.flame.emissiveIntensity = 6 * s.current.candles * flick;
    all.light.visible = inside && s.current.candles > 0.04; all.pool.material.opacity = 0.3 * s.current.candles * flick; all.air.material.opacity = 0.32 * s.current.candles * flick;
    for (const m of all.monitors) m.update(now);
    s.current.show = ease(s.current.show, live.on.get('party_lights'), 3);
    all.show.update(now, s.current.show);
  });
  const root = useRef<THREE.Group>(null);
  return <group ref={root}>{all.kitchen.groups.map((g) => <primitive key={g.uuid} object={g} />)}<primitive object={all.table} /><primitive object={all.light} />{all.monitors.map((m) => <primitive key={m.desk.id} object={m.group} />)}<primitive object={all.show.g} /></group>;
}
