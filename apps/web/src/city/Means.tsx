import { FIXED, FUNDS, SAVE, clockText, type BankView, type FixedId, type FundId, type LifeView, type Pot } from '@s2t/shared';
import { CITIES, CITY_IDS, EXAM, EXAM_NEEDS, GARAGE, HARDNESS, MODELS, OUT_JOBS, OUT_JOB_IDS, PAINTS, PRESENTS, ROOM_FOR, SHIFTS_PER_DAY, SHOWN, TASKS_OUT, airportOf, cityName, cityPlan, findJobs, flatById, flightsFrom, isCity, isModel, markId, type CityId, type Exam, type ModelId, type OutJobId, type Shift, type Step, type Task } from '@s2t/shared/city';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { wish } from '../net/session';
import { set, tell, useStore } from '../store';
import { Sheet, close } from '../ui/Sheet';
import { live, serverNow } from '../world';
import { around, metres, type Found } from './guide';

const newKey = (): string => crypto.randomUUID(), here = (zone: string): CityId | null => (isCity(zone) ? zone : null);
/** Says it only when the house has booked it. */
export function paid(text: string) { const before = useStore.getState().life?.coins ?? 0, off = useStore.subscribe((s) => { if (s.life && s.life.coins < before) { off(); clearTimeout(t); tell(text); } }), t = setTimeout(off, 5000); }
/** The way to somewhere, if it lies in this city. */
const show = (p: { x: number; z: number }, name: string) => { set({ goal: { x: p.x, z: p.z, name }, panel: null }); };
export const nearest = (zone: string, kind: string) => { const c = here(zone); return c ? around(cityPlan(c), live.me).find((f) => f.kind === kind) ?? null : null; };

// ---- Out of the door ------------------------------------------------------------------------------------------

/** Which city lies outside today. Our house stands in every one of them. */
export function Cities() {
  const { partner, partnerZone, zone } = useStore(), [by, setBy] = useState<'door' | 'garage' | 'roof'>('door');
  const go = (city: CityId) => { wish('go_out', { city, roof: by === 'roof', garage: by === 'garage' }); close(); };
  if (zone) return null;
  return (
    <Sheet title="Where shall we go?" wide>
      <p className="quiet">Our house stands in every city. Step out into any of them, and take a plane or a coach from one to the next.</p>
      <div className="tabs" role="radiogroup" aria-label="Leave by">{([['door', 'By the front door'], ['garage', 'By the garage'], ['roof', 'Up to the roof']] as const).map(([k, n]) => <button key={k} role="radio" aria-checked={by === k} aria-selected={by === k} onClick={() => { setBy(k); }}>{n}</button>)}</div>
      <ul className="cities">{CITY_IDS.map((id) => <li key={id}><button onClick={() => { go(id); }} aria-label={`Go out into ${CITIES[id].name}`}><img src={`/city/cards/${id}.webp`} alt="" loading="lazy" /><span><b>{CITIES[id].name}</b><small>{CITIES[id].landmarks.map((l) => l.name).join(', ')}</small>{partner && partnerZone === id && <em>{partner.name} is here</em>}</span></button></li>)}</ul>
    </Sheet>
  );
}

// ---- Money ----------------------------------------------------------------------------------------------------

