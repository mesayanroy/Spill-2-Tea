import { ACCESSORIES, AVATARS, CLOTH, FACE_START, HAIR, LIDS, LIPS, PATTERNS, REGIONS, TAILOR, WEARABLE, itemById, resolveLook, type Choice, type ClothId, type Design, type Face, type Layer, type RegionId } from '@s2t/shared';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { wish } from '../net/session';
import { turntable } from '../player/dressing';
import { set, tell, useStore } from '../store';
import { Sheet } from './Sheet';

type Tab = 'clothes' | 'hair' | 'face' | 'extras' | 'you' | 'tailor';
const NEAR = new Set<Tab>(['hair', 'face']);
const lines = { background: 'repeating-linear-gradient(0deg, var(--a) 0 5px, var(--b) 5px 8px)' }, SAMPLE: Record<keyof typeof PATTERNS, React.CSSProperties> = {
  plain: { background: 'var(--a)' }, stripes: lines, checks: { background: 'repeating-linear-gradient(0deg, transparent 0 5px, var(--b) 5px 8px), repeating-linear-gradient(90deg, var(--a) 0 5px, var(--b) 5px 8px)' },
  dots: { background: 'radial-gradient(var(--b) 28%, transparent 32%) 0 0 / 9px 9px, var(--a)' }, block: { background: 'radial-gradient(circle, var(--a) 14%, var(--b) 18% 40%, transparent 44%) 0 0 / 13px 13px, var(--a)' },
  wave: { background: 'repeating-radial-gradient(circle at 50% -60%, var(--a) 0 4px, var(--b) 4px 7px)' },
};
const swatch = (l: Layer) => ({ '--a': CLOTH[l.base][1], '--b': CLOTH[l.second][1], ...SAMPLE[l.pattern] }) as React.CSSProperties;

