import { AIRPORTS, CITIES, CITY_IDS, STATES, type CityId, type StateId } from '@s2t/shared/city';

/** The six cities by state, and the lines between them. */
export function Country({ here }: { here: CityId }) {
  const at = (id: CityId) => { const [x, y] = CITIES[id].at; return { x: x * 200, y: y * 240 }; }, a = at(here);
  return (
    <svg className="country" viewBox="0 0 200 240" role="img" aria-label="The six cities">
      {AIRPORTS.flatMap((p, i) => AIRPORTS.slice(i + 1).map((q) => { const s = at(p), e = at(q), on = p === here || q === here; return <path key={p + q} d={`M${s.x} ${s.y}Q${(s.x + e.x) / 2 + 9} ${(s.y + e.y) / 2 - 18} ${e.x} ${e.y}`} className={on ? 'line on' : 'line'} />; }))}
      {CITY_IDS.map((id) => { const p = at(id), right = p.x < 120, hill = CITIES[id].state === 'uttarakhand', n = ['rishikesh', 'dehradun', 'haridwar'].indexOf(id); return <g key={id} className={id === here ? 'town here' : 'town'}><circle cx={p.x} cy={p.y} r={id === here ? 5 : 3.4} />{hill ? <text x={p.x + 14} y={p.y - 12 + n * 13} textAnchor="start">{CITIES[id].name}</text> : <text x={p.x + (right ? 8 : -8)} y={p.y + 3} textAnchor={right ? 'start' : 'end'}>{CITIES[id].name}</text>}</g>; })}
      {(Object.keys(STATES) as StateId[]).map((s) => { const c = CITY_IDS.filter((id) => CITIES[id].state === s).map(at), x = c.reduce((v, p) => v + p.x, 0) / c.length, y = Math.max(...c.map((p) => p.y)); return <text key={s} x={x} y={y + 18 + (s === 'uttarakhand' ? 10 : 0)} className="state" textAnchor="middle">{STATES[s]}</text>; })}<circle cx={a.x} cy={a.y} r="9" className="ringed" />
    </svg>
  );
}