const when = (at: number, zone: string) => `${new Date(at).toLocaleDateString([], { day: 'numeric', month: 'long', timeZone: zone })}, ${clockText(at, zone)}`;
/** The price of a fund over the last week: one line, and the price under the finger. */
function Prices({ fund }: { fund: BankView['funds'][number] }) {
  const box = useRef<SVGSVGElement>(null), [at, setAt] = useState<number | null>(null), past = fund.past, W = 440, H = 132, L = 40, R = 8, T = 10, B = 22;
  if (past.length < 2) return <p className="quiet">The price now is {fund.price.toFixed(2)}. Its line begins to grow from today.</p>;
  const lo = Math.min(...past), hi = Math.max(...past), pad = Math.max(0.4, (hi - lo) * 0.15), y0 = lo - pad, y1 = hi + pad, x = (i: number) => L + ((W - L - R) * i) / (past.length - 1), y = (v: number) => T + (H - T - B) * (1 - (v - y0) / (y1 - y0)), line = past.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(''), days = Math.round(((past.length - 1) * 4) / 24);
  const over = (e: PointerEvent) => { const r = box.current!.getBoundingClientRect(), u = ((e.clientX - r.left) / r.width) * W; setAt(Math.max(0, Math.min(past.length - 1, Math.round(((u - L) / (W - L - R)) * (past.length - 1))))); }, k = at ?? past.length - 1, ago = (past.length - 1 - k) * 4;
  return (
    <figure className="prices"><figcaption>Price of one share, last {days > 0 ? (days === 1 ? 'day' : `${days} days`) : 'hours'}. <b>{past[k]!.toFixed(2)}</b> {ago === 0 ? 'now' : ago < 24 ? `${ago} hours ago` : `${Math.round(ago / 24)} ${Math.round(ago / 24) === 1 ? 'day' : 'days'} ago`}</figcaption>
      <svg ref={box} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`From ${past[0]!.toFixed(2)} to ${fund.price.toFixed(2)}, lowest ${lo.toFixed(2)}, highest ${hi.toFixed(2)}`} onPointerMove={over} onPointerDown={over} onPointerLeave={() => { setAt(null); }}>
        {[lo, (lo + hi) / 2, hi].map((v, i) => <g key={i}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" /><text x={L - 6} y={y(v) + 4} textAnchor="end">{v.toFixed(1)}</text></g>)}
        <text x={L} y={H - 6}>{days > 0 ? `${days} ${days === 1 ? 'day' : 'days'} ago` : 'earlier'}</text><text x={W - R} y={H - 6} textAnchor="end">now</text>
        <path d={line} className="line" />{at !== null && <line x1={x(k)} x2={x(k)} y1={T} y2={H - B} className="cross" />}<circle cx={x(k)} cy={y(past[k]!)} r="4.5" className="spot" />
      </svg></figure>
  );
}
function Amount({ value, onChange, most }: { value: number; onChange: (n: number) => void; most: number }) {
  return <div className="amount"><label>Coins<input type="number" inputMode="numeric" min={SAVE.least} max={Math.max(SAVE.least, most)} value={value || ''} onChange={(e) => { onChange(Math.max(0, Math.floor(Number(e.target.value)) || 0)); }} /></label><div className="choices">{[['Half', 0.5], ['Most of it', 0.8], ['All', 1]].map(([n, k]) => <button key={n} type="button" disabled={most < SAVE.least} onClick={() => { onChange(Math.min(SAVE.most, Math.floor(most * Number(k)))); }}>{n}</button>)}</div></div>;
}
const potName = (p: Pot) => (p.kind === 'fixed' ? `Fixed for ${FIXED.find((f) => f.id === p.plan)?.name.toLowerCase()}` : FUNDS.find((f) => f.id === p.plan)?.name ?? 'Fund');
export function Bank({ counter }: { /** Inside a bank: there an account can be opened. */ counter?: boolean }) {
  const { life, partner, zones, zone } = useStore(), [tab, setTab] = useState<'mine' | 'fixed' | 'funds' | 'give'>('mine'), [plan, setPlan] = useState<FixedId>('three'), [fund, setFund] = useState<FundId>('steady'), [n, setN] = useState(0); if (!life) return null;
  const { bank, coins } = life, away = bank.pots.reduce((q, p) => q + p.worth, 0), f = FIXED.find((q) => q.id === plan)!, g = FUNDS.find((q) => q.id === fund)!, price = bank.funds.find((q) => q.id === fund), extra = Math.round(n * f.extra), ok = n >= SAVE.least && n <= coins, why = n > coins ? 'You do not have that many free coins.' : n < SAVE.least ? `The least is ${SAVE.least} coins.` : '';
  const give = <><h3>Give coins to {partner?.name ?? 'your partner'}</h3><p className="quiet">{partner ? 'They arrive at once.' : 'When your partner has moved in, you can give them coins here.'}</p><div className="choices">{(Object.keys(PRESENTS) as (keyof typeof PRESENTS)[]).map((k) => <button key={k} disabled={!partner || coins < PRESENTS[k]} onClick={() => { wish('coins_for', { size: k, key: newKey() }); paid(`${PRESENTS[k]} coins for ${partner!.name}.`); }}>{PRESENTS[k]} coins</button>)}</div></>;
  if (!bank.account) {
    const near = nearest(zone, 'bank');
    return <div className="bank"><p>With an account you can put coins away in a fixed deposit or a fund, and take them out again whenever you like. It costs nothing.</p><div className="choices">{counter ? <button className="primary" onClick={() => { wish('open_account', {}); }}>Open an account</button> : near ? <button className="primary" onClick={() => { show(near, near.name); }}>Show me the way to {near.name}</button> : <p className="quiet">Accounts are opened inside any bank, out in the city.</p>}</div>{counter && give}</div>;
  }
  const put = (kind: 'fixed' | 'fund') => { wish('save', { kind, plan: kind === 'fixed' ? plan : fund, coins: n, key: newKey() }); setN(0); setTab('mine'); };
  return (
    <div className="bank">
      <p className="sums"><span><b>{coins}</b> free to spend</span><span><b data-testid="away">{away}</b> put away</span></p>
      <div className="tabs" role="tablist">{([['mine', 'My savings'], ['fixed', 'Fixed deposit'], ['funds', 'Funds'], ...(counter ? [['give', 'Give coins'] as const] : [])] as const).map(([k, name]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); }}>{name}</button>)}</div>
      {tab === 'mine' && (bank.pots.length ? <ul className="menu pots">{bank.pots.map((p) => { const ripe = p.due !== null && serverNow() >= p.due, gain = p.worth - p.amount; return <li key={p.id}><span><b>{potName(p)}</b><small>{p.amount} put in. {p.kind === 'fixed' ? (ripe ? `Its time is over, with ${gain} coins on top.` : `Grows to ${p.amount + Math.round(p.amount * (FIXED.find((q) => q.id === p.plan)?.extra ?? 0))} on ${when(p.due!, zones.me)}.`) : gain === 0 ? 'Worth the same now.' : `${Math.abs(gain)} ${gain > 0 ? 'more' : 'less'} now.`}</small></span><span className="price">{p.worth}</span><span className="choices"><button className={ripe ? 'primary' : ''} aria-label={`Take out ${p.worth} coins from ${potName(p)}`} onClick={() => { wish('take_out', { pot: p.id }); }}>Take out {p.worth}</button></span></li>; })}</ul> : <p className="quiet">Nothing put away yet. A fixed deposit earns a sure extra after some days, a fund goes up and down.</p>)}
      {tab === 'fixed' && <>
        <div className="terms" role="radiogroup" aria-label="For how long">{FIXED.map((q) => <button key={q.id} role="radio" aria-checked={plan === q.id} onClick={() => { setPlan(q.id); }}><b>{q.name}</b><small>{Math.round(q.extra * 100)}% on top</small></button>)}</div>
        <Amount value={n} onChange={setN} most={coins} />
        <p className="terms-line">{ok ? <>You put away <b>{n}</b> and keep <b>{coins - n}</b> to spend. After {f.name.toLowerCase()} you get <b>{n + extra}</b>. Take it out sooner and you get all <b>{n}</b> back, only without the extra. No fee either way.</> : why}</p>
        <button className="primary" disabled={!ok} onClick={() => { put('fixed'); }}>Put {n || ''} away</button>
      </>}
      {tab === 'funds' && <>
        <div className="terms" role="radiogroup" aria-label="Which fund">{FUNDS.map((q) => <button key={q.id} role="radio" aria-checked={fund === q.id} onClick={() => { setFund(q.id); }}><b>{q.name}</b><small>{q.line}.</small></button>)}</div>
        {price && <Prices key={fund} fund={price} />}
        <Amount value={n} onChange={setN} most={coins} />
        <p className="terms-line">{ok ? <>You put <b>{n}</b> into the {g.name} and keep <b>{coins - n}</b> to spend. Its worth changes every hour and you can lose some of it. Take it out whenever you like, at the price of that moment. No fee.</> : why}</p>
        <button className="primary" disabled={!ok} onClick={() => { put('fund'); }}>Put {n || ''} in</button>
      </>}
      {tab === 'give' && give}
    </div>
  );
}

