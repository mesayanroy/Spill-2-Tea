import { CARD_MAX, COATS, ITEMS, ITEM_KINDS, PANTRY, STOVE, LEVELS_OF_TRUST, MAX_RULES, JOBS, LEVELS, itemById, type ItemKind, type PetKind, type Reaction, type TaskView } from '@s2t/shared';
import { Suspense, lazy, useState } from 'react';
import { isGuest } from '../net/account';
import { leaveAndSignOut, leaveHouse, moveOut, wish } from '../net/session';
import { set, tell, useStore } from '../store';
import { live } from '../world';
import { tap } from '../player/touch';
import { Plan } from './Plan';
import { Remote, Volume } from './Remote';
import { Closet } from './Closet';
import { Sheet, close } from './Sheet';

const Phone = lazy(() => import('../city/Phone').then((m) => ({ default: m.Phone }))), Cities = lazy(() => import('../city/Means').then((m) => ({ default: m.Cities }))), PilotExam = lazy(() => import('../city/Means').then((m) => ({ default: m.PilotExam })));
export function Panels() {
  const { panel } = useStore();
  if (panel === 'shop') return <Shop />;
  if (panel === 'wrap') return <Wrap />;
  if (panel === 'bag') return <Bag />;
  if (panel === 'work') return <Work />;
  if (panel === 'result') return <Result />;
  if (panel === 'unwrapped') return <Opened />;
  if (panel === 'rate') return <Rate />;
  if (panel === 'adopt') return <Adopt />;
  if (panel === 'pet') return <TrickBook />;
  if (panel === 'note') return <WriteNote />;
  if (panel === 'note_read') return <ReadNote />;
  if (panel === 'fetch') return <Fetch />;
  if (panel === 'recipes') return <Recipes />;
  if (panel === 'closet') return <Closet />;
  if (panel === 'map') return <Plan />;
  if (panel === 'leave') return <Leave />;
  if (panel === 'remote') return <Remote />;
  if (panel === 'phone') return <Suspense fallback={null}><Phone /></Suspense>;
  if (panel === 'cities') return <Suspense fallback={null}><Cities /></Suspense>;
  if (panel === 'exam') return <Suspense fallback={null}><PilotExam /></Suspense>;
  return null;
}

function WriteNote() {
  const { writing, partner } = useStore(), [text, setText] = useState('');
  return (
    <Sheet title={`A note for ${partner?.name ?? 'your partner'}`}>
      <form onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; wish('note', { object: writing, text }); close(); tell('Left where they will find it.'); }}>
        <label className="field">A few words<textarea className="paper" value={text} onChange={(e) => { setText(e.target.value); }} maxLength={500} rows={5} autoFocus /></label>
        <button className="primary" disabled={!text.trim()}>Leave it here</button>
      </form>
    </Sheet>
  );
}
function ReadNote() {
  const n = useStore((s) => s.reading);
  if (!n) return null;
  return (
    <Sheet title={n.mine ? 'Your own note' : `From ${n.from}`}>
      <blockquote className="paper">{n.text}</blockquote>
      <p className="quiet">{new Date(n.at).toLocaleString([], { weekday: 'long', hour: '2-digit', minute: '2-digit' })}{n.mine && '. You took it back.'}</p>
      <button className="primary" onClick={close}>{n.mine ? 'All right' : 'Keep it'}</button>
    </Sheet>
  );
}
function Fetch() {
  const mine = useStore((s) => s.life)?.items.filter((i) => i.state === 'stored') ?? [];
  return (
    <Sheet title="On your shelves" wide>
      <p className="quiet">Take something out and carry it to where it belongs. Small things go on tables. The rest stands on the floor or hangs on a wall.</p>
      <ul className="goods">{mine.map((i) => {
        const it = itemById(i.item)!;
        return <li key={i.id}><span className="swatch" style={{ background: it.colour }} aria-hidden /><span><b>{it.name}</b><small>{{ top: 'For a table', floor: 'For the floor', wall: 'For a wall', drive: 'Outside' }[it.stands]}</small></span><button aria-label={`Take out ${it.name}`} onClick={() => { wish('fetch', { owned: i.id }); close(); }}>Take out</button></li>;
      })}</ul>
    </Sheet>
  );
}
function Recipes() {
  const { life, partner } = useStore();
  return (
    <Sheet title="What shall we cook?">
      <p className="quiet">{life?.pantry ? `There is enough on the shelves for ${life.pantry} ${life.pantry === 1 ? 'meal' : 'meals'}.` : 'The shelves are empty, so ingredients are bought for each meal. A refill in the inventory room is cheaper.'}</p>
      <ul className="goods one">{STOVE.map((r) => (
        <li key={r.id}><span className="swatch" style={{ background: r.colours.done }} aria-hidden /><span><b>{r.name}</b><small>{life?.pantry ? 'From the shelves' : `${r.ration} coins`}, {r.steps.length} steps</small></span>
          {partner?.online && <button className="primary" aria-label={`Cook ${r.name} together`} onClick={() => { wish('cook', { recipe: r.id, together: true }); close(); }}>Together</button>}
          <button aria-label={`Cook ${r.name} alone`} onClick={() => { wish('cook', { recipe: r.id, together: false }); close(); }}>Alone</button></li>
      ))}</ul>
    </Sheet>
  );
}

