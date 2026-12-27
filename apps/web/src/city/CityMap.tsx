import { FIRST_CITY, cabFare, cityPlan, isCity, roadRoute, type Block, type Use } from '@s2t/shared/city';
import { useEffect, useMemo, useRef, useState, type PointerEvent as PE } from 'react';
import { wish } from '../net/session';
import { set, tell, useStore } from '../store';
import { Sheet, close } from '../ui/Sheet';
import { live } from '../world';
import { ourPlaces, taskPlaces } from './Means';
import { GROUPS, around, homesFor, labelOf, metres, nameAt, sights, type Found } from './guide';

const FILL: Record<Use, string> = { towers: '#d9c6b4', offices: '#dccdb9', market: '#ecd3ae', flats: '#e6dccb', homes: '#eee6d6', works: '#d2cbc0', green: '#c9d8b5', campus: '#e3cfd0', fields: '#d6dcb4', river: '#a9cbd6', lake: '#a9cbd6', park: '#bcd3a4', airport: '#d5d8d6', square: '#e5dcc2' };
const TONE: Record<string, string> = { home: '#c4455a', sight: '#7a4fa0', park: '#4e7a45', lake: '#2f7a94', airport: '#2f5d94', station: '#2f5d94', flat: '#8a5a1c', task: '#b36a00', ours: '#1b7a5a', stop: '#b36a00', bank: '#1f5f8a', hospital: '#b3303a', clinic: '#b3303a', pharmacy: '#b3303a' };
type View = { x: number; z: number; /** Pixels for a metre. */ k: number };
/** M, out in the city: all of its streets, with what there is, and the ways to get there. */
export function CityMap() {
  const { zone, goal, partner, partnerZone, trip } = useStore(), plan = cityPlan(isCity(zone) ? zone : FIRST_CITY), box = useRef<HTMLCanvasElement>(null), view = useRef<View>({ x: live.me.x, z: live.me.z, k: 0.55 }), drag = useRef(new Map<number, { x: number; y: number }>()), moved = useRef(0);
  const [group, setGroup] = useState('Worth seeing'), [pick, setPick] = useState<Found | null>(goal ? { ...goal, kind: 'point', far: 0 } : null), [, again] = useState(0);
  const near = useMemo(() => around(plan, live.me), [plan]), see = useMemo(() => sights(plan.city.id), [plan]), homes = useMemo(() => homesFor(plan.city.id), [plan]), life = useStore((s) => s.life), tasks = useMemo(() => taskPlaces(plan.city.id, life), [plan, life]), ours = useMemo(() => ourPlaces(plan.city.id, life), [plan, life]);
  const list = group === 'Worth seeing' ? see : group === 'Homes' ? homes : group === 'Tasks' ? tasks : group === 'Ours' ? ours : group === 'Banks' ? near.filter((f) => f.kind === 'bank') : group === 'Showrooms' ? near.filter((f) => f.kind === 'cars' || f.kind === 'bikes') : near.filter((f) => GROUPS.find((g) => g.name === group)?.kinds.includes(f.kind as never));
  const pins = useRef<Found[]>([]); pins.current = pick && !list.some((l) => l.x === pick.x && l.z === pick.z) ? [...list, pick] : list; const chosen = useRef(pick); chosen.current = pick;
  const way = useMemo(() => (pick ? roadRoute(plan, live.me, pick) : null), [pick, plan]), path = useRef(way); path.current = way;

  useEffect(() => {
    const c = box.current!, g = c.getContext('2d')!; let raf = 0, last = '';
    const draw = () => {
      raf = requestAnimationFrame(draw); const w = c.clientWidth, h = c.clientHeight, d = Math.min(2, devicePixelRatio), v = view.current, me = live.me, mate = live.partner, key = `${w} ${h} ${v.x} ${v.z} ${v.k} ${me.x.toFixed(1)} ${me.z.toFixed(1)} ${me.look.toFixed(2)} ${mate?.x.toFixed(1)} ${mate?.z.toFixed(1)} ${pins.current.length} ${pins.current[0]?.name} ${chosen.current?.x}`; if (!w || key === last) return; last = key;
      if (c.width !== w * d || c.height !== h * d) { c.width = w * d; c.height = h * d; } g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#f3ecdf'; g.fillRect(0, 0, c.width, c.height); g.setTransform(v.k * d, 0, 0, v.k * d, (w / 2 - v.x * v.k) * d, (h / 2 - v.z * v.k) * d);
      const x0 = v.x - w / 2 / v.k, x1 = v.x + w / 2 / v.k, z0 = v.z - h / 2 / v.k, z1 = v.z + h / 2 / v.k, [i0, j0] = plan.at(x0, z0), [i1, j1] = plan.at(x1, z1), close = v.k > 0.42; let first: Block | null = null;
      // The ground is the colour of the streets, and the blocks lie on it.
      g.fillStyle = '#fffdf8'; g.fillRect(plan.xs[0]!.at, plan.zs[0]!.at, plan.xs.at(-1)!.at - plan.xs[0]!.at, plan.zs.at(-1)!.at - plan.zs[0]!.at);
      if (close) for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { if (!plan.has(i, j)) continue; const b = plan.block(i, j); first ??= b; if (b.area) continue; g.fillStyle = FILL[b.use]; g.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0); g.fillStyle = 'rgb(120 96 66 / 0.28)'; for (const o of b.buildings) for (const p of o.parts) if (p.y0 < 1) g.fillRect(p.x0, p.z0, p.x1 - p.x0, p.z1 - p.z0); }
      else { g.fillStyle = '#e6dccb'; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { if (!plan.has(i, j)) continue; const a = plan.xs[i]!, b = plan.xs[i + 1]!, e = plan.zs[j]!, f = plan.zs[j + 1]!; g.fillRect(a.at + a.half, e.at + e.half, b.at - a.at - a.half - b.half, f.at - e.at - e.half - f.half); } }
      for (const a of plan.areas) { g.fillStyle = FILL[a.kind]; g.fillRect(a.x0 - 3, a.z0 - 3, a.x1 - a.x0 + 6, a.z1 - a.z0 + 6); }
      const river = plan.areas.find((a) => a.kind === 'river'); if (river) for (const [k, l] of plan.zs.entries()) if (plan.segment(1, k, river.i0) === 'bridge') { g.fillStyle = '#fffdf8'; g.fillRect(river.x0 - 6, l.at - l.half, river.x1 - river.x0 + 12, l.half * 2); }
      g.fillStyle = '#c4455a'; g.fillRect(0, 0, 44, 21.5);
      const u = 1 / v.k, p = path.current; if (p && chosen.current) { g.strokeStyle = '#ff8200'; g.lineWidth = 4 * u; g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(me.x, me.z); for (const q of p.points) g.lineTo(q.x, q.z); g.lineTo(chosen.current.x, chosen.current.z); g.stroke(); }
      const text = (s: string, x: number, z: number, size: number, colour: string, bold = '600') => { g.font = `${bold} ${size * u}px 'Figtree Variable', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3.4 * u; g.strokeStyle = 'rgb(251 245 234 / 0.9)'; g.lineJoin = 'round'; g.strokeText(s, x, z); g.fillStyle = colour; g.fillText(s, x, z); };
      if (v.k > 0.1) for (const a of plan.areas) { const zz = a.kind === 'river' ? v.z + (h * 0.32) / v.k : (a.z0 + a.z1) / 2; if (a.kind !== 'river' || v.k < 2) text(a.name, (a.x0 + a.x1) / 2, zz, 13, a.kind === 'park' ? '#3e6a35' : a.kind === 'airport' ? '#44545c' : '#2c6478'); }
      for (const q of pins.current) { const on = chosen.current === q || chosen.current?.x === q.x && chosen.current.z === q.z, r = (on ? 9 : 6) * u; g.beginPath(); g.arc(q.x, q.z, r, 0, 7); g.fillStyle = on ? '#ff8200' : TONE[q.kind] ?? '#3d5a80'; g.fill(); g.lineWidth = 2 * u; g.strokeStyle = '#fff'; g.stroke(); if (on || v.k > 0.3 || q.kind === 'sight' || q.kind === 'home' || q.kind === 'airport') text(q.name, q.x, q.z - 16 * u, on ? 14 : 12, '#1b2333'); }
      if (mate) { g.beginPath(); g.arc(mate.x, mate.z, 7 * u, 0, 7); g.fillStyle = '#c4455a'; g.fill(); g.lineWidth = 2.5 * u; g.strokeStyle = '#fff'; g.stroke(); text(partner?.name ?? '', mate.x, mate.z + 17 * u, 13, '#a02d42', '700'); }
      g.save(); g.translate(me.x, me.z); g.rotate(-me.look); g.scale(u, u); g.beginPath(); g.moveTo(0, 13); g.lineTo(9, -9); g.lineTo(0, -4); g.lineTo(-9, -9); g.closePath(); g.fillStyle = '#1b2333'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); g.restore();
    };
    draw(); return () => { cancelAnimationFrame(raf); };
  }, [plan, partner?.name]);

  const zoom = (by: number, px?: number, py?: number) => { const c = box.current!, v = view.current, x = (px ?? c.clientWidth / 2) - c.clientWidth / 2, y = (py ?? c.clientHeight / 2) - c.clientHeight / 2, k = Math.min(4, Math.max(Math.min(c.clientWidth, c.clientHeight) / (plan.city.half * 2.3), v.k * by)); v.x += x / v.k - x / k; v.z += y / v.k - y / k; v.k = k; };
  useEffect(() => { const c = box.current!, f = (e: WheelEvent) => { e.preventDefault(); const r = c.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * 0.0016), e.clientX - r.left, e.clientY - r.top); }; c.addEventListener('wheel', f, { passive: false }); return () => { c.removeEventListener('wheel', f); }; });
  const choose = (f: Found) => { setPick(f); view.current.x = f.x; view.current.z = f.z; view.current.k = Math.max(view.current.k, 0.3); again((n) => n + 1); };
  const down = (e: PE) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (drag.current.size === 1) moved.current = 0; };
  const move = (e: PE) => { const m = drag.current, was = m.get(e.pointerId); if (!was) return; const v = view.current; if (m.size === 2) { const o = [...m].find(([id]) => id !== e.pointerId)![1], a = Math.hypot(was.x - o.x, was.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y), r = e.currentTarget.getBoundingClientRect(); if (a > 10) zoom(b / a, (e.clientX + o.x) / 2 - r.left, (e.clientY + o.y) / 2 - r.top); moved.current = 99; } else { v.x -= (e.clientX - was.x) / v.k; v.z -= (e.clientY - was.y) / v.k; moved.current += Math.hypot(e.clientX - was.x, e.clientY - was.y); } m.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const up = (e: PE) => {
    drag.current.delete(e.pointerId); if (moved.current > 7) return; const r = e.currentTarget.getBoundingClientRect(), v = view.current, x = v.x + (e.clientX - r.left - r.width / 2) / v.k, z = v.z + (e.clientY - r.top - r.height / 2) / v.k, hit = pins.current.filter((q) => Math.hypot(q.x - x, q.z - z) * v.k < 18).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0], far = plan.city.half; if (hit) { setPick(hit); return; }
    if (Math.abs(x) < far && Math.abs(z) < far) setPick({ x, z, name: nameAt(plan, { x, z }), kind: 'point', far: Math.hypot(x - live.me.x, z - live.me.z) });
  };
  const fare = way && way.length > 40 ? { cab: cabFare('cab', way.length), auto: cabFare('auto', way.length) } : null, call = (kind: 'cab' | 'auto') => { if (!pick) return; wish('cab', { kind, x: pick.x, z: pick.z, name: pick.name }); close(); };
  return (
    <Sheet title={plan.city.name} plan>
      <div className="citymap">
        <div className="paper"><canvas ref={box} data-testid="citymap" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => { drag.current.delete(e.pointerId); }} />
          <div className="zoom"><button aria-label="Closer" onClick={() => { zoom(1.6); }}>+</button><button aria-label="Further away" onClick={() => { zoom(1 / 1.6); }}>−</button><button onClick={() => { view.current.x = live.me.x; view.current.z = live.me.z; view.current.k = 0.9; }}>Me</button></div>
        </div>
        <div className="beside">
          {pick ? (
            <div className="chosen"><h3>{pick.name}</h3><p className="quiet">{labelOf(pick.kind)}{way && way.length > 20 && `, ${metres(way.length)} along the streets`}</p>
              <div className="choices"><button className="primary" onClick={() => { set({ goal: { x: pick.x, z: pick.z, name: pick.name }, panel: null }); }}>Show me the way</button>
                {fare && !trip && <><button onClick={() => { call('cab'); }}>Call a {plan.city.taxi}, {fare.cab} coins</button><button onClick={() => { call('auto'); }}>Call an auto or toto, {fare.auto} coins</button></>}
                {partner?.online && <button onClick={() => { wish('call_over', { x: pick.x, z: pick.z, name: pick.name.slice(0, 40) }); tell(`${partner.name} sees where you would like to meet.`); close(); }}>Ask {partner.name} to come</button>}</div></div>
          ) : <p className="quiet">Tap a place, or choose one below.{partnerZone === zone && partner ? ` ${partner.name} is the red dot.` : ''}</p>}
          <div className="tabs" role="tablist">{['Worth seeing', 'Tasks', 'Ours', 'Banks', 'Showrooms', 'Homes', ...GROUPS.map((q) => q.name)].map((n) => <button key={n} role="tab" aria-selected={n === group} onClick={() => { setGroup(n); }}>{n}</button>)}</div>
          {!list.length && <p className="quiet">{group === 'Tasks' ? 'Nothing left to do in this city.' : 'Nothing of that here yet.'}</p>}
          <ul className="found">{list.map((f) => <li key={`${f.name}${f.x}`}><button aria-pressed={pick?.x === f.x && pick.z === f.z} onClick={() => { choose(f); }}><b>{f.name}</b><small>{'line' in f ? String(f.line) : labelOf(f.kind)}, {metres(f.far)}</small></button></li>)}</ul>
        </div>
      </div>
    </Sheet>
  );
}