// ---- Tasks ----------------------------------------------------------------------------------------------------

/** Where a step can be done, when that is one place in this city. */
function placeFor(s: Step, zone: string): { x: number; z: number; name: string } | null {
  const c = here(zone); if (!c) return null; const plan = cityPlan(c);
  if (s.kind === 'visit') { const m = plan.marks.find((q) => s.what?.includes(markId(c, q.kind))); return m ? { ...m.view, name: m.name } : null; }
  const kind = s.kind === 'order' ? s.what?.[0] : ({ card: 'post', fix: 'bank', fund: 'bank', home: 'property', vehicle: s.what?.includes('hatch') ? 'cars' : 'bikes', coach: 'station' } as Record<string, string>)[s.kind]; if (kind) { const f = nearest(zone, kind); return f && { x: f.x, z: f.z, name: f.name }; }
  const a = s.kind === 'fly' ? airportOf(c) : null; return a ? { x: a.doors.x, z: a.doors.z + 8, name: 'The airport' } : null;
}
type Spot = Found & { line: string };
const spot = (q: { x: number; z: number; name: string }, kind: string, line: string): Spot => ({ ...q, kind, line, far: Math.hypot(q.x - live.me.x, q.z - live.me.z) });
/** Where something can be done for a task, for the map. A place that serves several is there once. */
export function taskPlaces(city: string, life: LifeView | null): Spot[] {
  const out = new Map<string, Spot>(); for (const t of TASKS_OUT) { const s = life?.tasks.find((q) => q.id === t.id); if (s?.done) continue; for (const [i, q] of t.steps.entries()) { if ((s?.seen[i] ?? 0) >= (q.times ?? 1)) continue; const at = placeFor(q, city); if (!at) continue; const had = out.get(at.name); if (had) had.line = `For ${Number(/^For (\d+)/.exec(had.line)?.[1] ?? 1) + 1} tasks`; else out.set(at.name, spot(at, 'task', `${t.title}, ${t.pay} coins`)); } }
  return [...out.values()].sort((a, b) => a.far - b.far);
}
/** The garage, what we have parked, and our homes. */
export function ourPlaces(city: string, life: LifeView | null): Spot[] {
  const cars = [...live.cars.values()].filter((c) => c.slot < 0 && c.city === city && isModel(c.model)).map((c) => spot({ x: c.x, z: c.z, name: MODELS[c.model as ModelId].name }, 'ours', c.lent ? 'Lent for work' : 'Parked here')), flats = (life?.flats ?? []).flatMap((f) => { const q = flatById(f.flat); return q?.city === city ? [spot({ x: q.door.x, z: q.door.z, name: q.name }, 'ours', f.until ? 'Rented' : 'Our flat')] : []; });
  return [spot({ x: GARAGE.inside.x, z: GARAGE.z1 + 2, name: 'Our garage' }, 'ours', 'Beside the house'), ...cars, ...flats].sort((a, b) => a.far - b.far);
}
const doneOf = (t: Task, seen?: readonly number[]) => t.steps.reduce((n, s, i) => n + Math.min(1, (seen?.[i] ?? 0) / (s.times ?? 1)), 0) / t.steps.length;
export function Tasks() {
  const { life, zone, partner } = useStore(), [group, setGroup] = useState('All'), [open, setOpen] = useState(''); if (!life) return null;
  const seen = new Map(life.tasks.map((t) => [t.id, t])), list = TASKS_OUT.map((t) => ({ t, s: seen.get(t.id), part: doneOf(t, seen.get(t.id)?.seen) })).filter(({ t, s }) => (group === 'Done' ? s?.done : !s?.done && (group === 'All' || HARDNESS[t.pay] === group))).sort((a, b) => Number(b.part > 0) - Number(a.part > 0) || a.t.pay - b.t.pay), count = life.tasks.filter((t) => t.done).length;
  return (
    <div className="tasks">
      <p className="quiet">Do them if you feel like it. {partner ? 'Both of you get the coins, whoever does them.' : 'When your partner has moved in, both of you get the coins.'} {count} of {TASKS_OUT.length} done.</p>
      <div className="tabs" role="tablist">{['All', 'Easy', 'A bit harder', 'Hard', 'Done'].map((g) => <button key={g} role="tab" aria-selected={g === group} onClick={() => { setGroup(g); }}>{g}</button>)}</div>
      {!list.length && <p className="quiet">{group === 'Done' ? 'None yet. The easy ones take a few minutes.' : 'All of these are done.'}</p>}
      <ul className="menu tasklist">{list.map(({ t, s, part }) => <li key={t.id} className={open === t.id ? 'open' : ''}>
        <button className="row" aria-expanded={open === t.id} onClick={() => { setOpen(open === t.id ? '' : t.id); }}><span><b>{t.title}</b><small>{t.line}</small></span><span className="pay"><b>{t.pay}</b><small>{HARDNESS[t.pay]}</small></span>{part > 0 && !s?.done && <i className="bar-line"><u style={{ width: `${part * 100}%` }} /></i>}</button>
        {open === t.id && <ol className="steps">{t.steps.map((q, i) => { const n = s?.seen[i] ?? 0, want = q.times ?? 1, ok = n >= want, at = ok ? null : placeFor(q, zone), far = q.kind === 'drive'; return <li key={i} className={ok ? 'ok' : ''}><span>{q.label}{want > 1 && !ok && <small>{far ? `${(n / 1000).toFixed(1)} of ${want / 1000} km` : `${n} of ${want}`}</small>}{q.city && q.city !== zone && !ok && <small>In {cityName(q.city)}</small>}</span>{ok ? <em>Done</em> : at && <button onClick={() => { show(at, at.name); }}>Show the way</button>}</li>; })}</ol>}
      </li>)}</ul>
    </div>
  );
}

