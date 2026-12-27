import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { doing } from '@s2t/shared';
import { aiming } from '../house/Things';
import { RIDING, VIEWS } from '../city/view';
import { inGame, myTurn, throwing } from '../play/play';
import { look, withPartner } from '../player/focus';
import { input, setHere } from '../player/input';
import { canFill, drag, fillScreen, key, lookAtPoint, noGhost, stayAwake } from '../player/touch';
import { set, useStore } from '../store';
import { live } from '../world';

/** A key drawn on the glass. It is down for as long as the finger is, and never stays down when it disappears. */
function Key({ code, name, className = '', children }: { code: string; name: string; className?: string; children?: ReactNode }) {
  const finger = useRef(-1);
  const up = (e?: PointerEvent) => { if (finger.current < 0 || (e && e.pointerId !== finger.current)) return; finger.current = -1; key('keyup', code); };
  useEffect(() => () => { up(); }, []);
  return (
    <button type="button" className={`key ${className}`} aria-label={name} ref={noGhost}
      onPointerDown={(e) => { e.preventDefault(); if (finger.current >= 0) return; e.currentTarget.setPointerCapture(e.pointerId); finger.current = e.pointerId; key('keydown', code); }}
      onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onContextMenu={(e) => { e.preventDefault(); }}
      onClick={(e) => { if (e.detail === 0) { key('keydown', code); key('keyup', code); } }}>
      {children ?? name}
    </button>
  );
}

const REACH = 52;
/** Left thumb: put it down anywhere on the left and push. All the way out is a hurry. */
function Stick() {
  const base = useRef<HTMLDivElement>(null), knob = useRef<HTMLElement>(null), s = useRef({ id: -1, x: 0, y: 0 });
  const rest = () => { s.current.id = -1; input.stick = null; input.run = false; const b = base.current; if (b) { b.style.left = b.style.top = ''; b.classList.remove('on'); } if (knob.current) knob.current.style.transform = ''; };
  useEffect(() => rest, []);
  const move = (e: PointerEvent) => {
    if (e.pointerId !== s.current.id) return;
    const dx = e.clientX - s.current.x, dy = e.clientY - s.current.y, far = Math.hypot(dx, dy), k = far > REACH ? REACH / far : 1;
    if (knob.current) knob.current.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    input.stick = far < 9 ? null : { x: dx / far, z: -dy / far, hurry: far > REACH * 0.92, slow: Math.min(1, far / (REACH * 0.7)) };
  };
  return (
    <div className="walkpad" data-testid="walkpad" ref={noGhost}
      onPointerDown={(e) => {
        e.preventDefault(); if (s.current.id >= 0) return;
        e.currentTarget.setPointerCapture(e.pointerId); s.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        const b = base.current; if (b) { b.style.left = `${e.clientX}px`; b.style.top = `${e.clientY}px`; b.classList.add('on'); }
      }}
      onPointerMove={move} onPointerUp={(e) => { if (e.pointerId === s.current.id) rest(); }} onPointerCancel={rest} onContextMenu={(e) => { e.preventDefault(); }}>
      <div className="stick" ref={base}><i ref={knob} /></div>
    </div>
  );
}

/** Right thumb: drag to look around. A short tap looks at what was tapped. */
function Eyes({ full }: { full: boolean }) {
  const s = useRef({ id: -1, x: 0, y: 0, far: 0, at: 0 });
  return (
    <div className={full ? 'lookpad full' : 'lookpad'} data-testid="lookpad" ref={noGhost}
      onPointerDown={(e) => { e.preventDefault(); if (s.current.id >= 0) return; e.currentTarget.setPointerCapture(e.pointerId); s.current = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, at: performance.now() }; }}
      onPointerMove={(e) => { const m = s.current; if (e.pointerId !== m.id) return; const dx = e.clientX - m.x, dy = e.clientY - m.y; m.x = e.clientX; m.y = e.clientY; m.far += Math.hypot(dx, dy); drag(dx, dy); }}
      onPointerUp={(e) => { const m = s.current; if (e.pointerId !== m.id) return; m.id = -1; if (m.far < 9 && performance.now() - m.at < 300) lookAtPoint(e.clientX, e.clientY); }}
      onPointerCancel={() => { s.current.id = -1; }} onContextMenu={(e) => { e.preventDefault(); }} />
  );
}

