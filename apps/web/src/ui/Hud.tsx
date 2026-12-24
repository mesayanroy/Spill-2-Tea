import { ROOM_INFO, type RoomId } from '@s2t/shared';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { say, unsay } from '../net/session';
import { toggleMute } from '../net/voice';
import { set, useStore } from '../store';
import { live } from '../world';

const VOICE = {
  off: 'Voice is off', connecting: 'Voice is connecting', on: 'Mic on', muted: 'Mic muted',
  denied: 'No microphone. You can still listen', unavailable: 'Voice is not set up on this server',
} as const;

export function Hud() {
  const s = useStore();
  const [room, setRoom] = useState<RoomId | null>(null);
  useEffect(() => { const t = setInterval(() => setRoom(live.room), 250); return () => clearInterval(t); }, []);
  return (
    <div className="hud">
      {!s.ready && <div className="veil"><p>Opening the door…</p></div>}
      <div className="dot" />
      <div key={room ?? 'garden'} className="roomname">{room ? ROOM_INFO[room].name : 'Garden'}</div>
      <div className="status">
        {s.reconnecting && <p className="warn">Reconnecting…</p>}
        <p data-testid="partner">{s.partner ? `${s.partner.name} is ${s.partner.online ? 'home' : 'reconnecting'}` : 'Your partner is not home yet'}</p>
        <button data-testid="voice" onClick={toggleMute} disabled={s.voice !== 'on' && s.voice !== 'muted'}>{VOICE[s.voice]}</button>
      </div>
      {s.code && !s.partner && (
        <div className="invite">
          <p>Give this code to your partner</p>
          <strong data-testid="code">{s.code}</strong>
          <small>It works once, for 48 hours.</small>
        </div>
      )}
      {!s.locked && !s.chatOpen && s.ready && <p className="hint">Click to look around</p>}
      {s.help && (
        <dl className="help">
          <dt>W A S D</dt><dd>walk</dd><dt>Mouse</dt><dd>look</dd><dt>Shift</dt><dd>hurry</dd>
          <dt>T</dt><dd>chat</dd><dt>V</dt><dd>mute</dd><dt>H</dt><dd>hide this card</dd>
        </dl>
      )}
      <Chat />
    </div>
  );
}

function Chat() {
  const { chat, chatOpen, memberId, unread } = useStore();
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [chat, chatOpen]);
  const send = (e: FormEvent) => { e.preventDefault(); if (text.trim()) say(text.trim()); setText(''); };
  if (!chatOpen) return <button className="chatbutton" onClick={() => set({ chatOpen: true, unread: 0 })}>{unread ? `${unread} new` : 'Chat'}</button>;
  return (
    <section className="chat" aria-label="Chat">
      <header><h2>Just the two of you</h2><button onClick={() => set({ chatOpen: false })} aria-label="Close chat">Close</button></header>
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
