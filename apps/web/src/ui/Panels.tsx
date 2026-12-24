import { CARD_MAX, ITEMS, JOBS, LEVELS, itemById, type Reaction, type TaskView } from '@s2t/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { leaveAndSignOut, wish } from '../net/session';
import { set, tell, useStore } from '../store';
import { live } from '../world';

const close = () => { set({ panel: null, result: null, unwrapped: null, rate: null }); };

function Sheet({ title, children, onClose = close, wide }: { title: string; children: ReactNode; onClose?: (() => void) | null; wide?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <section ref={ref} className={wide ? 'sheet wide' : 'sheet'} role="dialog" aria-label={title} tabIndex={-1}>
      <header><h2>{title}</h2>{onClose && <button onClick={onClose}>Close</button>}</header>
      {children}
    </section>
  );
}

export function Panels() {
  const { panel } = useStore();
  if (panel === 'shop') return <Shop />;
  if (panel === 'wrap') return <Wrap />;
  if (panel === 'bag') return <Bag />;
  if (panel === 'work') return <Work />;
  if (panel === 'result') return <Result />;
  if (panel === 'unwrapped') return <Opened />;
  if (panel === 'rate') return <Rate />;
  return null;
}

function Shop() {
  const life = useStore((s) => s.life);
  if (!life) return null;
  return (
    <Sheet title="Shop" wide>
      <p className="quiet">You have {life.coins} coins. Things you buy go to your shelves, and can be wrapped as a gift.</p>
      <ul className="goods">
        {ITEMS.map((i) => (
          <li key={i.id}>
            <span className="swatch" style={{ background: i.colour }} aria-hidden />
            <span><b>{i.name}</b><small>{i.line}</small></span>
            <button disabled={life.coins < i.price} onClick={() => { wish('buy', { item: i.id, key: crypto.randomUUID() }); tell(`On your shelf: ${i.name.toLowerCase()}.`); }} aria-label={`Buy ${i.name} for ${i.price} coins`}>{i.price}</button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function Wrap() {
  const { life, partner } = useStore(), [owned, choose] = useState(''), [card, setCard] = useState('');
  const mine = life?.items.filter((i) => i.state === 'stored') ?? [];
  return (
    <Sheet title={`A gift for ${partner?.name ?? 'your partner'}`}>
      <form onSubmit={(e) => { e.preventDefault(); if (!owned) return; wish('wrap', { owned, card }); close(); tell('Wrapped. Hand it over with Q, or leave it somewhere for them to find.'); }}>
        <ul className="goods">
          {mine.map((i) => {
            const it = itemById(i.item)!;
            return <li key={i.id}><label><input type="radio" name="gift" checked={owned === i.id} onChange={() => { choose(i.id); }} /><span className="swatch" style={{ background: it.colour }} aria-hidden /> <b>{it.name}</b></label></li>;
          })}
        </ul>
        <label className="field">Write a card<textarea value={card} onChange={(e) => { setCard(e.target.value); }} maxLength={CARD_MAX} rows={3} /></label>
        <button className="primary" disabled={!owned}>Wrap it</button>
      </form>
    </Sheet>
  );
}

const WHY: Record<string, string> = { start: 'To begin with', work: 'Work', together: 'Time together', home: 'Rent and power', neglect: 'Time apart', ration: 'Ingredients' };
function Bag() {
  const { life, partner } = useStore();
  if (!life) return null;
  const next = LEVELS[life.level + 1];
  return (
    <Sheet title="Yours" wide>
      <p>{LEVELS[life.level]!.name}. {next ? `${next.hearts - life.combined} hearts between you to reach ${next.name}.` : 'There is nothing beyond this. You are home.'}</p>
      <div className="columns">
        <div><h3>Your things</h3>{life.items.length ? <ul className="plain">{life.items.map((i) => <li key={i.id}>{itemById(i.item)?.name}{i.state === 'wrapped' && ' (wrapped)'}</li>)}</ul> : <p className="quiet">Nothing yet. The shop is in the inventory room.</p>}</div>
        <div><h3>Your coins</h3><ul className="plain money">{life.ledger.map((l, i) => <li key={i}><span>{WHY[l.why] ?? l.why[0]!.toUpperCase() + l.why.slice(1)}</span><b>{l.amount > 0 ? `+${l.amount}` : l.amount}</b></li>)}</ul></div>
        <div>
          <h3>How are you, really?</h3>
          <p className="quiet">{partner?.name ?? 'Your partner'} can see this, and comfort you when it is a rough day.</p>
          <div className="choices">{([['rough', 'A rough day'], ['fine', 'Fine'], ['good', 'Good']] as const).map(([mood, label]) => <button key={mood} onClick={() => { wish('mood', { mood }); close(); }}>{label}</button>)}</div>
          <h3>Leaving</h3>
          <button onClick={() => void leaveAndSignOut()}>Sign out</button>
        </div>
      </div>
    </Sheet>
  );
}

function Work() {
  const work = useStore((s) => s.work), [at, setAt] = useState(0), [answers, setAnswers] = useState<string[][]>([]);
  if (!work) return null;
  const task = work.tasks[at];
  const done = (a: string[]) => {
    const all = [...answers, a];
    if (all.length === work.tasks.length) { wish('work_done', { session: work.session, answers: all }); set({ panel: null }); } else { setAnswers(all); setAt(at + 1); }
  };
  return (
    <Sheet title={JOBS[work.job].name} onClose={null} wide>
      <p className="quiet">Task {at + 1} of {work.tasks.length}. X leaves the desk without pay.</p>
      {task && <Task key={task.id} task={task} last={at + 1 === work.tasks.length} onDone={done} />}
    </Sheet>
  );
}
function Task({ task, last, onDone }: { task: TaskView; last: boolean; onDone: (a: string[]) => void }) {
  const [items, setItems] = useState(task.items), [picked, pick] = useState('');
  const move = (i: number, by: number) => { const next = [...items], [x] = next.splice(i, 1); next.splice(i + by, 0, x!); setItems(next); };
  return (
    <form data-task={task.id} onSubmit={(e) => { e.preventDefault(); onDone(task.kind === 'pick' ? [picked] : items); }}>
      <h3>{task.title}</h3>
      <p>{task.prompt}</p>
      {task.kind === 'order' ? (
        <ol className="order">{items.map((x, i) => (
          <li key={x} draggable onDragStart={(e) => { e.dataTransfer.setData('text', String(i)); }} onDragOver={(e) => { e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); const from = Number(e.dataTransfer.getData('text')); move(from, i - from); }}>
            <span>{x}</span><button type="button" disabled={!i} onClick={() => { move(i, -1); }} aria-label={`Move up: ${x}`}>Up</button><button type="button" disabled={i === items.length - 1} onClick={() => { move(i, 1); }} aria-label={`Move down: ${x}`}>Down</button>
          </li>))}</ol>
      ) : <div className={task.code ? 'pick code' : 'pick'}>{items.map((x) => <label key={x} className={x === picked ? 'on' : ''}><input type="radio" name="pick" checked={x === picked} onChange={() => { pick(x); }} /><span>{x}</span></label>)}</div>}
      <button className="primary" disabled={task.kind === 'pick' && !picked}>{last ? 'Finish the session' : 'Next task'}</button>
    </form>
  );
}
function Result() {
  const r = useStore((s) => s.result);
  if (!r) return null;
  return (
    <Sheet title={`You earned ${r.pay} coins`}>
      <ul className="plain notes">{r.notes.map((n) => <li key={n.title + n.why}><b>{n.score === 1 ? 'Right' : n.score > 0 ? 'Partly right' : 'Not this time'}: {n.title.toLowerCase()}</b><span>{n.why}</span></li>)}</ul>
      <button className="primary" onClick={() => { close(); wish('stand', { x: live.me.x, z: live.me.z }); }}>Get up</button>
    </Sheet>
  );
}

const ANSWERS: [Reaction, string][] = [['loved', 'I love it'], ['nice', 'It is nice'], ['not_for_me', 'Not for me']];
function Opened() {
  const u = useStore((s) => s.unwrapped), item = u && itemById(u.item);
  if (!u || !item) return null;
  return (
    <Sheet title={item.name} onClose={close}>
      <div className="gift"><span className="swatch big" style={{ background: item.colour }} aria-hidden /><div><p>{item.line}.</p>{u.card && <blockquote>{u.card}</blockquote>}<p className="quiet">From {u.from}</p></div></div>
      <div className="choices">{ANSWERS.map(([r, label]) => <button key={r} className={r === 'loved' ? 'primary' : ''} onClick={() => { wish('react', { kind: 'gift', id: u.gift, reaction: r }); close(); }}>{label}</button>)}</div>
    </Sheet>
  );
}
function Rate() {
  const m = useStore((s) => s.rate);
  if (!m) return null;
  return (
    <Sheet title={`How was ${m.cook}'s cooking?`}>
      <div className="choices">{ANSWERS.map(([r, label]) => <button key={r} className={r === 'loved' ? 'primary' : ''} onClick={() => { wish('react', { kind: 'meal', id: m.meal, reaction: r }); close(); }}>{label}</button>)}</div>
    </Sheet>
  );
}