function Adopt() {
  const partner = useStore((s) => s.partner), [kind, setKind] = useState<PetKind>('dog'), [coat, setCoat] = useState('honey'), [name, setName] = useState('');
  return (
    <Sheet title="Bring a pet home">
      <form onSubmit={(e) => { e.preventDefault(); wish('adopt', { kind, coat, name }); close(); }}>
        <p className="quiet">One pet, and it belongs to both of you. {partner?.name} will be asked too.</p>
        <fieldset><legend>Who moves in?</legend><div className="chips">{(['dog', 'cat'] as const).map((k) => <label key={k}><input type="radio" name="kind" checked={kind === k} onChange={() => { setKind(k); setCoat(Object.keys(COATS[k])[0]!); }} /> {k === 'dog' ? 'A dog' : 'A cat'}</label>)}</div></fieldset>
        <fieldset><legend>Coat</legend><div className="chips">{Object.entries(COATS[kind]).map(([c, [back, belly]]) => <label key={c}><input type="radio" name="coat" checked={coat === c} onChange={() => { setCoat(c); }} /><span className="swatch" style={{ background: `linear-gradient(135deg, ${back} 55%, ${belly} 55%)` }} aria-hidden /> {c}</label>)}</div></fieldset>
        <label className="field">Name<input value={name} onChange={(e) => { setName(e.target.value); }} maxLength={16} /></label>
        <button className="primary" disabled={!name.trim()}>Ask {partner?.name}</button>
      </form>
    </Sheet>
  );
}

function TrickBook() {
  const { pet, touch } = useStore();
  if (!pet) return null;
  const bars = [['Food', pet.needs.food], ['Play', pet.needs.play], ['Coat', pet.needs.clean], ['Trust', pet.needs.trust]] as const;
  return (
    <Sheet title={`${pet.name}'s trick book`}>
      <dl className="bars">{bars.map(([n, v]) => <div key={n}><dt>{n}</dt><dd><i style={{ width: `${v}%` }} /></dd></div>)}</dl>
      <p className="quiet">{touch ? `Press ${pet.name} and type.` : 'Press C and type.'} Every new trick you teach adds to trust.</p>
      <ul className="levels">{LEVELS_OF_TRUST.map((l) => <li key={l.name} className={pet.needs.trust >= l.trust ? '' : 'later'}><b>{l.trust ? `From trust ${l.trust}` : 'From the start'}</b> {l.examples.map((e) => <code key={e}>{e}</code>)}</li>)}</ul>
      {pet.tricks.length > 0 && <><h3>Learned together: {pet.tricks.length}</h3><p>{pet.tricks.map((x) => <code key={x}>{x}</code>)}</p></>}
      {pet.rules.length > 0 && <><h3>Standing rules, {pet.rules.length} of {MAX_RULES}</h3><ul className="rules">{pet.rules.map((r) => <li key={r.id}><code>{r.text}</code> <button onClick={() => { wish('pet_forget', { rule: r.id }); }} aria-label={`Forget ${r.text}`}>Forget</button></li>)}</ul></>}
    </Sheet>
  );
}