/** One of many colours. A radio group, so arrow keys walk through it. */
function Dots<K extends string>({ name, legend, of, value, onPick }: { name: string; legend: string; of: Readonly<Record<K, readonly [string, string]>>; value: K; onPick: (k: K) => void }) {
  return (
    <fieldset><legend>{legend}: <span className="quiet">{of[value][0]}</span></legend>
      <div className="dots">{(Object.keys(of) as K[]).map((k) => (
        <label key={k} title={of[k][0]} className={k === 'none' || k === 'own' ? 'no' : ''}><input type="radio" name={name} checked={k === value} onChange={() => { onPick(k); }} aria-label={of[k][0]} /><span style={k === 'none' || k === 'own' ? undefined : { background: of[k][1] }} aria-hidden /></label>))}</div>
    </fieldset>
  );
}
const Slide = ({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) => (
  <label className="slide"><span>{label}</span><input type="range" min={0} max={1} step={0.05} value={value} onChange={(e) => { onChange(Number(e.target.value)); }} /></label>
);
const Pick = ({ name, on, onPick, children, type = 'radio' }: { name: string; on: boolean; onPick: () => void; children: ReactNode; type?: 'radio' | 'checkbox' }) => (
  <label className={on ? 'peg on' : 'peg'}><input type={type} name={name} checked={on} onChange={onPick} />{children}</label>
);

export function Closet() {
  const { life, partner, avatar } = useStore();
  const [mine, setMine] = useState<Choice | null>(() => (life ? { ...life.choice, avatar } : null)), [tab, setTab] = useState<Tab>('clothes'), [turn, setTurn] = useState(0.35);
  const [idea, setIdea] = useState<Design>({ name: '', region: 'top', base: 'teal', second: 'cream', pattern: 'block', partner: false });
  const stored = useMemo(() => life?.items.filter((i) => i.state === 'stored') ?? [], [life]);
  // What is being tried on shows at once, and only here. The other sees it after "Wear it".
  useEffect(() => {
    if (!life || !mine) return;
    const look = resolveLook(mine, life.garments, stored);
    if (tab === 'tailor') look[idea.region] = { base: idea.base, second: idea.second, pattern: idea.pattern };
    set({ draft: { avatar: mine.avatar, look, near: NEAR.has(tab) } });
  }, [mine, tab, idea, life, stored]);
  useEffect(() => () => { set({ draft: null }); }, []);
  if (!life || !mine) return null;

  const change = (c: Partial<Choice>) => { setMine({ ...mine, ...c }); }, face = (f: Partial<Face>) => { change({ face: { ...mine.face, ...f } }); };
  const woman = mine.avatar.startsWith('Female');
  const rack = (r: RegionId) => [
    { id: 'own', name: 'As they came', style: { background: '#d9ccb4' }, note: '' },
    ...life.garments.filter((g) => g.region === r).map((g) => ({ id: g.id, name: g.name, style: swatch(g), note: `Made by ${g.by}` })),
    ...stored.flatMap((i) => { const w = WEARABLE[i.item]; return w?.region === r ? [{ id: i.id, name: itemById(i.item)!.name, style: swatch(w.layer), note: '' }] : []; }),
  ];
  const makeup = (
    <>
      <Dots name="lips" legend="Lips" of={LIPS} value={mine.face.lips} onPick={(lips) => { face({ lips }); }} />
      <Dots name="lids" legend="Eyelids" of={LIDS} value={mine.face.lids} onPick={(lids) => { face({ lids }); }} />
      <Slide label="Eyeliner" value={mine.face.liner} onChange={(liner) => { face({ liner }); }} /><Slide label="Blush" value={mine.face.blush} onChange={(blush) => { face({ blush }); }} />
    </>
  ), brows = <><Slide label="Brows" value={mine.face.brows} onChange={(b) => { face({ brows: b }); }} /><Slide label="Stubble" value={mine.face.beard} onChange={(beard) => { face({ beard }); }} /></>;
  const TABS: [Tab, string][] = [['clothes', 'Clothes'], ['hair', 'Hair'], ['face', woman ? 'Make-up' : 'Beard and brows'], ['extras', 'Extras'], ['tailor', 'Design'], ['you', 'Who I am']];
  const extras = stored.filter((i) => ACCESSORIES[i.item]);

  return (
    <Sheet title="In front of the mirror" side>
      <div className="tabs" role="tablist">{TABS.map(([t, label]) => <button key={t} role="tab" aria-selected={t === tab} onClick={() => { setTab(t); }}>{label}</button>)}</div>
      <div className="wardrobe">
        {tab === 'clothes' && (Object.keys(REGIONS) as RegionId[]).map((r) => (
          <fieldset key={r}><legend>{REGIONS[r]}</legend><div className="rack">{rack(r).map((g) => <Pick key={g.id} name={r} on={(rack(r).some((x) => x.id === mine[r]) ? mine[r] : 'own') === g.id} onPick={() => { change({ [r]: g.id }); }}><i style={g.style} aria-hidden /><span>{g.name}{g.note && <small>{g.note}</small>}</span></Pick>)}</div></fieldset>
        ))}
        {tab === 'clothes' && <p className="quiet">More hangs in the shop, and under Design you can have things made in your own colours.</p>}
        {tab === 'hair' && <><Dots name="hair" legend={mine.avatar === 'Female_Adult_06' ? 'Headscarf' : 'Colour'} of={HAIR} value={mine.face.hair} onPick={(hair) => { face({ hair }); }} /><Dots name="streaks" legend="Streaks" of={HAIR} value={mine.face.streaks} onPick={(streaks) => { face({ streaks }); }} /><Slide label="Shine" value={mine.face.gloss} onChange={(gloss) => { face({ gloss }); }} /></>}
        {tab === 'face' && <>{woman ? <>{makeup}{brows}</> : <>{brows}{makeup}</>}<button onClick={() => { change({ face: { ...FACE_START, hair: mine.face.hair, streaks: mine.face.streaks, gloss: mine.face.gloss } }); }}>Wash it all off</button></>}
        {tab === 'extras' && (extras.length ? <div className="rack">{extras.map((i) => {
          const on = mine.worn.includes(i.id), place = ACCESSORIES[i.item], rest = mine.worn.filter((w) => w !== i.id && ACCESSORIES[stored.find((q) => q.id === w)?.item ?? ''] !== place);
          return <Pick key={i.id} type="checkbox" name={i.id} on={on} onPick={() => { change({ worn: on ? rest : [...rest, i.id].slice(-8) }); }}><i style={{ background: itemById(i.item)!.colour }} aria-hidden /><span>{itemById(i.item)!.name}</span></Pick>;
        })}</div> : <p>Earrings, watches, glasses, hats and a scarf wait in the shop. What you buy or are given hangs here.</p>)}
        {tab === 'you' && <><p className="quiet">Another face and body. Everything else you chose stays.</p><div className="people">{AVATARS.map((a) => <label key={a.id} className={a.id === mine.avatar ? 'person on' : 'person'}><input type="radio" name="avatar" checked={a.id === mine.avatar} onChange={() => { change({ avatar: a.id }); }} /><span className="pic"><img src={`/avatars/thumbs/${a.id}.webp`} alt="" /></span><span>{a.label}</span></label>)}</div></>}
        {tab === 'tailor' && (
          <form onSubmit={(e) => { e.preventDefault(); wish('design', idea); tell(idea.partner ? `${idea.name} is on its way to ${partner?.name}'s side of the wardrobe.` : `${idea.name} hangs under Clothes.`); setIdea({ ...idea, name: '' }); if (!idea.partner) setTab('clothes'); }}>
            <div className="chips">{(Object.keys(REGIONS) as RegionId[]).map((r) => <label key={r}><input type="radio" name="region" checked={idea.region === r} onChange={() => { setIdea({ ...idea, region: r }); }} /> {REGIONS[r]}</label>)}</div>
            <Dots name="base" legend="Cloth" of={CLOTH} value={idea.base} onPick={(base: ClothId) => { setIdea({ ...idea, base }); }} />
            <fieldset><legend>Pattern</legend><div className="rack three">{(Object.keys(PATTERNS) as (keyof typeof PATTERNS)[]).map((p) => <Pick key={p} name="pattern" on={idea.pattern === p} onPick={() => { setIdea({ ...idea, pattern: p }); }}><i style={swatch({ ...idea, pattern: p })} aria-hidden /><span>{PATTERNS[p]}</span></Pick>)}</div></fieldset>
            {idea.pattern !== 'plain' && <Dots name="second" legend="Second colour" of={CLOTH} value={idea.second} onPick={(second: ClothId) => { setIdea({ ...idea, second }); }} />}
            <label className="field">What is it called?<input value={idea.name} onChange={(e) => { setIdea({ ...idea, name: e.target.value }); }} maxLength={24} placeholder="Monsoon shirt" /></label>
            {partner && <label className="check"><input type="checkbox" checked={idea.partner} onChange={(e) => { setIdea({ ...idea, partner: e.target.checked }); }} /> Make it for {partner.name}, not for me</label>}
            <button className="primary" disabled={!idea.name.trim() || life.coins < TAILOR.price}>Have it made for {TAILOR.price} coins</button>
          </form>
        )}
      </div>
      <footer>
        <label className="slide"><span>Turn</span><input type="range" min={-3.2} max={3.2} step={0.05} value={turn} onChange={(e) => { const t = Number(e.target.value); setTurn(t); turntable.turn = t; }} /></label>
        <button className="primary" onClick={() => { wish('wear', mine); set({ panel: null }); }}>Wear it</button>
      </footer>
    </Sheet>
  );
}
