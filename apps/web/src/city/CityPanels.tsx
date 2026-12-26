import { ITEMS, ITEM_KINDS } from '@s2t/shared';
import { CITIES, FARE, FLIGHT, POSTCARD, PRESENTS, STATES, cityName, cityPlan, coachesFrom, flatById, flatsIn, flightNumber, flightPrice, flightsFrom, goodsOf, isCity, servicesAt, type CityId, type Flat, type Service, type Unit } from '@s2t/shared/city';
import { useState } from 'react';
import { leaveHouse, wish } from '../net/session';
import { set, tell, useStore } from '../store';
import { Panels } from '../ui/Panels';
import { Sheet, close } from '../ui/Sheet';
import { live } from '../world';
import { CityMap } from './CityMap';
import { Country } from './Country';
import { key } from './focus';
import { metres } from './guide';
import { Phone } from './Phone';

export function CityPanels() {
  const { panel, shop, zone } = useStore(), u = isCity(zone) && shop ? cityPlan(zone).unit(shop) : null;
  if (panel === 'map') return <CityMap />;
  if (panel === 'leave') return <GoHome />;
  if (panel === 'phone') return <Phone />;
  if (panel === 'order' && u) return <Menu unit={u} />;
  if (panel === 'goods' && u) return <Goods unit={u} />;
  if (panel === 'flats') return <Flats />;
  if (panel === 'tickets') return <Sheet title="Tickets" wide><Tickets /></Sheet>;
  if (panel === 'bank') return <Bank />;
  if (panel === 'postcard') return <Postcard />;
  return <Panels />;
}
const Coins = () => { const coins = useStore((s) => s.life?.coins ?? 0); return <span className="purse"><b>{coins}</b> coins</span>; };
const GOOD: Record<string, string> = { food: 'food', energy: 'energy', hygiene: 'freshness', fitness: 'fitness', mood: 'mood' };
const good = (s: Service): string => Object.entries(s.gives).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => GOOD[k]).join(' and ');