function Shop() {
  const life = useStore((s) => s.life), [kind, setKind] = useState<ItemKind>('flowers');
  if (!life) return null;
  return (
    <Sheet title="Shop" wide>
      <p className="quiet">You have {life.coins} coins. Things you buy go to your shelves, and can be wrapped as a gift.</p>
      <div className="tabs" role="tablist">{(Object.keys(ITEM_KINDS) as ItemKind[]).map((k) => <button key={k} role="tab" aria-selected={k === kind} onClick={() => { setKind(k); }}>{ITEM_KINDS[k]}</button>)}</div>
      <ul className="goods">
        {ITEMS.filter((i) => i.kind === kind).map((i) => (
          <li key={i.id}>
            <span className="swatch" style={{ background: i.colour }} aria-hidden />
            <span><b>{i.name}</b><small>{i.line}</small></span>
            <button disabled={life.coins < i.price} onClick={() => { wish('buy', { item: i.id, key: crypto.randomUUID() }); tell(i.stands === 'drive' ? 'It is waiting outside, in the drive.' : `On your shelf: ${i.name.toLowerCase()}.`); }} aria-label={`Buy ${i.name} for ${i.price} coins`}>{i.price}</button>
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

/** L: out of the front door. */
function Leave() { return <Sheet title="Leave the house?"><Leaving onStay={close} /></Sheet>; }
/** A break keeps everything. Leaving the room is for good once both have done it. */
export function Leaving({ onStay }: { onStay?: () => void }) {
  const { partner, life } = useStore(), [sure, setSure] = useState(false), last = !!life?.alone, name = partner?.name ?? 'your partner';
  if (sure) return (
    <div className="leaving">
      {last ? <p><b>This ends the home.</b> {partner ? `${name} has left the room already, so` : 'Nobody else lives here yet, so'} once you go, everything in it is gone for good: coins, savings, vehicles, homes, notes and hearts. You would have to create a new room.</p> : <p>You leave the room, and {name} stays. You can come back as long as {name} is still in it. If {name} leaves too, the home ends and everything in it is lost.</p>}
      <div className="choices"><button className={last ? 'danger' : 'primary'} onClick={() => void moveOut()}>{last ? 'End our home' : 'Leave the room'}</button><button onClick={() => { setSure(false); }}>Not now</button></div>
    </div>
  );
  return (
    <div className="leaving">
      <p>Take a break and everything stays as it is. {partner ? `${name} will see you asleep` : 'You will be asleep'} until you come back. Closing this page does the same.</p>
      <div className="choices"><button className="primary" onClick={() => void leaveHouse()}>Take a break</button><button onClick={() => { setSure(true); }}>{last ? 'End our home' : 'Leave the room'}</button>{onStay && <button onClick={onStay}>Stay</button>}</div>
    </div>
  );
}

const NEEDS = [['food', 'Food'], ['energy', 'Energy'], ['hygiene', 'Freshness'], ['fitness', 'Fitness']] as const;
const WHY: Record<string, string> = { start: 'To begin with', work: 'Work', together: 'Time together', home: 'Rent and power', neglect: 'Time apart', tailor: 'The tailor', ration: 'Ingredients' };
function Bag() {
  const { life, partner, rainy } = useStore();
  if (!life) return null;
  const next = LEVELS[life.level + 1];
  return (
    <Sheet title="Yours" wide>
      <p>{LEVELS[life.level]!.name}. {next ? `${next.hearts - life.combined} hearts between you to reach ${next.name}.` : 'There is nothing beyond this. You are home.'}</p>
      <div className="columns">
        <div><h3>Your things</h3>{life.items.length ? <ul className="plain">{life.items.map((i) => <li key={i.id}>{itemById(i.item)?.name}{i.state === 'wrapped' && ' (wrapped)'}{i.state === 'placed' && ' (in the house)'}</li>)}</ul> : <p className="quiet">Nothing yet. The shop is in the inventory room.</p>}<h3>Pantry</h3><p>{life.pantry ? `${life.pantry} ${life.pantry === 1 ? 'meal' : 'meals'} on the shelves.` : 'Empty.'} <span className="quiet">A refill in the inventory room is {PANTRY.price} coins for {PANTRY.meals} meals.</span></p></div>
        <div><h3>Your coins</h3><ul className="plain money">{life.ledger.map((l, i) => <li key={i}><span>{WHY[l.why] ?? l.why[0]!.toUpperCase() + l.why.slice(1)}</span><b>{l.amount > 0 ? `+${l.amount}` : l.amount}</b></li>)}</ul></div>
        <div>
          <h3>Your health, {Math.round(life.health)} of 100</h3>
          <ul className="plain needs">{NEEDS.map(([k, label]) => <li key={k}><span>{label}</span><i role="meter" aria-label={label} aria-valuenow={Math.round(life.needs[k])} aria-valuemin={0} aria-valuemax={100}><u style={{ width: `${life.needs[k]}%` }} /></i></li>)}</ul>
          <p className="quiet">A good meal and every kind of training help. They bring love and trust too, and the most of it when you cook, eat and train together.</p>
          <h3>How are you, really?</h3>
          <p className="quiet">{partner?.name ?? 'Your partner'} can see this, and comfort you when it is a rough day.</p>
          <div className="choices">{([['rough', 'A rough day'], ['fine', 'Fine'], ['good', 'Good']] as const).map(([mood, label]) => <button key={mood} onClick={() => { wish('mood', { mood }); close(); }}>{label}</button>)}</div>
          <h3>The weather</h3>
          <label className="check"><input type="checkbox" checked={rainy} onChange={(e) => { wish('weather', { rain: e.target.checked }); }} /> It may rain here now and then</label>
          <h3>Sound</h3>
          <Volume />
          <h3>Leaving</h3>
          <div className="choices"><button onClick={() => { set({ panel: 'leave' }); }}>Leave the house</button>{!isGuest && <button onClick={() => void leaveAndSignOut()}>Sign out</button>}</div>
        </div>
      </div>
    </Sheet>
  );
}

function Work() {
  const { work, touch } = useStore(), [at, setAt] = useState(0), [answers, setAnswers] = useState<string[][]>([]);
  if (!work) return null;
  const task = work.tasks[at];
  const done = (a: string[]) => {
    const all = [...answers, a];
    if (all.length === work.tasks.length) { wish('work_done', { session: work.session, answers: all }); set({ panel: null }); } else { setAnswers(all); setAt(at + 1); }
  };
  return (
    <Sheet title={JOBS[work.job].name} onClose={touch ? () => { tap('KeyX'); } : null} wide>
      <p className="quiet">Task {at + 1} of {work.tasks.length}. {touch ? 'Close' : 'X'} leaves the desk without pay.</p>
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
