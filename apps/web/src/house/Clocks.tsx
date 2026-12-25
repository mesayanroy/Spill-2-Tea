import { OBJECTS, clockIn, clockText, toHouse, todAt } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { get } from '../store';
import { live, serverNow } from '../world';

const R = 0.138, MID = 0.3;
const draw = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
};
/** A pale face by day, a dark one with stars when it is night over there. */
const face = (paper: string, ink: string, stars: boolean) => draw(256, 256, (g) => {
  g.fillStyle = paper; g.fillRect(0, 0, 256, 256); g.translate(128, 128);
  if (stars) for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 18 + ((i * 47) % 70); g.fillStyle = 'rgba(255,240,200,.6)'; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, i % 5 ? 1 : 1.9, 0, 7); g.fill(); }
  g.strokeStyle = ink; g.lineCap = 'round';
  for (let i = 0; i < 60; i++) { const big = i % 5 === 0; g.lineWidth = big ? 5 : 1.6; g.beginPath(); g.moveTo(0, -116); g.lineTo(0, big ? -98 : -110); g.stroke(); g.rotate(Math.PI / 30); }
});
const plate = (text: string) => draw(256, 72, (g) => {
  g.fillStyle = '#f3e6cb'; g.fillRect(0, 0, 256, 72); g.fillStyle = '#1c120c'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 52; do g.font = `${size}px "Young Serif", serif`; while (g.measureText(text).width > 236 && size-- > 14);
  g.fillText(text, 128, 38);
});

/** The hands, faces and names of the clocks on the walls: the time where she is, and the time where he is. */
export function Clocks() {
  const all = useMemo(() => {
    const day = face('#fbf5e6', '#33261d', false), night = face('#1d2745', '#f0dfb4', true), hand = (long: number, wide: number) => new THREE.BoxGeometry(wide, long, 0.003).translate(0, long * 0.42, 0);
    const [short, long, disc, tag] = [hand(0.08, 0.011), hand(0.118, 0.007), new THREE.CircleGeometry(R, 40), new THREE.PlaneGeometry(0.256, 0.072)];
    const side = () => ({ dial: new THREE.MeshStandardMaterial({ map: day, roughness: 0.6 }), hands: new THREE.MeshStandardMaterial({ color: '#33261d', roughness: 0.5 }), tag: new THREE.MeshStandardMaterial({ map: plate(''), roughness: 0.7 }), name: '', text: '' });
    const mats = { a: side(), b: side() };
    const list = OBJECTS.filter((o) => o.model.kind === 'clock').map((o) => {
      const m = mats[o.id.endsWith('a') ? 'a' : 'b'], g = new THREE.Group(), z = o.model.size[2] / 2, h = new THREE.Mesh(short, m.hands), q = new THREE.Mesh(long, m.hands), d = new THREE.Mesh(disc, m.dial), t = new THREE.Mesh(tag, m.tag);
      d.position.set(0, MID, z - 0.008); h.position.set(0, MID, z - 0.004); q.position.set(0, MID, z); t.position.set(0, 0.052, z - 0.011);
      g.add(d, h, q, t); g.position.set(...toHouse(o, [0, 0, 0])); g.rotation.y = o.yaw;
      return { room: o.room, side: o.id.endsWith('a') ? 'a' as const : 'b' as const, g, h, q };
    });
    return { day, night, mats, list, last: 0 };
  }, []);
  useEffect(() => () => { all.day.dispose(); all.night.dispose(); }, [all]);
  useFrame(() => {
    for (const c of all.list) c.g.visible = live.visible.has(c.room);
    const now = serverNow();
    if (Math.abs(now - all.last) < 500) return;
    all.last = now;
    const s = get(), first = !live.partnerId || (s.memberId ?? '') < live.partnerId, me = { name: s.name, tz: s.zones.me }, them = s.partner ? { name: s.partner.name, tz: s.zones.partner } : { name: 'Home', tz: s.zones.house };
    for (const side of ['a', 'b'] as const) {
      const who = (side === 'a') === first ? me : them, m = all.mats[side], text = clockText(now, who.tz);
      if (m.name !== who.name) { m.name = who.name; m.tag.map?.dispose(); m.tag.map = plate(who.name); }
      if (m.text === text) continue;
      m.text = text;
      const { h, m: min } = clockIn(now, who.tz), dark = todAt(h + min / 60) === 'night';
      m.dial.map = dark ? all.night : all.day; m.hands.color.set(dark ? '#f0dfb4' : '#33261d');
      for (const c of all.list) if (c.side === side) { c.h.rotation.z = -((h % 12) + min / 60) / 12 * Math.PI * 2; c.q.rotation.z = -min / 60 * Math.PI * 2; }
    }
  });
  return <>{all.list.map((c, i) => <primitive key={i} object={c.g} />)}</>;
}