type Now = { use: string; thing: string; more: boolean; who: string; turn: boolean; game: '' | 'shoot' | 'dive' | 'jump'; legs: '' | 'Jump' | 'Run' | 'Walk'; remote: boolean };
const NONE: Now = { use: '', thing: '', more: false, who: '', turn: false, game: '', legs: '', remote: false };
/** Every action of the game for thumbs. What a button does is written on it. */
export function Touch() {
  const { zone, view, ride, cityReady, touch, panel, chatOpen, commanding, moment, busy, seated, waiting, asked, cooking, pet, partner, ready, help, unread } = useStore();
  const news = useStore((s) => s.life?.notices.filter((n) => n.fresh).length ?? 0), driving = ride.startsWith('own:') && ride.endsWith('/0');
  const [now, setNow] = useState(NONE), [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => { const f = () => { setFull(!!document.fullscreenElement); }; document.addEventListener('fullscreenchange', f); return () => { document.removeEventListener('fullscreenchange', f); }; }, []);
  useEffect(() => (touch ? stayAwake() : undefined), [touch]);
  useEffect(() => {
    if (!touch) return;
    const t = setInterval(() => {
      const f = look(), p = withPartner(), g = live.game;
      const next: Now = { use: f?.choices[0]?.label ?? '', thing: f?.name ?? '', more: (f?.choices.length ?? 0) > 1, who: p?.name ?? '', turn: !!aiming.item,
        game: !g || !inGame() || g.over ? '' : myTurn() ? 'shoot' : g.kind === 'penalties' ? 'dive' : g.kind === 'one_on_one' ? 'jump' : '',
        legs: live.spot.me || live.ride.me || view === 'sky' || live.seat.me || live.pair || live.busy.me || live.carry.me ? '' : input.stick && input.stick.z > 0.3 ? (input.run ? 'Walk' : 'Run') : 'Jump', remote: !!setHere() };
      setNow((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
    }, 100);
    return () => { clearInterval(t); };
  }, [touch, view]);
  if (!touch || !(zone ? cityReady : ready)) return null;
  if (panel || chatOpen || commanding) return null;
  const act = moment ?? busy, reps = !!doing(act)?.rep && !live.seat.me.endsWith('/spot'), space = cooking?.mine ? 'Cook' : now.game === 'shoot' ? (live.game && throwing(live.game) ? 'Throw' : 'Shoot') : now.game === 'jump' ? 'Jump' : reps ? 'Now' : '';
  return (
    <div className="touch" data-testid="touch">
      {!now.game && <Stick />}<Eyes full={!!now.game} />
      <div className="keys menu">
        <Key code="KeyB" name="Your things">Things</Key>
        <Key code="KeyT" name="Chat">{unread ? `${unread} new` : 'Chat'}</Key>
        <Key code="KeyM" name="Map" />
        <Key code="KeyP" name="Phone">{news ? `Phone ${news}` : 'Phone'}</Key>{zone && <><Key code="KeyG" name="View"><small>View</small>{(ride ? RIDING : VIEWS).find((v) => v.id === view)?.name ?? 'My eyes'}</Key></>}
        {pet && !zone && <Key code="KeyC" name={`Talk to ${pet.name}`}>{pet.name}</Key>}
        <Key code="KeyL" name={zone ? 'Go home' : 'Leave the house'}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><path d="M13 4H5v16h8M10 12h10M16 8l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2.2" /></svg></Key>
        {!full && canFill() && <button type="button" className="key" onClick={() => void fillScreen()} aria-label="Full screen"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" strokeWidth="2.4" /></svg></button>}
      </div>
      <div className="keys right">
        {(act || seated || waiting) && <Key code="KeyX" name="Stop" className="stop">{moment ? 'Let go' : busy ? 'Stop' : seated ? 'Get up' : 'Never mind'}</Key>}
        {(act === 'watch' || (!act && seated)) && now.remote && <Key code="KeyF" name="Remote" />}
        {!act && now.turn && <Key code="KeyR" name="Turn it">Turn it</Key>}
        {!act && partner && now.who && !asked && <Key code="KeyQ" name="Your partner" className="love">{now.who}</Key>}
        {!act && now.use && <Key code="KeyE" name="Use" className="main"><small>{now.thing}</small>{now.use}{now.more && <small>hold for more</small>}</Key>}
        {now.game === 'dive' && <><Key code="KeyA" name="Dive left" className="wide">Dive left</Key><Key code="KeyW" name="Jump" className="wide">Jump</Key><Key code="KeyD" name="Dive right" className="wide">Dive right</Key></>}
        {!space && !act && now.legs && <Key code="Space" name={now.legs} className="legs" />}
        {driving && <Key code="Space" name="Brake" className="big" />}
        {space && <Key code="Space" name={space} className="main big" />}
      </div>
      {help && (
        <div className="thumbs" role="dialog" aria-label="How to play">
          <p><b>Left thumb</b> walks. Push further to hurry, or press <b>Run</b>.</p><p><b>Right thumb</b> looks around. Tap a thing to look at it. <b>Map</b> shows the way from any place to any other. {zone ? <><b>Phone</b> has the camera, cabs and tickets, and <b>View</b> goes from your own eyes to behind you, to high above the city.</> : 'The open door beside it leaves the house. At the front door you choose which city lies outside.'}</p><p>The button on the right does what it says. <b>Hold</b> it for more.</p>
          <p className="choices"><button type="button" className="primary" onClick={() => { set({ help: false }); }}>Got it</button>{!full && canFill() && <button type="button" onClick={() => { set({ help: false }); void fillScreen(); }}>Play full screen</button>}</p>
        </div>
      )}
      <div className="turn" role="alert"><p>Turn your phone on its side</p><small>The house is wide. It opens by itself when you turn.</small>{canFill() && <button type="button" className="primary" onClick={() => void fillScreen()}>Turn it for me</button>}</div>
    </div>
  );
}