// ---- Work -----------------------------------------------------------------------------------------------------

export const shiftNow = (raw: string): Shift | null => (raw ? (JSON.parse(raw) as Shift) : null);
const earns = (id: OutJobId): string => { const j = OUT_JOBS[id]; return id === 'pilot' ? '130 to 400 a flight' : id === 'guide' ? 'About 80 for each sight' : `About ${Math.round((j.stops * (j.stop + (j.km * (j.legs[0] + j.legs[1])) / 2000)) / 10) * 10} a shift`; };
export function Jobs() {
  const { life, zone, shift } = useStore(), [words, setWords] = useState(''), [fly, setFly] = useState(false), found = useMemo(() => findJobs(words), [words]); if (!life) return null;
  const c = here(zone), on = shiftNow(shift), left = SHIFTS_PER_DAY - life.shiftsToday, wayTo = (id: OutJobId) => { const j = OUT_JOBS[id]; if (!c) return null; if (j.at === 'airport') { const a = airportOf(c); return a ? { x: a.tickets.x, z: a.tickets.z + 2, name: 'The airport, ticket desk' } : null; } const f = nearest(zone, j.at); return f && { x: f.x, z: f.z, name: f.name }; };
  return (
    <div className="jobs">
      {on ? <div className="now"><p><b>{OUT_JOBS[on.job].name}</b> {on.job === 'pilot' ? 'on the flight deck' : `stop ${Math.min(on.i + 1, on.stops.length)} of ${on.stops.length}`}, {on.pay} coins so far</p>{on.job !== 'pilot' && <button onClick={() => { wish('end_shift', {}); close(); }}>End the shift</button>}</div> : <p className="quiet">{left > 0 ? `You can work ${left} more ${left === 1 ? 'shift' : 'shifts'} today. Vehicles for work are lent to you.` : 'That was enough work for today. Come back tomorrow.'}</p>}
      <label className="search">Search for a job<input type="search" value={words} onChange={(e) => { setWords(e.target.value); }} placeholder="plane, driving, tour" /></label>
      {!found.length && <p className="quiet">Nobody is looking for that. Try &quot;drive&quot; or &quot;airport&quot;.</p>}
      <ul className="menu">{OUT_JOB_IDS.filter((id) => found.includes(id)).map((id) => { const j = OUT_JOBS[id], mine = life.outJobs.find((q) => q.job === id), at = wayTo(id), near = !!at && Math.hypot(at.x - live.me.x, at.z - live.me.z) < 16; return <li key={id}><span><b>{j.name}</b><small>{j.line}. {earns(id)}. {j.where}.{mine && ` ${mine.shifts} ${mine.shifts === 1 ? 'shift' : 'shifts'} done.`}</small></span><span className="choices">
        {!mine ? <button className="primary" aria-label={`Apply as ${j.name}`} onClick={() => { if (id === 'pilot') set({ panel: 'exam' }); else wish('apply_job', { job: id, answers: [] }); }}>{id === 'pilot' ? 'Take the exam' : 'Apply'}</button> : near && !on && left > 0 ? <button className="primary" aria-label={`Start as ${j.name}`} onClick={() => { if (id === 'pilot') setFly(true); else { wish('start_shift', { job: id }); close(); } }}>Start a shift</button> : null}
        {at && !near && <button aria-label={`Way to work as ${j.name}`} onClick={() => { show(at, at.name); }}>Show the way</button>}</span></li>; })}</ul>
      {fly && c && <><h3>Where does the plane go tonight?</h3><div className="choices">{flightsFrom(c).map((to) => <button key={to} className="primary" onClick={() => { wish('start_shift', { job: 'pilot', to }); close(); }}>{cityName(to)}</button>)}</div></>}
    </div>
  );
}
/** The questions for whoever wants to fly. */
export function PilotExam() {
  const [said, setSaid] = useState<number[]>([]), all = EXAM.every((_, i) => said[i] !== undefined);
  return <Sheet title="The pilot's exam" wide><p className="quiet">{EXAM_NEEDS} of {EXAM.length} right answers are enough. You can try as often as you like.</p><ol className="exam">{EXAM.map((q, i) => <li key={q.q}><Question ask={q} said={said[i]} onSay={(k) => { setSaid((was) => { const next = [...was]; next[i] = k; return next; }); }} /></li>)}</ol><div className="choices"><button className="primary" disabled={!all} onClick={() => { wish('apply_job', { job: 'pilot', answers: said }); close(); }}>Hand it in</button><button onClick={() => { set({ panel: 'jobs' }); }}>Later</button></div></Sheet>;
}
const Question = ({ ask, said, onSay }: { ask: Exam; said: number | undefined; onSay: (k: number) => void }) => <fieldset><legend>{ask.q}</legend><div className="answers">{ask.answers.map((a, k) => <label key={a} className={said === k ? 'on' : ''}><input type="radio" name={ask.q} checked={said === k} onChange={() => { onSay(k); }} />{a}</label>)}</div></fieldset>;
/** What the guide says at a sight. */
export function Telling() {
  const s = shiftNow(useStore((q) => q.shift)), stop = s?.stops[s.i]; if (!stop?.ask) return null;
  return <Sheet title={stop.name}><p>The visitors look at you. {stop.ask.q}</p><div className="answers">{stop.ask.answers.map((a, k) => <button key={a} className="answer" onClick={() => { wish('next_stop', { answer: k }); close(); }}>{a}</button>)}</div></Sheet>;
}

