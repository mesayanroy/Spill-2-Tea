import { LEVELS, ROOM_INFO, clockText, doing, stairShade, type RoomId } from '@s2t/shared';
import { useEffect, useReducer, useRef, useState, type FormEvent } from 'react';
import { askLabel, say, unsay, wish } from '../net/session';
import { look, withPartner } from '../player/focus';
import { choose, closeWheel, setHere, wheel } from '../player/input';
import { beat } from '../avatar/actors';
import { taken } from '../avatar/moment';
import { live, serverNow } from '../world';
import { Cooking } from './Cooking';
import { Command } from '../pet/Command';
import { GameHud } from '../play/GameHud';
import { Panels } from './Panels';
import { Touch } from './Touch';
import { leaveVoice, voiceKey } from '../net/voice';
import { setGoal, placeName } from '../player/guide';
import { Way } from './Plan';
import { get, set, tell, useStore } from '../store';

/** The voice chat in one line: joining, waiting for the other, and then the microphone. */
function VoiceLine() {
  const { voice, line, theirVoice, partner } = useStore(), who = partner?.name ?? 'your partner', inside = voice !== 'off' && voice !== 'asking';
  const text = voice === 'asking' ? 'Asking for the microphone' : !inside ? (theirVoice ? `${who} is in the voice chat. Join` : 'Join voice chat') : line === 'none' ? `Voice chat, waiting for ${who}` : line === 'connecting' ? 'Voice chat is connecting' : line === 'failed' ? 'Voice chat could not connect'
    : { on: 'Mic on', muted: 'Mic muted', denied: 'No microphone. You can still listen' }[voice];
  return <div className="talk"><button data-testid="voice" className={theirVoice && !inside ? 'call' : ''} onClick={voiceKey} disabled={voice === 'asking' || voice === 'denied'}>{text}</button>{inside && <button className="leave" onClick={leaveVoice}>Leave the voice chat</button>}</div>;
}

/** Phones hand the link straight to the app you write to each other with. */
const canSend = () => get().touch && 'share' in navigator;
function invite(code: string) {
  const url = `${location.origin}/?code=${code}`;
  if (canSend()) { void navigator.share({ title: 'Spill 2 Tea', text: 'Come home. I am waiting for you.', url }).catch(() => { /* changed their mind */ }); return; }
  void navigator.clipboard.writeText(url).then(() => { tell('The link is copied. Send it to your partner.'); }, () => { tell('Could not copy. Send them the code instead.'); });
}

export function Hud() {
  const s = useStore();
  const [room, setRoom] = useState<RoomId | null>(null);
  useEffect(() => { const t = setInterval(() => setRoom(live.room), 250); return () => clearInterval(t); }, []);
  return (
    <div className={s.touch ? 'hud glass' : 'hud'}>
      {!s.ready && <div className="veil"><p>Opening the door…</p></div>}
      <Curtain />
      <Mist />
      <Shade />
      <Reps />
      <GameHud />
      <div className="dot" />
      <Touch />
      {!s.touch && <Looking />}
      <Life />
      <Asking />
      <Meeting />
      <Way />
      <Command />
      <Cooking />
      <Note />
      <Ring />
      <Panels />
      <div key={room ?? 'garden'} className="roomname">{room ? ROOM_INFO[room].name : 'Garden'}<small>{s.touch ? 'Tap Map to go somewhere' : <><kbd>M</kbd> map, to go somewhere</>}</small></div>
      <div className="status">
        {s.reconnecting && <p className="warn">Reconnecting…</p>}
        <p data-testid="partner">{s.partner ? `${s.partner.name} is ${s.partner.online ? 'home' : s.partner.asleep ? 'asleep' : 'reconnecting'}` : 'Your partner is not home yet'}</p>
        <VoiceLine />
        <Times />
      </div>
      {s.door.asking ? (
        <div className="invite" role="alertdialog" aria-label="Someone is at the door">
          <p>{s.door.asking.name} is at the door with your code.</p>
          <div className="choices"><button className="primary" onClick={() => wish('admit', { id: s.door.asking!.id, yes: true })}>Let them in</button><button onClick={() => wish('admit', { id: s.door.asking!.id, yes: false })}>I do not know them</button></div>
        </div>
      ) : s.door.code && !s.partner && (
        <div className="invite">
          <p>Give this code to your partner</p>
          <strong data-testid="code">{s.door.code}</strong>
          <button onClick={() => { invite(s.door.code!); }}>{canSend() ? 'Send a link' : 'Copy a link with the code'}</button>
          <small>It works once, for 48 hours. You will be asked before anyone comes in.</small>
        </div>
      )}
      {!s.touch && !s.locked && !s.chatOpen && !s.panel && s.ready && <p className="hint">Click to look around</p>}
      {s.help && !s.panel && !s.touch && (
        <dl className="help" aria-label="Commands">
          <dt>M</dt><dd>map: from where to where</dd><dt>L</dt><dd>leave the house</dd>
          <dt>W A S D</dt><dd>walk</dd><dt>Mouse</dt><dd>look</dd><dt>Shift</dt><dd>hurry</dd>
          <dt>Space</dt><dd>jump, with W run</dd>
          <dt>E</dt><dd>use, hold for more</dd><dt>Q</dt><dd>your partner</dd><dt>X</dt><dd>stop, always</dd>
          <dt>B</dt><dd>your things</dd><dt>T</dt><dd>chat</dd>{s.pet && <><dt>C</dt><dd>tell {s.pet.name}</dd></>}<dt>F</dt><dd>remote control</dd><dt>V</dt><dd>voice chat, mute</dd><dt>H</dt><dd>hide this card</dd>
        </dl>
      )}
      <Chat />
    </div>
  );
}

