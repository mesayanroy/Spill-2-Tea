import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { Animals, PACE, type Animal, type AnimalKind } from '../city/life/animals';
import { CAST, Crowd, SPEED, type Act, type Figure } from '../city/life/crowd';
import { VEHICLES, Vehicles, type Vehicle, type VehicleKind } from '../city/life/vehicles';

/**
 * People, vehicles and animals of the city on an empty street.
 * /dev/life?show=vehicles&kinds=sedan,hatch&at=4,1.6,5&to=0,0.7,0&fov=50&night=0&gap=2.6&yaw=0.6&steer=0.3&brake&far=0
 * /dev/life?show=none&cabin=cab&at=0.36,1.2,-0.7&to=0,1.1,2&fov=68
 * /dev/life?show=people&who=0,1,2&act=walk&t=0.3&gap=0.5       all of them: who=all. A row of the same walk as it goes on: steps=8&dt=0.1
 * /dev/life?show=animals&beasts=dog,dog:1,cow&act=stand&gap=1     a kind and its coat. steps=8&dt=0.1 as with people
 * /dev/life?show=street&at=0,1.65,4&to=0,1.4,-30&fov=68&measure     90 people, 90 vehicles and 20 animals in sight, and what they cost
 * window.view(query) changes the picture without loading again, window.shotReady counts up when it is done.
 */
const DAY = { hdr: 'qwantani_afternoon_puresky', sun: '#fff3df', power: 4.2, env: 0.55, back: 1, fill: 0.55 }, NIGHT = { hdr: 'dikhololo_night', sun: '#9db4e8', power: 0.25, env: 0.14, back: 0.5, fill: 0.12 };
const COLOURS = [0xb3392f, 0xe9e7e1, 0x2c4a6e, 0x8d9296, 0x23262b, 0x7a5a3c, 0x3f6b57, 0xd8c9a8];
const nums = (q: URLSearchParams, k: string, or: string) => (q.get(k) ?? or).split(',').map(Number) as [number, number, number];