function Menu({ unit }: { unit: Unit }) {
  const { life, partner, partnerZone, zone } = useStore(), list = servicesAt(unit.kind), coins = life?.coins ?? 0, here = !!partner?.online && partnerZone === zone && !!live.partner && Math.hypot(live.partner.x - live.me.x, live.partner.z - live.me.z) < 15;
  const order = (s: Service, treat: boolean) => { wish('order', { shop: unit.id, service: s.id, key: key(), treat }); close(); };
  return (
    <Sheet title={unit.name} bar={<Coins />} wide>
      <p className="quiet">{here ? `Order for yourself, or treat ${partner.name}. Having it together counts as time together.` : 'You pay with your own coins, and a free seat is found for you.'}</p>
      <ul className="menu">{list.map((s) => <li key={s.id}><span><b>{s.name}</b><small>{s.line}. Good for {good(s)}.</small></span><span className="price">{s.price ? s.price : 'Free'}</span>
        <span className="choices">{here && <button className="primary" disabled={coins < s.price * 2} aria-label={`${s.name} for two`} onClick={() => { order(s, true); }}>For two{s.price > 0 && `, ${s.price * 2}`}</button>}<button disabled={coins < s.price} aria-label={`${s.name} for me`} onClick={() => { order(s, false); }}>For me</button></span></li>)}</ul>
    </Sheet>
  );
}
/** Says it only when the house has booked it. */
function paid(text: string) { const before = useStore.getState().life?.coins ?? 0, off = useStore.subscribe((s) => { if (s.life && s.life.coins < before) { off(); clearTimeout(t); tell(text); } }), t = setTimeout(off, 5000); }
function Goods({ unit }: { unit: Unit }) {
  const kinds = goodsOf(unit.kind), life = useStore((s) => s.life), [kind, setKind] = useState(kinds[0]!); if (!life) return null;
  return (
    <Sheet title={unit.name} bar={<Coins />} wide>
      <p className="quiet">What you buy is brought to your shelves at home. From there you can wrap it as a gift or put it up.</p>
      {kinds.length > 1 && <div className="tabs" role="tablist">{kinds.map((k) => <button key={k} role="tab" aria-selected={k === kind} onClick={() => { setKind(k); }}>{ITEM_KINDS[k]}</button>)}</div>}
      <ul className="goods">{ITEMS.filter((i) => i.kind === kind).map((i) => <li key={i.id}><span className="swatch" style={{ background: i.colour }} aria-hidden /><span><b>{i.name}</b><small>{i.line}</small></span><button disabled={life.coins < i.price} aria-label={`Buy ${i.name} for ${i.price} coins`} onClick={() => { wish('buy', { item: i.id, key: key(), shop: unit.id }); paid(i.stands === 'drive' ? 'It will wait in the drive at home.' : `Bought: ${i.name.toLowerCase()}. It is on your shelf at home.`); }}>{i.price}</button></li>)}</ul>
    </Sheet>
  );
}
const LINE: Record<Flat['kind'], string> = { Studio: 'One room, all sky', 'Two rooms': 'Room for two and a terrace', 'Three rooms': 'Space to grow old in', Penthouse: 'The whole roof is yours' };
/** The property office, or the sign beside one door. */
function Flats() {
  const { life, zone, flat, shop } = useStore(), id = isCity(zone) ? zone : 'kolkata', all = flatsIn(id), one = flat && !shop ? flatById(flat) : null, [sure, setSure] = useState<Flat | null>(one ?? null), mine = life?.flats ?? [];
  if (sure) return (
    <Sheet title={sure.name} bar={<Coins />} onClose={() => { set({ panel: null, flat: '', shop: '' }); }}>
      <p>{sure.kind}. {LINE[sure.kind]}. Above the {sure.floor === 1 ? 'first' : `${sure.floor}${sure.floor === 2 ? 'nd' : sure.floor === 3 ? 'rd' : 'th'}`} floor, in {CITIES[sure.city].name}.</p>
      <p>It costs <b>{sure.price} coins</b>. It is paid from your own coins and belongs to both of you, for good. There is no rent.</p>
      <div className="choices"><button className="primary" disabled={(life?.coins ?? 0) < sure.price || mine.some((m) => m.flat === sure.id)} onClick={() => { wish('buy_flat', { flat: sure.id, key: key() }); set({ panel: null, flat: '', shop: '' }); }}>{(life?.coins ?? 0) < sure.price ? `You need ${sure.price - (life?.coins ?? 0)} more` : 'Buy it'}</button><button onClick={() => { if (one) set({ panel: null, flat: '' }); else setSure(null); }}>Not yet</button></div>
    </Sheet>
  );
  return (
    <Sheet title={`Homes in ${CITIES[id].name}`} bar={<Coins />} wide onClose={() => { set({ panel: null, flat: '', shop: '' }); }}>
      <p className="quiet">Each is a roof with a view. You can go up and look before you buy. Work at the desk at home to save up.</p>
      <HomesList all={all} onBuy={setSure} />
    </Sheet>
  );
}
export function HomesList({ all, onBuy }: { all: readonly Flat[]; onBuy?: (f: Flat) => void }) {
  const { life } = useStore();
  return <ul className="menu homes">{[...all].sort((a, b) => a.price - b.price).map((f) => { const own = life?.flats?.some((m) => m.flat === f.id); return <li key={f.id}><span><b>{f.name}</b><small>{f.kind}, {metres(Math.hypot(f.door.x - live.me.x, f.door.z - live.me.z))} from here</small></span><span className="price">{own ? 'Yours' : f.price}</span><span className="choices"><button onClick={() => { set({ goal: { x: f.door.x + Math.sin(f.door.yaw) * 2, z: f.door.z + Math.cos(f.door.yaw) * 2, name: f.name }, panel: null }); }}>Show the way</button>{!own && onBuy && <button className="primary" aria-label={`Buy ${f.name}`} onClick={() => { onBuy(f); }}>Buy</button>}</span></li>; })}</ul>;
}
/** Planes and coaches, for one or for two. */
export function Tickets() {
  const { zone, life, partner } = useStore(), from = (isCity(zone) ? zone : 'kolkata') as CityId, coins = life?.coins ?? 0, held = life?.tickets ?? [], air = flightsFrom(from), road = coachesFrom(from);
  const row = (to: CityId, by: 'flight' | 'coach') => { const price = by === 'flight' ? flightPrice(from, to) ?? 0 : FARE.coach, buy = (two: boolean) => { wish('ticket', { to, by, two, key: key() }); paid(two ? `Two tickets to ${CITIES[to].name}. One is for ${partner?.name}.` : `A ticket to ${CITIES[to].name}.`); };
    return <li key={to + by}><span><b>{CITIES[to].name}</b><small>{by === 'flight' ? `${flightNumber(from, to)}, ${STATES[CITIES[to].state]}, about ${Math.round(FLIGHT.end / 30) / 2} minutes` : 'By coach through the hills'}. {CITIES[to].line}.</small></span><span className="price">{price}</span><span className="choices">{partner && <button className="primary" disabled={coins < price * 2} onClick={() => { buy(true); }}>For two, {price * 2}</button>}<button disabled={coins < price} onClick={() => { buy(false); }}>For me</button></span></li>; };
  return (
    <div className="tickets">
      <Country here={from} />
      <div>
        {held.length > 0 && <><h3>Your tickets</h3><ul className="passes">{held.map((t) => <li key={t.id}><b>{isCity(t.from) ? cityName(t.from) : t.from} to {isCity(t.to) ? cityName(t.to) : t.to}</b><small>{t.by === 'flight' ? (t.from === from ? 'Security, then the gate, at the airport' : 'From the airport there') : 'At the coach station'}</small></li>)}</ul></>}
        {air.length > 0 && <><h3>Cha Air</h3><ul className="menu">{air.map((to) => row(to, 'flight'))}</ul></>}
        {road.length > 0 && <><h3>Coaches</h3><ul className="menu">{road.map((to) => row(to, 'coach'))}</ul></>}
        {!air.length && <p className="quiet">There is no airport in {CITIES[from].name}. The nearest is in Dehradun, a coach ride away.</p>}
      </div>
    </div>
  );
}
function Bank() {
  const { life, partner } = useStore();
  return <Sheet title="The bank" bar={<Coins />}><p>{partner ? `Give some of your coins to ${partner.name}. They arrive at once.` : 'When your partner has moved in, you can give them coins here.'}</p><div className="choices">{(Object.keys(PRESENTS) as (keyof typeof PRESENTS)[]).map((k) => <button key={k} className={k === 'medium' ? 'primary' : ''} disabled={!partner || (life?.coins ?? 0) < PRESENTS[k]} onClick={() => { wish('coins_for', { size: k, key: key() }); close(); paid(`${PRESENTS[k]} coins for ${partner!.name}.`); }}>{PRESENTS[k]} coins</button>)}</div></Sheet>;
}
function Postcard() {
  const { partner, zone, life } = useStore(), [text, setText] = useState(''), city = isCity(zone) ? cityName(zone) : 'the city';
  return <Sheet title={`A postcard from ${city}`} bar={<Coins />}><form onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; wish('postcard', { text, key: key() }); close(); paid('It will hang on the fridge at home.'); }}><label className="field">To {partner?.name ?? 'your partner'}<textarea className="paper" value={text} onChange={(e) => { setText(e.target.value); }} maxLength={300} rows={5} autoFocus placeholder={`Greetings from ${city}`} /></label><button className="primary" disabled={!text.trim() || (life?.coins ?? 0) < POSTCARD}>Send it, {POSTCARD} coins</button></form></Sheet>;
}
function GoHome() {
  const { partner, zone, ride } = useStore();
  return (
    <Sheet title="Home?">
      <p>{zone === 'kolkata' ? 'Our house is the one with the terrace on its roof. You can walk there, take a cab, or be there at once.' : `It is a long way from ${isCity(zone) ? cityName(zone) : 'here'}. Take the plane or the coach back, or be home at once.`}</p>
      <div className="choices"><button className="primary" disabled={!!ride} onClick={() => { wish('go_in', { far: true }); close(); }}>Be home at once</button>{zone === 'kolkata' && <button onClick={() => { set({ goal: { x: 41, z: 23.5, name: 'Home' }, panel: null }); }}>Show me the way</button>}<button onClick={close}>Stay out</button></div>
      <h3>Stop playing</h3><p className="quiet">You will be found here again when you come back within half a day. {partner ? `${partner.name} can go on without you.` : ''}</p><div className="choices"><button onClick={() => void leaveHouse()}>Leave the game</button></div>
    </Sheet>
  );
}
