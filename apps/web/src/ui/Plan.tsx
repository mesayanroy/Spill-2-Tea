import { findPath, type Point, HOUSE_SIZE, LOWER, OPEN_ROOMS, ROOMS, ROOM_IDS, ROOM_INFO, SOLID_OBJECTS, WALLS, footprint, roomCentre, solidSpans, standingPlace, type RoomId } from '@s2t/shared';
import { memo, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { wish } from '../net/session';
import { guide, pin, placeName, setGoal, setStart, stretches } from '../player/guide';
import { set, tell, useStore } from '../store';
import { live } from '../world';
import { Sheet, close } from './Sheet';

type Part = { rooms: readonly RoomId[]; box: [number, number, number, number]; name: string };
const GYM = ROOMS.gym[0]!;
const HOUSE: Part = { rooms: ROOM_IDS.filter((r) => !LOWER.has(r)), box: [-0.4, -0.4, HOUSE_SIZE.x + 0.8, HOUSE_SIZE.z + 0.8], name: 'The house' };
const BELOW: Part = { rooms: ROOM_IDS.filter((r) => LOWER.has(r)), box: [GYM[0] - 0.4, GYM[1] - 0.4, GYM[2] - GYM[0] + 0.8, GYM[3] - GYM[1] + 0.8], name: 'Downstairs' };

/** A room's name in as many lines as make it largest. */
function lettering(room: RoomId): { lines: string[]; size: number } {
  const r = [...ROOMS[room]].sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1]))[0]!, w = r[2] - r[0] - 0.5, h = r[3] - r[1] - 0.4, words = ROOM_INFO[room].name.split(/[ -]/);
  const ways = [[words.join(' ')], words.length > 2 ? [words.slice(0, -1).join(' '), words.at(-1)!] : words, words];
  return ways.map((lines) => ({ lines, size: Math.min(0.92, w / (Math.max(...lines.map((l) => l.length)) * 0.55), h / (lines.length * 1.12)) })).sort((a, b) => b.size - a.size || a.lines.length - b.lines.length)[0]!;
}
/** Walls, furniture and names. They never change, so they are drawn once. */
const Drawing = memo(function Drawing({ part, here, goal }: { part: Part; here: RoomId | null; goal: string }) {
  const [x, z, w, h] = part.box, inside = (a: number, b: number) => a >= x && a <= x + w && b >= z && b <= z + h;
  return (
    <>
      {part.rooms.map((r) => (
        <g key={r} role="button" tabIndex={0} aria-label={`Pin: ${ROOM_INFO[r].name}`} data-room={r} className={`room${r === here ? ' here' : ''}${r === goal ? ' goal' : ''}${OPEN_ROOMS.has(r) ? ' open' : ''}`}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const p = standingPlace(r); pin(p.x, p.z); } }}>
          {ROOMS[r].map(([x0, z0, x1, z1], i) => <rect key={i} x={x0} y={z0} width={x1 - x0} height={z1 - z0} />)}
        </g>
      ))}
      <g className="things">{SOLID_OBJECTS.filter((o) => inside(o.at[0], o.at[2])).map((o) => { const f = footprint(o); return <rect key={o.id} x={f.x0} y={f.z0} width={f.x1 - f.x0} height={f.z1 - f.z0} rx={0.08} />; })}</g>
      <g className="walls">{WALLS.flatMap((v, i) => solidSpans(v).map(([a, b], k) => { const [x0, z0, x1, z1] = v.axis === 'x' ? [v.at, a, v.at, b] : [a, v.at, b, v.at]; return inside(x0, z0) ? <line key={`${i} ${k}`} x1={x0} y1={z0} x2={x1} y2={z1} strokeWidth={Math.max(0.16, v.thickness)} /> : null; }))}</g>
      <g className="names">{part.rooms.map((r) => { const { lines, size } = lettering(r), [cx, cz] = roomCentre(r); return <text key={r} x={cx} y={cz} fontSize={size}>{lines.map((l, i) => <tspan key={l} x={cx} y={cz + (i - (lines.length - 1) / 2) * size * 1.08}>{l}</tspan>)}</text>; })}</g>
    </>
  );
});

const Cross = () => <svg className="cross" viewBox="0 0 12 12" width="12" height="12" aria-hidden><path d="M1 1L11 11M11 1L1 11" stroke="currentColor" strokeWidth="2" /></svg>;

const PLACES = [...ROOM_IDS].sort((a, b) => ROOM_INFO[a].name.localeCompare(ROOM_INFO[b].name));
/** From where, and to where. The first line of each is what it is without a choice. */
function Pick({ label, value, none, extra, onPick }: { label: string; value: string; none: string; extra?: string | null; onPick: (value: string) => void }) {
  return (
    <label className="pick"><span>{label}</span>
      <select aria-label={`${label} where`} value={value} onChange={(e) => { onPick(e.target.value); e.target.blur(); }}>
        <option value="">{none}</option>{extra && <option value="partner">{extra}</option>}
        {PLACES.map((r) => <option key={r} value={r}>{ROOM_INFO[r].name}</option>)}
      </select>
    </label>
  );
}
const roomNamed = (name?: string): RoomId | '' => ROOM_IDS.find((r) => ROOM_INFO[r].name === name) ?? '';