function run(canvas: HTMLCanvasElement): () => void {
  let q = new URLSearchParams(location.search), stop = false, ready = 0, frames = 0;
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.info.autoReset = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2500), sun = new THREE.DirectionalLight(), fill = new THREE.HemisphereLight('#f2f4f5', '#c9b294', 1), skies = new Map<string, THREE.DataTexture>();
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#77736d', roughness: 0.95 })); ground.receiveShadow = true;
  const lines = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d8d5cc', roughness: 0.9 })); lines.position.set(0, 0.004, 0); lines.receiveShadow = true;
  scene.add(sun, sun.target, fill, ground, lines);
  const vehicles = new Vehicles(), list: Vehicle[] = [], cab = new THREE.Group(); scene.add(vehicles.group, cab);
  let crowd: Crowd | null = null, zoo: Animals | null = null; const people: Figure[] = [], beasts: Animal[] = [];
  const waiting: Promise<unknown>[] = [vehicles.ready, Crowd.load().then((c) => { crowd = c; scene.add(c.group); return c.complete; }), Animals.load().then((a) => { zoo = a; scene.add(a.group); })], sky = (name: string) => { const hit = skies.get(name); if (hit) return hit; waiting.push(new HDRLoader().loadAsync(`/skies/${name}.hdr`).then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; skies.set(name, t); })); return null; };
  sky(DAY.hdr); sky(NIGHT.hdr);
  const set = () => {
    const dark = Number(q.get('night') ?? 0) > 0, L = dark ? NIGHT : DAY, s = skies.get(L.hdr) ?? null, a = nums(q, 'at', '4,1.6,5.5'), b = nums(q, 'to', '0,0.7,0'), size = Number(q.get('size') ?? 14);
    camera.fov = Number(q.get('fov') ?? 45); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); camera.position.set(...a); camera.lookAt(...b); gl.setSize(innerWidth, innerHeight, false);
    scene.environment = s; scene.background = q.has('plain') ? new THREE.Color('#c8ccd0') : s; scene.environmentIntensity = L.env; scene.backgroundIntensity = L.back;
    sun.color.set(L.sun); sun.intensity = L.power; fill.intensity = L.fill; sun.position.set(b[0] + 14, 26, b[2] + 12); sun.target.position.set(b[0], 0, b[2]);
    Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 90 }); sun.shadow.camera.updateProjectionMatrix();
    list.length = 0; cab.clear();
    if ((q.get('show') ?? 'vehicles').includes('vehicles')) {
      const kinds = (q.get('kinds') ?? 'sedan,hatch').split(',') as VehicleKind[], gap = Number(q.get('gap') ?? 0.9), back = Number(q.get('far') ?? 0); let x = 0;
      kinds.forEach((kind, i) => { const w = VEHICLES[kind].width; if (i) x += w / 2 + gap; list.push({ kind, colour: q.has('colour') ? parseInt(q.get('colour')!, 16) : COLOURS[i % COLOURS.length]!, x, y: 0, z: -back, yaw: Number(q.get('yaw') ?? 0), pitch: 0, roll: 0, run: Number(q.get('run') ?? 0.3), steer: Number(q.get('steer') ?? 0), braking: q.has('brake'), id: i * 7 + 3 }); x += w / 2; });
      if (!q.has('row')) for (const v of list) v.x -= x / 2 - VEHICLES[kinds[0]!].width / 4;
    }
    people.length = 0;
    if ((q.get('show') ?? '').includes('people')) {
      const w = q.get('who') ?? '0', who = w === 'all' ? CAST.map((_, i) => i) : w.split(',').map(Number), acts = (q.get('act') ?? 'walk').split(',') as Act[], gap = Number(q.get('gap') ?? 0.75), t = Number(q.get('t') ?? 0), steps = Number(q.get('steps') ?? 0), dt = Number(q.get('dt') ?? 0.1), yaw = Number(q.get('yaw') ?? 0), size = Number(q.get('tall') ?? 1), back = Number(q.get('far') ?? 0);
      const y = Number(q.get('up') ?? 0);
      if (steps) for (let i = 0; i < steps; i++) { const act = acts[0]!, s = t + i * dt; people.push({ who: who[0]!, act, x: (i * dt - ((steps - 1) * dt) / 2) * SPEED[act === 'jog' ? 'jog' : 'walk'], y, z: 0, yaw: Math.PI / 2, t: s, size }); }
      else who.forEach((n, i) => { const per = Number(q.get('per') ?? 14), row = Math.floor(i / per), wide = Math.min(per, who.length); people.push({ who: n, act: acts[i % acts.length]!, x: ((i % per) - (wide - 1) / 2) * gap, y, z: -back - row * 1.6, yaw, t: t + i * 0.37, size: size + (q.has('vary') ? i * 0.004 : 0) }); });
    }
    beasts.length = 0;
    if ((q.get('show') ?? '').includes('animals')) {
      const all = (q.get('beasts') ?? 'dog').split(',').map((b) => b.split(':')), acts = (q.get('act') ?? 'stand').split(',') as Animal['act'][], gap = Number(q.get('gap') ?? 1), t = Number(q.get('t') ?? 0), steps = Number(q.get('steps') ?? 0), dt = Number(q.get('dt') ?? 0.1), yaw = Number(q.get('yaw') ?? 0), back = Number(q.get('far') ?? 0), y = Number(q.get('up') ?? 0), per = Number(q.get('per') ?? 8);
      const kind = (b: string[]) => b[0] as AnimalKind, coat = (b: string[]) => Number(b[1] ?? 0);
      if (steps) for (let i = 0; i < steps; i++) { const act = acts[0]!, p = (PACE as Partial<Record<AnimalKind, { walk: number; run: number }>>)[kind(all[0]!)], v = p ? p[act === 'run' ? 'run' : 'walk'] : gap / dt; beasts.push({ kind: kind(all[0]!), coat: coat(all[0]!), act, x: (i - (steps - 1) / 2) * (act === 'walk' || act === 'run' ? dt * v : gap), y, z: 0, yaw: Math.PI / 2 + yaw, t: t + i * dt }); }
      else all.forEach((b, i) => { const wide = Math.min(per, all.length); beasts.push({ kind: kind(b), coat: coat(b), act: acts[i % acts.length]!, x: ((i % per) - (wide - 1) / 2) * gap, y, z: -back - Math.floor(i / per) * gap * 1.4, yaw, t: t + i * 0.37 }); });
    }
    if (q.get('show') === 'street') {
      const rnd = (n: number) => { const s = Math.abs(Math.sin(n * 127.1 + 3.7)) * 43758.5; return s - Math.floor(s); }, kinds: VehicleKind[] = ['sedan', 'hatch', 'auto', 'scooter', 'suv', 'taxi', 'scooter', 'bus', 'auto', 'hatch', 'van', 'bicycle', 'cab', 'sedan', 'truck', 'scooter', 'coach', 'ambulance'], lanes = [-5.4, -2, 2, 5.4], z = [6, 2, -9, -4];
      for (let i = 0; i < 90; i++) { const kind = kinds[Math.floor(rnd(i) * kinds.length)]!, l = i % 4, half = VEHICLES[kind].length / 2; z[l]! -= half; list.push({ kind, colour: COLOURS[i % COLOURS.length]!, x: lanes[l]!, y: 0, z: z[l]!, yaw: l < 2 ? 0 : Math.PI, pitch: 0, roll: 0, run: rnd(i) * 9, steer: 0, braking: i % 5 === 0, id: i }); z[l]! -= half + 1.5 + rnd(i + 50) * 7; }
      for (let i = 0; i < 90; i++) { const act: Act = (['walk', 'walk', 'walk', 'stand', 'walk', 'phone', 'talk', 'jog', 'walk', 'look'] as const)[i % 10]!; people.push({ who: i % CAST.length, act, x: (i % 2 ? 1 : -1) * (8.4 + rnd(i) * 4), y: 0, z: 1 - (i / 90) ** 1.4 * 130, yaw: act === 'talk' ? Math.PI / 2 : i % 4 < 2 ? 0 : Math.PI, t: rnd(i + 9) * 9, size: 0.95 + rnd(i + 5) * 0.1 }); }
      for (let i = 0; i < 20; i++) { const kind = (['dog', 'pigeon', 'cow', 'cat', 'pigeon', 'bird', 'dog', 'pigeon', 'bird', 'pigeon'] as const)[i % 10]!; beasts.push(kind === 'bird' ? { kind, coat: i, act: 'fly', x: (i - 10) * 4, y: 18 + i, z: -40 - i * 3, yaw: i, t: i * 1.7 } : { kind, coat: i, act: (['stand', 'eat', 'walk', 'lie'] as const)[i % 4]!, x: (i % 2 ? 1 : -1) * (7.6 + rnd(i) * 1.2), y: 0, z: -3 - i * 2.2, yaw: rnd(i) * 6, t: i * 0.7 }); }
    }
    // Someone at the wheel of everything: riders=1
    if (q.has('riders')) for (const [i, v] of list.entries()) for (const [n, s] of VEHICLES[v.kind].seats.slice(0, Number(q.get('riders'))).entries()) {
      const two = v.kind === 'scooter' || v.kind === 'auto', act: Act = n ? 'sit' : v.kind === 'bicycle' ? 'cycle' : two ? 'ride' : 'drive', S = Math.sin(v.yaw), C = Math.cos(v.yaw);
      people.push({ who: (i * 5 + n * 3 + 1) % CAST.length, act, x: v.x + s[0] * C + s[2] * S, y: v.y + s[1], z: v.z - s[0] * S + s[2] * C, yaw: v.yaw, t: act === 'cycle' ? v.run : i, size: 1 });
    }
    if (q.has('cabin')) cab.add(vehicles.cabin(q.get('cabin') as VehicleKind));
    frames = 0;
  };
  /** Milliseconds a picture takes from beginning to end, with and without all of them. */
  const cost = () => {
    const px = new Uint8Array(4), c = gl.getContext(), groups = [vehicles.group, crowd!.group, zoo!.group], go = (n: number) => { const t = performance.now(); for (let i = 0; i < n; i++) { vehicles.draw(list, list.length, camera, 0); crowd!.draw(people, people.length, camera); zoo!.draw(beasts, beasts.length, camera); gl.render(scene, camera); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, px); } return (performance.now() - t) / n; };
    go(20); const all = go(60); for (const g of groups) g.visible = false; const none = go(60); for (const g of groups) g.visible = true;
    const t = performance.now(); for (let i = 0; i < 200; i++) { vehicles.draw(list, list.length, camera, 0); crowd!.draw(people, people.length, camera); zoo!.draw(beasts, beasts.length, camera); }
    return { all: Number(all.toFixed(2)), none: Number(none.toFixed(2)), draws: Number(((performance.now() - t) / 200).toFixed(2)) };
  };
  const frame = () => {
    if (stop) return;
    requestAnimationFrame(frame);
    gl.info.reset();
    const t = performance.now(); vehicles.draw(list, list.length, camera, Number(q.get('night') ?? 0)); crowd?.draw(people, people.length, camera); zoo?.draw(beasts, beasts.length, camera); const took = performance.now() - t;
    gl.render(scene, camera);
    if (cab.children[0]?.children.length === 0) return;
    if (++frames === 12) { ready++; Object.assign(window, { shotReady: ready, shotInfo: { calls: gl.info.render.calls, tris: gl.info.render.triangles, js: Number(took.toFixed(2)), ...(q.has('measure') ? cost() : null) } }); }
  };
  void Promise.all(waiting).then(() => Promise.all(waiting)).then(() => { set(); frame(); }).catch((e: unknown) => { console.error(e); });
  Object.assign(window, { view: (query: string) => { q = new URLSearchParams(query); set(); } });
  return () => { stop = true; vehicles.dispose(); crowd?.dispose(); zoo?.dispose(); for (const s of skies.values()) s.dispose(); ground.geometry.dispose(); ground.material.dispose(); lines.geometry.dispose(); lines.material.dispose(); gl.dispose(); };
}
export function LifeLab() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => run(ref.current!), []);
  return <canvas ref={ref} style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh' }} />;
}