// ---- Vehicles -------------------------------------------------------------------------------------------------

const Swatch = ({ paint }: { paint: number }) => <i className="swatch" style={{ background: `#${PAINTS[paint % PAINTS.length]!.hex.toString(16).padStart(6, '0')}` }} aria-hidden />;
export function Garage() {
  const { zone, partner, memberId } = useStore(); useStore((s) => s.fleet); const c = here(zone), mine = [...live.cars].filter(([, q]) => !q.lent && isModel(q.model)), small = mine.filter(([, q]) => MODELS[q.model as ModelId].small).length;
  const shops = (['bikes', 'cars'] as const).map((k) => ({ k, at: nearest(zone, k) }));
  return (
    <div className="garage">
      <p className="quiet">Our garage stands beside the house in every city, so what is in it is always close by. There is room for {ROOM_FOR.cars} cars and {ROOM_FOR.bikes} bikes. {mine.length - small} and {small} are ours now.</p>
      {mine.length ? <ul className="menu">{mine.map(([id, q]) => { const m = MODELS[q.model as ModelId], home = q.slot >= 0, near = !home && c === q.city, used = [live.ride.me, live.ride.partner].some((r) => r.startsWith(`own:${id}/`)); return <li key={id}><span><b><Swatch paint={q.paint} />{m.name}</b><small>{used ? 'On the road right now' : home ? 'In our garage' : `Parked in ${isCity(q.city) ? cityName(q.city) : 'the city'}${near ? `, ${metres(Math.hypot(q.x - live.me.x, q.z - live.me.z))} away` : ''}`}. Bought by {q.owner === memberId ? 'you' : partner?.name ?? 'your partner'}.</small></span><span className="choices">{near && !used && <button aria-label={`Way to ${m.name}`} onClick={() => { show(q, m.name); }}>Show the way</button>}{!home && !used && <button className="primary" aria-label={`Bring ${m.name} home`} onClick={() => { wish('tow', { ride: id }); }}>Bring it home</button>}</span></li>; })}</ul> : <p>Nothing in it yet. Bikes and cars are bought in the showrooms.</p>}
      {c ? <div className="choices"><button onClick={() => { show({ x: GARAGE.inside.x, z: GARAGE.z1 + 2 }, 'Our garage'); }}>Way to the garage</button>{shops.map(({ k, at }) => at && <button key={k} onClick={() => { show(at, at.name); }}>Way to the {k === 'bikes' ? 'bike' : 'car'} showroom</button>)}</div> : <div className="choices"><button className="primary" onClick={() => { set({ panel: 'cities' }); }}>Go out</button></div>}
    </div>
  );
}
export function Showroom({ shop, kind }: { shop: string; kind: 'cars' | 'bikes' }) {
  const { life } = useStore(), [model, setModel] = useState<ModelId>(SHOWN[kind][0]), [paint, setPaint] = useState(0), m = MODELS[model], coins = life?.coins ?? 0, short = m.price - coins; useStore((s) => s.fleet);
  const [full, setFull] = useState(false); useEffect(() => { const n = [...live.cars.values()].filter((q) => !q.lent && isModel(q.model) && MODELS[q.model].small === (kind === 'bikes')).length; setFull(n >= ROOM_FOR[kind]); }, [kind]);
  const buy = (away: boolean) => { wish('buy_ride', { shop, model, paint, away, key: newKey() }); close(); paid(away ? `${m.name}: it waits for you outside the door.` : `${m.name}: it is being brought to our garage.`); };
  return (
    <div className="showroom">
      <div className="models" role="radiogroup" aria-label="Models">{SHOWN[kind].map((id) => <button key={id} role="radio" aria-checked={model === id} onClick={() => { setModel(id); }}><img src={`/city/cards/${id}.webp`} alt="" loading="lazy" /><b>{MODELS[id].name}</b><small>{MODELS[id].price} coins</small></button>)}</div>
      <p><b>{m.name}.</b> {m.line}. Up to {Math.round(m.top * 3.6)} km/h, {m.seats === 2 ? 'room for both of you' : 'for one'}.</p>
      <div className="paints" role="radiogroup" aria-label="Colour">{PAINTS.map((p, i) => <button key={p.name} role="radio" aria-checked={paint === i} aria-label={p.name} title={p.name} style={{ background: `#${p.hex.toString(16).padStart(6, '0')}` }} onClick={() => { setPaint(i); }} />)}<span>{PAINTS[paint]!.name}</span></div>
      {full ? <p>Our garage is full. There is no way to sell one yet, so this is the last word for now.</p> : <div className="choices"><button className="primary" disabled={short > 0} onClick={() => { buy(true); }}>{short > 0 ? `You need ${short} more` : `Buy it and ride, ${m.price}`}</button>{short <= 0 && <button onClick={() => { buy(false); }}>Buy it, bring it home</button>}</div>}
    </div>
  );
}

// ---- News -----------------------------------------------------------------------------------------------------

export function News() {
  const { life, zones } = useStore(), [first] = useState(() => new Set(life?.notices.filter((n) => n.fresh).map((n) => n.id))); useEffect(() => { if (first.size) wish('seen', {}); }, [first]); if (!life) return null;
  const day = (at: number) => new Date(at).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', timeZone: zones.me });
  return life.notices.length ? <ul className="news" data-testid="news">{life.notices.map((n, i) => <li key={n.id} className={first.has(n.id) ? 'fresh' : ''}>{(i === 0 || day(life.notices[i - 1]!.at) !== day(n.at)) && <h3>{day(n.at)}</h3>}<p>{n.text}<small>{clockText(n.at, zones.me)}</small></p></li>)}</ul> : <p className="quiet">Nothing yet. Whatever happens to your savings, tasks, homes and vehicles is written here.</p>;
}
export const unread = (life: { notices: { fresh: boolean }[] } | null): number => life?.notices.filter((n) => n.fresh).length ?? 0;
