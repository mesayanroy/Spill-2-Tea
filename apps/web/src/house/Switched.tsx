import { OBJECTS, OPEN_ROOMS, ROOM_IDS, objectById, toHouse, type HouseObject } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { live, serverNow } from '../world';
import { fabric, lampGlass, lit } from './materials';
import { bathFoam, Steam } from './water';

const full: Partial<Record<HouseObject['model']['kind'], number>> = { lamp: 1.1, nightstand: 1, tv: 1.15, washer: 1.6, mandir: 6 };

/** What the television shows: the sea at sunset. Drawn a few times a second, on a small canvas. */
class Film {
  readonly texture: THREE.CanvasTexture;
  private g: CanvasRenderingContext2D;
  private last = 0;
  constructor() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 144;
    this.g = c.getContext('2d')!; this.texture = new THREE.CanvasTexture(c); this.texture.colorSpace = THREE.SRGBColorSpace; this.draw(0);
  }
  tick(now: number) { if (now - this.last > 110) { this.last = now; this.draw(now / 1000); } }
  private draw(t: number) {
    const g = this.g, sky = g.createLinearGradient(0, 0, 0, 88), sun = 74 + 6 * Math.sin(t / 40);
    sky.addColorStop(0, '#3b3a6b'); sky.addColorStop(0.55, '#d0694a'); sky.addColorStop(1, '#f7c46c');
    g.fillStyle = sky; g.fillRect(0, 0, 256, 88);
    g.fillStyle = '#fff0c2'; g.beginPath(); g.arc(150, sun, 17, 0, 7); g.fill();
    for (let i = 0; i < 4; i++) { const x = ((t * (3 + i) + i * 80) % 330) - 40; g.fillStyle = 'rgba(255,214,170,.35)'; g.beginPath(); g.ellipse(x, 22 + i * 12, 30, 3.5, 0, 0, 7); g.fill(); }
    g.fillStyle = '#2d2f58'; g.fillRect(0, 88, 256, 56);
    for (let i = 0; i < 90; i++) { const y = 89 + ((i * 37) % 55), near = 1 - Math.abs(((i * 53) % 90) / 45 - 1), x = 150 + Math.sin(i * 12.9 + t * (0.7 + (i % 5) * 0.15)) * (20 + (y - 88) * 1.4); g.fillStyle = `rgba(255,${170 + ((i * 7) % 60)},110,${0.2 + 0.5 * near})`; g.fillRect(x, y, 5 + (y - 88) * 0.25, 1.4); }
    const bx = 60 + ((t * 2) % 90); g.fillStyle = '#1d1c33'; g.beginPath(); g.moveTo(bx - 13, 90); g.lineTo(bx + 13, 90); g.lineTo(bx + 9, 95); g.lineTo(bx - 9, 95); g.fill(); g.beginPath(); g.moveTo(bx, 88); g.lineTo(bx, 62); g.lineTo(bx + 13, 86); g.fill();
    this.texture.needsUpdate = true;
  }
}

/** The turning load of a washing machine, seen through its door. */
function drum(o: HouseObject): THREE.Group {
  const g = new THREE.Group(), turn = new THREE.Group();
  turn.name = 'turn';
  for (const [i, c] of ['#c4703f', '#efe8db', '#34507a', '#c4455a', '#e2c88f'].entries()) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8).scale(1.2, 0.8, 0.25), fabric(c)), a = i * 1.26;
    m.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0); m.rotation.z = a; turn.add(m);
  }
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.19, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.24, 1).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#cfe3e6', transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false }));
  g.add(turn, glass);
  g.position.set(...toHouse(o, [0, 0.42, o.model.size[2] / 2 + 0.004])); g.rotation.y = o.yaw;
  return g;
}