/** Eyes closing: softly for a kiss, and for a night's sleep, which opens again on the morning. */
function Curtain() {
  const ref = useRef<HTMLDivElement>(null), { moment } = useStore(), night = moment === 'sleep' || moment === 'sleep_back', kiss = moment?.startsWith('kiss');
  useEffect(() => {
    const el = ref.current;
    if (!el || (!night && !kiss)) return;
    let id = 0;
    const go = () => {
      const p = live.pair, t = p ? (serverNow() - p.startAt) / 1000 : 0, ramp = (a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
      const shut = !p ? 0 : night ? ramp(5, 8) * (1 - ramp(12, 15)) : Math.min(1, Math.max(0, (taken(p, serverNow()) - 0.35) / 0.4)); // shut before the faces touch
      el.style.opacity = String(shut);
      el.dataset.morning = String(night && t > 9.5 && t < 16);
      id = requestAnimationFrame(go);
    };
    go();
    return () => { cancelAnimationFrame(id); el.style.opacity = '0'; };
  }, [night, kiss]);
  return <div ref={ref} className={night ? 'curtain night' : 'curtain'} aria-hidden>{night && <p>Good morning</p>}</div>;
}

/** The beat of a set at the gym. Space on the count makes it a clean one. */
function Reps() {
  const { moment, busy, touch } = useStore(), what = moment ?? busy ?? '', rep = doing(what)?.rep, spot = live.seat.me.endsWith('/spot');
  const ref = useRef<HTMLDivElement>(null), [n, setN] = useState({ done: 0, clean: 0 });
  useEffect(() => {
    if (!rep) return;
    const s = { done: 0, clean: 0, last: -1, hit: false };
    const press = (e: KeyboardEvent) => { if (e.code === 'Space' && !e.repeat && beat(rep) > 0.72) s.hit = true; };
    let id = 0;
    const go = () => {
      const k = beat(rep), turn = Math.floor(serverNow() / 1000 / rep);
      if (ref.current) ref.current.style.setProperty('--k', String(k));
      if (turn !== s.last) { if (s.last >= 0) { s.done++; if (s.hit) s.clean++; setN({ done: s.done, clean: s.clean }); } s.last = turn; s.hit = false; }
      id = requestAnimationFrame(go);
    };
    addEventListener('keydown', press); go();
    return () => { removeEventListener('keydown', press); cancelAnimationFrame(id); setN({ done: 0, clean: 0 }); };
  }, [rep]);
  if (!rep) return null;
  return <div className="reps" ref={ref}><i /><p><b>{n.done}</b> {spot ? 'count for them' : touch ? 'press Now at the top' : <><kbd>Space</kbd> at the top</>}</p>{n.clean > 0 && <small>{n.clean} clean</small>}</div>;
}

/** It gets dark halfway down the stairs, where one level becomes the other. */
function Shade() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { let id = 0; const go = () => { if (ref.current) ref.current.style.opacity = String(stairShade(live.me.x, live.me.z)); id = requestAnimationFrame(go); }; go(); return () => { cancelAnimationFrame(id); }; }, []);
  return <div ref={ref} className="curtain shade" aria-hidden />;
}

