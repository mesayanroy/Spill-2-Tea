import { CITIES, COACH_SECONDS, FLIGHT, isCity, placeKind, rideOf } from '@s2t/shared/city';
import { useEffect, useRef, useState } from 'react';
import { stopAll, wish } from '../net/session';
import { drag } from '../player/touch';
import { get, set, unlock, useStore } from '../store';
import { Asking, Chat, Curtain, Life, Looking, Note, Ring, Times, VoiceLine } from '../ui/Hud';
import { Touch } from '../ui/Touch';
import { live, serverNow } from '../world';
import { shoot, shutter } from './camera';
import { CityPanels } from './CityPanels';
import { cityOf } from './focus';
import { cabGoal, follow, metres, way } from './guide';
import { Meeting } from './Meeting';
import { RIDING, VIEWS } from './view';
import type { World } from './world';

/** Everything on the glass while one is out. */
export function CityHud({ world }: { world: World }) {
  const s = useStore(), [place, setPlace] = useState(''), city = isCity(s.zone) ? CITIES[s.zone].name : '';
  useEffect(() => { const t = setInterval(() => { const u = world.unit; setPlace(u ? `${u.name}|${placeKind(u.kind).label}` : world.ride ? '' : `${CITIES[world.city].name}|${CITIES[world.city].line}`); }, 250); return () => { clearInterval(t); }; }, [world]);
  const [name = '', line = ''] = place.split('|'), phone = s.view === 'camera' || s.view === 'selfie', plain = s.view === 'eyes' || s.view === 'behind';
  return (
    <div className={`hud city${s.touch ? ' glass' : ''}${phone ? ' framing' : ''}`}>
      <div id="cloud" className="cloud" aria-hidden /><div id="blink" className="blink" aria-hidden><Card /></div>
      {!s.cityReady && <div className="veil town"><p>{world.ride ? `Coming to ${CITIES[world.city].name}` : `Out into ${city}`}</p></div>}
      <Curtain />
      {s.view === 'eyes' && <div className="dot" />}
      {phone && <Viewfinder world={world} />}
      {s.view === 'sky' && <Above world={world} />}
      {!phone && !s.touch && !s.chatOpen && s.cityReady && <Views />}
      {!phone && <Touch />}
      {!s.touch && plain && <Looking />}
      {!phone && <Life />}
      <Asking /><Meeting />
      {!phone && <Way />}{!phone && <Journey world={world} />}
      <Note /><Ring /><CityPanels />
      {plain && name && <div key={name} className="roomname">{name}<small>{line}</small></div>}
      {!phone && <div className="status">
        {s.reconnecting && <p className="warn">Reconnecting…</p>}
        <p data-testid="partner">{s.partner ? `${s.partner.name} is ${!s.partner.online ? (s.partner.asleep ? 'asleep' : 'reconnecting') : s.partnerZone === s.zone ? 'here with you' : s.partnerZone ? `in ${cityOf(s.partnerZone)}` : 'at home'}` : 'Your partner has not moved in yet'}</p>
        <VoiceLine /><Times />
      </div>}
      {!s.touch && plain && !s.locked && !s.chatOpen && !s.panel && s.cityReady && <p className="hint">Click to look around</p>}
      {s.help && !s.panel && !s.touch && plain && <dl className="help" aria-label="Commands">
        <dt>P</dt><dd>phone: pictures, cabs, tickets</dd><dt>M</dt><dd>map of the city</dd><dt>G</dt><dd>my eyes, behind me, from above</dd><dt>L</dt><dd>go home</dd>
        <dt>W A S D</dt><dd>walk</dd><dt>Shift</dt><dd>hurry</dd><dt>Space</dt><dd>jump, with W run</dd><dt>E</dt><dd>use, hold for more</dd><dt>Q</dt><dd>your partner</dd><dt>X</dt><dd>stop, get up</dd><dt>T</dt><dd>chat</dd><dt>V</dt><dd>voice chat, mute</dd><dt>H</dt><dd>hide this card</dd>
      </dl>}
      {!phone && <Chat />}
    </div>
  );
}
/** Always in sight: how one looks at the city. On glass the same choice is a button in the row at the top. */
function Views() {
  const { view, ride } = useStore();
  return <div className="views" role="group" aria-label="View" data-testid="views">{(ride ? RIDING : VIEWS).map((v) => <button key={v.id} aria-pressed={view === v.id} onClick={() => { set({ view: v.id }); }}>{v.name}</button>)}<kbd>G</kbd></div>;
}
/** Which way to walk, and how far. */
function Way() {
  const asked = useStore((s) => s.goal), trip = useStore((s) => s.trip), panel = useStore((s) => s.panel), [cab, setCab] = useState(''), goal = asked ?? (cab ? { name: cab } : null), arrow = useRef<SVGSVGElement>(null), far = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (!asked && !trip) { setCab(''); return; } const t = setInterval(() => { setCab(asked ? '' : cabGoal()?.name ?? ''); follow(performance.now()); if (arrow.current) arrow.current.style.transform = `rotate(${(-way.turn * 180) / Math.PI}deg)`; if (far.current) far.current.textContent = metres(way.left); }, 60); return () => { clearInterval(t); }; }, [asked, trip]);
  if (!goal || panel) return null;
  return <div className="way" data-testid="way"><svg ref={arrow} viewBox="0 0 24 24" width="38" height="38" aria-hidden><path d="M12 2l7 18l-7-4l-7 4z" fill="#ff8200" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" /></svg><p><b>{goal.name}</b><span ref={far} /></p>{asked && <button onClick={() => { set({ goal: null }); }} aria-label="Stop showing the way">Stop</button>}</div>;
}
const flightWords = (t: number): string => (t < FLIGHT.push ? 'Doors closed' : t < FLIGHT.taxi ? 'Pushing back' : t < FLIGHT.roll ? 'To the runway' : t < FLIGHT.lift ? 'Taking off' : t < FLIGHT.cloud ? 'Climbing over the city' : t < FLIGHT.out ? 'Above the clouds' : t < FLIGHT.touch ? 'Coming down' : t < FLIGHT.slow ? 'Landed' : 'To the gate');
/** The ride that comes, and the one we are on. */
function Journey({ world }: { world: World }) {
  const { trip, ride, partner, touch, view, zone } = useStore(), [now, setNow] = useState(serverNow()), on = trip !== '' || ride !== '';
  useEffect(() => { if (!on) return; const t = setInterval(() => { setNow(serverNow()); }, 250); return () => { clearInterval(t); }; }, [on]);
  if (!on) return null; const t = live.trip, r = ride ? rideOf(ride) : null, w = world.ride; let head = '', line = '', part = -1, skip = '';
  if (r?.bus != null) { head = w?.going ? 'On the city bus' : 'The bus has stopped'; line = w?.going ? 'It stops at every big crossing' : 'E gets you off here'; if (touch && !w?.going) line = 'You can get off here'; }
  else if (t) {
    const inside = r?.id === t.id, s = t.at ? (now - t.at) / 1000 : -1, thing = t.kind === 'auto' ? 'auto' : t.kind === 'cab' ? (CITIES[t.city].taxi === 'taxi' ? 'taxi' : 'cab') : t.kind === 'coach' ? 'coach' : 'plane', far = t.kind === 'flight' ? FLIGHT.end : t.kind === 'coach' ? COACH_SECONDS : t.ms / 1000;
    if (!inside) { if (s > 0 || t.city !== zone) return null; const wait = Math.ceil((t.comes - now) / 1000); head = `Your ${thing} to ${t.name}`; line = wait > 0 ? `Here in ${wait} seconds` : t.kind === 'cab' || t.kind === 'auto' ? 'It is at the kerb' : `${partner?.name ?? 'They'} waits on board`; }
    else if (s < 0) { head = t.kind === 'flight' ? `Flight to ${t.name}` : `To ${t.name}`; line = t.at ? `We leave in ${Math.max(1, Math.ceil(-s))} seconds` : 'Ready'; skip = 'Set off now'; }
    else { part = Math.min(1, s / far); head = t.kind === 'flight' ? flightWords(s) : `To ${t.name}`; line = t.kind === 'flight' ? `${cityOf(t.city)} to ${t.name}` : t.kind === 'coach' ? 'Through the hills' : `${metres(w?.left ?? 0)} to go`; skip = 'Arrive at once'; }
  }
  if (!head) return null;
  return <div className="journey" data-testid="journey"><p><b>{head}</b><span>{line}</span></p>{part >= 0 && <i><u style={{ width: `${part * 100}%` }} /></i>}{r && !get().panel && <div className="choices"><button onClick={() => { set({ view: view === 'sky' ? 'eyes' : 'sky' }); }}>{view === 'sky' ? 'From my seat' : 'From outside'}{!touch && <> <kbd>G</kbd></>}</button>{skip && <button onClick={() => { wish('hop_off', { skip: true }); }}>{skip}</button>}</div>}</div>;
}
/** What is said while the eyes are closed on a long road. */
function Card() { const trip = useStore((s) => s.trip), t = trip ? live.trip : null; return t?.kind === 'coach' ? <p>{cityOf(t.city)} to {t.name}<small>An hour of bends, tea at a stall, and a river far below</small></p> : null; }
function Above({ world }: { world: World }) {
  const touch = useStore((s) => s.touch), hold = useRef(0), press = (by: number) => { const go = () => { world.sky.high = Math.min(1200, Math.max(3, world.sky.high * by)); hold.current = requestAnimationFrame(go); }; go(); }, free = () => { cancelAnimationFrame(hold.current); }; useEffect(() => free, []);
  const B = ({ by, children }: { by: number; children: string }) => <button onPointerDown={(e) => { e.preventDefault(); press(by); }} onPointerUp={free} onPointerLeave={free} onPointerCancel={free}>{children}</button>;
  return <div className="above"><p>{world.ride ? 'From outside' : 'From above'}{!touch && <span> Mouse looks, wheel goes up and down, W A S D moves, <kbd>G</kbd> back</span>}</p><div className="choices"><B by={1.025}>Higher</B><B by={1 / 1.025}>Lower</B><button className="primary" onClick={() => { set({ view: 'eyes' }); }}>Back to my eyes</button></div></div>;
}
/** The phone held up: the picture it would take, and the round button. */
function Viewfinder({ world }: { world: World }) {
  const { view, touch, partner, locked, moment } = useStore(), [, draw] = useState(0), [flash, setFlash] = useState(0), last = shutter.now, tall = view === 'selfie';
  useEffect(() => { const f = () => { draw((n) => n + 1); setFlash((n) => n + 1); }; shutter.listeners.add(f); return () => { shutter.listeners.delete(f); }; }, []);
  const near = view === 'selfie' && partner && live.partner && Math.hypot(live.partner.x - live.me.x, live.partner.z - live.me.z) < 1.7;
  return (
    <div className={`finder ${tall ? 'tall' : 'wide'}`} data-testid="finder">
      {touch && <Drag />}
      <div className="cutout"><i /><i /><i /><i /></div>{flash > 0 && <div key={flash} className="flash" />}
      <div className="controls">
        <button className="last" aria-label="Your photos" onClick={() => { unlock(); set({ panel: 'phone', view: 'eyes' }); }}>{last && <img src={last.data} alt="" />}</button>
        <button className="round" aria-label="Take the picture" data-testid="shutter" onClick={() => { shoot(world); }} />
        <button onClick={() => { set({ view: tall ? 'camera' : 'selfie' }); }}>{tall ? 'Turn it around' : 'Selfie'}{!touch && <> <kbd>F</kbd></>}</button>
        <label>Zoom<input type="range" min={tall ? 0.8 : 0.7} max={tall ? 1.8 : 6} step={0.05} defaultValue={world.phone.zoom} onChange={(e) => { world.phone.zoom = Number(e.target.value); }} /></label>
        {moment && <button className="stop" onClick={stopAll}>Let go</button>}
        <button onClick={() => { set({ view: 'eyes' }); }}>Put away{!touch && <> <kbd>X</kbd></>}</button>
      </div>
      <p className="tip">{tall ? (near ? 'Both of you are in the picture' : partner && live.partner ? `Ask ${partner.name} for a photo together with Q, and stand side by side` : 'Look a little to the side, it suits everybody') : world.placeName()}{!touch && !locked && '. Click the picture to aim'}</p>
    </div>
  );
}
/** One finger aims the phone. */
function Drag() {
  const s = useRef({ id: -1, x: 0, y: 0 });
  return <div className="lookpad full" onPointerDown={(e) => { if (s.current.id >= 0) return; e.currentTarget.setPointerCapture(e.pointerId); s.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; }} onPointerMove={(e) => { const m = s.current; if (m.id !== e.pointerId) return; drag(e.clientX - m.x, e.clientY - m.y); m.x = e.clientX; m.y = e.clientY; }} onPointerUp={() => { s.current.id = -1; }} onPointerCancel={() => { s.current.id = -1; }} />;
}