/** Everything that can be on or off, apart from curtains, which hang with the windows. */
export function Switched() {
  const all = useMemo(() => {
    const film = new Film(), screen = lit('tv');
    film.texture.wrapS = film.texture.wrapT = THREE.RepeatWrapping; film.texture.repeat.set(1 / 1.62, 1 / 0.91); film.texture.offset.set(0.5, -0.77 / 0.91); // the kit measures in metres
    screen.emissiveMap = film.texture; screen.emissive.set('#ffffff'); screen.roughness = 0.12;
    const at = objectById('film_screen')!, [W, H] = at.model.size, picture = new THREE.MeshStandardMaterial({ color: '#f6f2e8', roughness: 0.95, emissive: '#ffffff', emissiveMap: film.texture, emissiveIntensity: 0 });
    const cloth = new THREE.PlaneGeometry(W, H).translate(0, -H / 2, 0), uv = cloth.attributes.uv!;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - 0.5) * 1.62, uv.getY(i) * 0.91 + 0.77); // the same film as on the television
    const sheet = new THREE.Mesh(cloth, picture), bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, W + 0.04, 14).rotateZ(Math.PI / 2), fabric('#3b3b40')), big = new THREE.Group();
    sheet.castShadow = true; big.position.set(at.at[0], at.at[1] + H + 0.01, at.at[2] + 0.01); big.rotation.y = at.yaw; big.add(sheet, bar);
    return {
      big: { g: big, sheet, bar, picture, H, lens: lit('projector') }, film, k: new Map<string, number>(),
      parts: OBJECTS.filter((o) => o.power && full[o.model.kind] !== undefined).map((o) => ({ o, m: lit(o.id), most: full[o.model.kind]! })),
      rooms: ROOM_IDS.filter((r) => !OPEN_ROOMS.has(r)).map((r) => ({ id: `light_${r}`, m: lampGlass(`light_${r}`) })),
      drums: OBJECTS.filter((o) => o.model.kind === 'washer').map((o) => ({ o, g: drum(o), speed: 0 })),
      taps: OBJECTS.filter((o) => o.model.kind === 'basin').flatMap((o) => o.anchors.map((a) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.004, 0.13, 10), new THREE.MeshStandardMaterial({ color: '#dff0f4', transparent: true, opacity: 0.55, roughness: 0.05 })); m.position.set(...toHouse(o, [a.at[0], o.model.size[1] + 0.085, -o.model.size[2] / 2 + 0.18])); return { o, seat: `${o.id}/${a.id}`, m }; })),
      foam: bathFoam(objectById('bathtub')!),
      steam: OBJECTS.filter((o) => o.model.kind === 'shower' || o.model.kind === 'tub').map((o) => ({ o, s: new Steam(o) })),
    };
  }, []);
  useFrame((_, dt) => {
    const now = serverNow();
    const ease = (id: string) => { const was = all.k.get(id) ?? (live.on.get(id) ? 1 : 0), k = was + ((live.on.get(id) ? 1 : 0) - was) * (1 - Math.exp(-9 * dt)); all.k.set(id, k); return k; };
    for (const { o, m, most } of all.parts) {
      const k = ease(o.id);
      m.emissiveIntensity = k * most * (o.model.kind === 'mandir' ? 0.85 + 0.15 * Math.sin(now / 90) * Math.sin(now / 37) : 1);
      if (o.model.kind === 'mandir') m.visible = k > 0.03; // no flame, no wick of light
    }
    for (const { id, m } of all.rooms) m.emissiveIntensity = 0.03 + 2.2 * ease(id);
    const down = all.k.get('film_screen') ?? (live.on.get('film_screen') ? 1 : 0), to = live.on.get('film_screen') ? 1 : 0, k = down + Math.sign(to - down) * Math.min(Math.abs(to - down), dt / 1.7), shine = Math.max(0, (k - 0.97) / 0.03); // it takes its time, then the lamp comes on
    all.k.set('film_screen', k);
    all.big.g.visible = live.visible.has('living_room'); all.big.sheet.scale.y = Math.max(0.012, k); all.big.bar.position.y = -all.big.H * Math.max(0.012, k);
    all.big.picture.emissiveIntensity += (shine * 0.95 - all.big.picture.emissiveIntensity) * (1 - Math.exp(-3 * dt)); all.big.picture.color.set('#f6f2e8').multiplyScalar(1 - 0.82 * all.big.picture.emissiveIntensity); all.big.lens.emissive.set('#cfe4ff'); all.big.lens.emissiveIntensity = shine * 5;
    if ((live.on.get('tv') || live.on.get('film_screen')) && live.visible.has('living_room')) all.film.tick(now);
    for (const d of all.drums) {
      d.g.visible = live.visible.has(d.o.room);
      const on = live.on.get(d.o.id), t = (now / 1000) % 24; // washes one way, rests, washes the other, then spins
      d.speed += ((on ? (t < 9 ? 4 : t < 10 ? 0 : t < 18 ? -4 : 15) : 0) - d.speed) * (1 - Math.exp(-1.6 * dt));
      d.g.getObjectByName('turn')!.rotation.z += d.speed * dt;
    }
    for (const { o, seat, m } of all.taps) { m.visible = live.visible.has(o.room) && (live.seat.me === seat || live.seat.partner === seat); m.scale.x = m.scale.z = 1 + 0.15 * Math.sin(now / 40); }
    const wet = (id: string) => live.seat.me.startsWith(`${id}/`) || live.seat.partner.startsWith(`${id}/`);
    all.foam.update(wet('bathtub'), live.visible.has('main_bathroom'), dt, now);
    for (const { o, s } of all.steam) s.update(wet(o.id), live.visible.has(o.room), dt);
  });
  return <><primitive object={all.big.g} />{all.drums.map((d) => <primitive key={d.o.id} object={d.g} />)}{all.taps.map(({ seat, m }) => <primitive key={seat} object={m} />)}<primitive object={all.foam.mesh} />{all.steam.map(({ o, s }) => <primitive key={o.id} object={s.points} />)}</>;
}