/** Warm mist at the edges of the view while in the shower or the bath. */
function Mist() {
  const { moment, busy } = useStore(), veil = doing(moment ?? busy ?? '')?.veil;
  return <div className={`mist ${veil ?? ''}`} aria-hidden />;
}

/** What E and Q would do right now. */
function Looking() {
  const [text, setText] = useState<{ name: string; main: string; more: boolean; q: string } | null>(null);
  const { moment, seated, busy, panel, commanding } = useStore();
  useEffect(() => {
    const t = setInterval(() => {
      const f = look(), p = withPartner();
      setText((was) => { const next = f || p ? { name: f?.name ?? '', main: f?.choices[0]!.label ?? '', more: (f?.choices.length ?? 0) > 1, q: p?.name ?? '' } : null; return JSON.stringify(was) === JSON.stringify(next) ? was : next; });
    }, 120);
    return () => { clearInterval(t); };
  }, []);
  if (panel || commanding) return null;
  const remote = (moment === 'watch' || busy === 'watch' || seated) && setHere() ? <><kbd>F</kbd> remote control</> : null;
  if (moment || busy) return <p className="looking"><kbd>X</kbd> {moment ? 'let go' : 'stop'}{remote && <> {remote}</>}</p>;
  return (
    <div className="looking" data-testid="looking">
      {text?.main && <p><b>{text.name}</b> <kbd>E</kbd> {text.main}{text.more && <small> hold for more</small>}</p>}
      {text?.q && <p><kbd>Q</kbd> {text.q}</p>}
      {seated && <p><kbd>X</kbd> get up{remote && <> {remote}</>}</p>}
    </div>
  );
}