/** M: the plan of the house. Choose from where to where, or point at a place, and arrows on the floor lead there. */
export function Plan() {
  const { goal, start, partner, name, touch } = useStore(), [at, setAt] = useState({ room: live.room, far: 0 }), root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const go = () => {
      const put = (who: string, p: { x: number; z: number; look: number } | null) => root.current?.querySelectorAll<SVGGElement>(`[data-who=${who}]`).forEach((g) => { g.style.display = p ? '' : 'none'; if (p) g.setAttribute('transform', `translate(${p.x} ${p.z}) rotate(${180 - (p.look * 180) / Math.PI})`); });
      put('me', live.me); put('partner', live.partner);
      setAt((was) => { const far = Math.round(guide.left); return was.room === live.room && was.far === far ? was : { room: live.room, far }; });
    };
    go(); const t = setInterval(go, 100); return () => { clearInterval(t); };
  }, []);
  const point = (e: MouseEvent<SVGSVGElement>) => { const m = e.currentTarget.getScreenCTM(); if (!m) return; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); pin(p.x, p.y); };
  const goalRoom = goal && !goal.partner ? roomNamed(goal.name) : '';
  const way = useMemo(() => { // drawn anew when the choice changes, or when somebody has moved
    const to = goal?.partner ? live.partner : goal, from: Point = start ?? live.me;
    return to ? stretches([{ x: from.x, z: from.z }, ...findPath(from, to, true)]) : { lines: [], metres: 0 };
  }, [goal, start, at]);
  const from = <Pick label="From" value={roomNamed(start?.name)} none="Where I am" onPick={(v) => { setStart(v ? { ...standingPlace(v as RoomId), name: ROOM_INFO[v as RoomId].name } : null); }} />;
  const to = <Pick label="To" value={goal?.partner ? 'partner' : goalRoom} none={touch ? 'Tap the map' : 'Click the map'} extra={partner && live.partner ? partner.name : null}
    onPick={(v) => { if (v === 'partner') setGoal({ x: live.partner!.x, z: live.partner!.z, name: partner!.name, partner: true }, true); else if (v) { const p = standingPlace(v as RoomId); pin(p.x, p.z); } else setGoal(null); }} />;
  const draw = (part: Part) => (
    <svg viewBox={part.box.join(' ')} role="group" aria-label={part.name} onClick={point}>
      <Drawing part={part} here={at.room} goal={goalRoom} />
      <g className="route" data-testid="route">{way.lines.map((l, i) => l.length > 1 && <polyline key={i} points={l.map((p) => `${p.x},${p.z}`).join(' ')} />)}{start && goal && <circle cx={start.x} cy={start.z} r={0.42} />}</g>
      {goal && !goal.partner && <g className="pin" transform={`translate(${goal.x} ${goal.z})`}><path d="M0 0C-.25 -.62 -.62 -.85 -.62 -1.28A.62 .62 0 0 1 .62 -1.28C.62 -.85 .25 -.62 0 0Z" /><circle cy={-1.28} r={0.22} /></g>}
      <g data-who="partner" className="them"><circle r={0.62} /></g>
      <g data-who="me" className="me"><path d="M0 -.95L.62 .62L0 .3L-.62 .62Z" /></g>
    </svg>
  );
  return (
    <Sheet title="House plan" plan bar={<div className="trip">{from}{to}</div>}>
      <div className="plan" ref={root} data-testid="plan">
        {draw(HOUSE)}
        <div className="beside">
          <div aria-live="polite">
            <p className="legend"><span className="me">{at.room ? ROOM_INFO[at.room].name : 'Garden'}</span>, you{partner && <><br /><span className="them">{live.partner ? placeName(live.partner.x, live.partner.z) : ''}</span>, {partner.name}</>}</p>
            {goal ? <div className="aim"><p><b>{goal.partner ? `To ${goal.name}` : goal.name}</b><br />{way.metres >= 1 ? `${Math.round(way.metres)} m from ${start ? start.name : 'here'}` : 'Right here'}</p><button aria-label="Take the pin away" title="Take the pin away" onClick={() => { setGoal(null); }}><Cross /></button></div> : <p className="quiet">{touch ? 'Tap' : 'Click'} any place to put a pin there.</p>}
          </div>
          <div className="choices">
            {goal && <button className="primary" onClick={close}>Show me the way</button>}
            {partner && live.partner && !goal?.partner && <button onClick={() => { setGoal({ x: live.partner!.x, z: live.partner!.z, name: partner.name, partner: true }, true); }}>Go to {partner.name}</button>}
            {partner?.online && <button onClick={() => { const p = goal && !goal.partner ? goal : live.me; wish('meet', { x: p.x, z: p.z }); tell(`${name}, ${partner.name} has been asked to come.`); set({ panel: null }); }}>Ask {partner.name} to come {goal && !goal.partner ? 'there' : 'here'}</button>}
          </div>
          {draw(BELOW)}
          <p className="quiet below">Downstairs</p>
        </div>
      </div>
    </Sheet>
  );
}

/** The next turn, at the top of the screen, for as long as there is a pin. */
export function Way() {
  const { goal, start, panel, cooking, moment, busy } = useStore(), arrow = useRef<SVGSVGElement>(null), [far, setFar] = useState(0);
  useEffect(() => {
    if (!goal) return;
    let id = 0, shown = 0;
    const go = () => { if (arrow.current) arrow.current.style.transform = `rotate(${-(guide.turn * 180) / Math.PI}deg)`; const f = Math.round(guide.left); if (f !== shown) { shown = f; setFar(f); } id = requestAnimationFrame(go); };
    go(); return () => { cancelAnimationFrame(id); };
  }, [goal]);
  if (!goal || panel || cooking || moment || busy) return null;
  return (
    <div className="way" data-testid="way">
      <svg ref={arrow} viewBox="-12 -12 24 24" width="30" height="30" aria-hidden><path d="M0 -10L8 8L0 4L-8 8Z" /></svg>
      <p><b>{start ? `First to ${start.name}` : goal.partner ? `To ${goal.name}` : goal.name}</b><br />{far} m</p>
      <button aria-label="Take the pin away" onClick={() => { setGoal(null); }}><Cross /></button>
    </div>
  );
}
