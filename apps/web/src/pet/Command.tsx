import { suggest } from '@s2t/shared';
import { useEffect, useRef, useState } from 'react';
import { wish } from '../net/session';
import { set, useStore } from '../store';

/** One line for the pet. Arrows pick a suggestion, Tab takes it, Enter says it. */
export function Command() {
  const { pet, commanding, touch } = useStore(), [text, setText] = useState(''), [at, setAt] = useState(0), said = useRef<string[]>([]);
  const ideas = pet && commanding ? suggest(text, pet.needs.trust) : [];
  useEffect(() => { if (commanding) { setText(''); setAt(0); } }, [commanding]);
  if (!pet || !commanding) return null;
  const say = (line: string) => { if (line.trim()) { wish('pet_say', { text: line.trim() }); said.current = [line.trim(), ...said.current.filter((l) => l !== line.trim())].slice(0, 20); } set({ commanding: false }); };
  return (
    <form className="command" data-testid="command" onSubmit={(e) => { e.preventDefault(); say(text); }}>
      <label htmlFor="command">{pet.name},</label>
      <input id="command" autoFocus autoComplete="off" spellCheck={false} value={text} maxLength={120} placeholder="sit" aria-describedby="ideas"
        onChange={(e) => { setText(e.target.value); setAt(0); }} onBlur={() => { set({ commanding: false }); }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') set({ commanding: false });
          else if (e.key === 'Tab' && ideas[at]) { e.preventDefault(); setText(ideas[at]); setAt(0); }
          else if (e.key === 'ArrowDown') { e.preventDefault(); setAt((n) => (n + 1) % Math.max(1, ideas.length)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); if (!text && said.current[0]) setText(said.current[0]); else setAt((n) => (n + ideas.length - 1) % Math.max(1, ideas.length)); }
        }} />
      {touch && <button className="primary" onMouseDown={(e) => { e.preventDefault(); }} disabled={!text.trim()}>Say it</button>}
      <ul id="ideas">{ideas.map((x, i) => <li key={x} className={i === at ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); setText(x); setAt(0); }}>{x}</li>)}</ul>
    </form>
  );
}