function Life() {
  const life = useStore((s) => s.life), gains = useStore((s) => s.gains);
  useEffect(() => { if (!gains) return; const t = setTimeout(() => { set({ gains: null }); }, 6000); return () => { clearTimeout(t); }; }, [gains]);
  if (!life) return null;
  const up = (v = 0) => (v > 0 ? <b className="up"> +{v}</b> : null);
  const need = ([['energy', 'Tired'], ['food', 'Hungry'], ['hygiene', 'Could use a wash']] as const).filter(([k]) => life.needs[k] < 30).map(([, t]) => t);
  return (
    <div className="life">
      <div className="love" role="meter" aria-label="Love" aria-valuenow={Math.round(life.bond)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${life.bond}%` }} /></div>
      <p><span data-testid="coins">{life.coins}</span> coins, <span data-testid="hearts">{life.hearts}</span> hearts. {LEVELS[life.level]!.name}</p>
      <p className="score" data-testid="score">Health {Math.round(life.health)}{up(gains?.health)}, love {Math.round(life.bond)}{up(gains?.love)}, trust {life.trust}{up(gains?.trust)}</p>
      {need.length > 0 && <p className="warn">{need.join('. ')}</p>}
    </div>
  );
}

function Asking() {
  const { asked, waiting, touch } = useStore();
  if (asked) return (
    <div className="asked" role="alertdialog" aria-label="A request" data-testid="asked">
      <p>{asked.text}</p>
      <div className="choices"><button className="primary" onClick={() => { wish('answer', { id: asked.id, yes: true }); set({ asked: null }); }}>Yes <kbd>Y</kbd></button><button onClick={() => { wish('answer', { id: asked.id, yes: false }); set({ asked: null }); }}>Not now <kbd>N</kbd></button></div>
    </div>
  );
  return waiting ? <div className="asked"><p>{askLabel(waiting.action)}? Waiting for their answer.{!touch && <> <kbd>X</kbd> never mind</>}</p></div> : null;
}

/** The partner put a pin on the map and asks me to come. */
function Meeting() {
  const { meet, asked, panel } = useStore();
  useEffect(() => { if (!meet) return; const t = setTimeout(() => { set({ meet: null }); }, 30_000); return () => { clearTimeout(t); }; }, [meet]);
  if (!meet || asked || panel) return null;
  const name = placeName(meet.x, meet.z);
  return (
    <div className="asked" role="alertdialog" aria-label="Come here" data-testid="meet">
      <p>{meet.from} would like you to come. Place: {name}.</p>
      <div className="choices"><button className="primary" onClick={() => { setGoal({ x: meet.x, z: meet.z, name }); set({ meet: null }); }}>Show me the way</button><button onClick={() => { set({ meet: null }); }}>Not now</button></div>
    </div>
  );
}

function Note() {
  const note = useStore((s) => s.note);
  return <div className="note" role="status">{note && <p key={note.id}>{note.text}</p>}</div>;
}

/** What time it is for the other, and at home. */
function Times() {
  const { zones, partner, raining } = useStore(), [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => { const t = setInterval(tick, 5000); return () => { clearInterval(t); }; }, []);
  const now = serverNow(), theirs = clockText(now, zones.partner), house = clockText(now, zones.house);
  return (
    <p className="times" data-testid="times">
      {partner && zones.partner !== zones.me && <>{theirs} for {partner.name}<br /></>}
      {house} at home{raining && ', rain'}
    </p>
  );
}

function Ring() {
  const [, draw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => { wheel.listeners.add(draw); return () => { wheel.listeners.delete(draw); }; }, []);
  const w = wheel.now;
  if (!w) return null;
  const n = w.choices.length, R = n > 7 ? 11 : 9;
  return (
    <div className="ring" role="menu" aria-label={w.name}>
      <button className="hub" onClick={closeWheel}>{w.name}</button>
      {w.choices.map((c, i) => {
        const a = (i / n) * Math.PI * 2;
        return <button key={c.label} role="menuitem" className={i === w.picked ? 'on' : ''} style={{ left: `calc(50% + ${Math.sin(a) * R * 1.35}rem)`, top: `calc(50% - ${Math.cos(a) * R * 0.92}rem)` }} onClick={() => { choose(i); }}>{i < 9 && <kbd>{i + 1}</kbd>} {c.label}</button>;
      })}
    </div>
  );
}

function Chat() {
  const { chat, chatOpen, memberId, unread, touch } = useStore();
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [chat, chatOpen]);
  const send = (e: FormEvent) => { e.preventDefault(); if (text.trim()) say(text.trim()); setText(''); };
  if (!chatOpen) return touch ? null : <div className="corner"><button className="mapbutton" onClick={() => { set({ panel: 'map' }); }}>Map <kbd>M</kbd></button><button onClick={() => { set({ panel: 'leave' }); }}>Leave <kbd>L</kbd></button><button className="chatbutton" onClick={() => set({ chatOpen: true, unread: 0 })}>{unread ? `${unread} new` : 'Chat'}</button></div>;
  return (
    <section className="chat" aria-label="Chat">
      <header><h2>Just the two of you</h2><button className="tomap" onClick={() => { set({ chatOpen: false, panel: 'map' }); }}>Map</button><button onClick={() => set({ chatOpen: false })} aria-label="Close chat">Close</button></header>
      <div className="lines" data-testid="chat">
        {chat.map((l) => (
          <p key={l.id} className={l.from === memberId ? 'mine' : ''}>
            {l.text}
            {l.from === memberId && <button onClick={() => unsay(l.id)} aria-label="Delete message">Delete</button>}
          </p>
        ))}
        <div ref={end} />
      </div>
      <form onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} autoFocus placeholder="Say something" aria-label="Message"
          onKeyDown={(e) => { if (e.key === 'Escape') set({ chatOpen: false }); }} />
        <button className="primary">Send</button>
      </form>
    </section>
  );
}
