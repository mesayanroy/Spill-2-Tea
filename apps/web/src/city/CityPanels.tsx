import { ITEMS, ITEM_KINDS } from '@s2t/shared';
import { CITIES, FARE, FIRST_CITY, FLIGHT, POSTCARD, STATES, cityName, cityPlan, coachesFrom, flatById, flatsIn, flightNumber, flightPrice, flightsFrom, goodsOf, isCity, servicesAt, type CityId, type Flat, type Service, type Unit } from '@s2t/shared/city';
import { useState } from 'react';
import { wish } from '../net/session';
import { set, useStore } from '../store';
import { Leaving, Panels } from '../ui/Panels';
import { Sheet, close } from '../ui/Sheet';
import { live } from '../world';
import { CityMap } from './CityMap';
import { Country } from './Country';
import { key } from './focus';
import { metres } from './guide';
import { Bank, Showroom, Telling, paid } from './Means';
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
  if (panel === 'bank') return <Sheet title={u?.name ?? 'The bank'} bar={<Coins />} wide><Bank counter={!!u} /></Sheet>;
  if (panel === 'showroom' && u) return <Sheet title={u.name} bar={<Coins />} wide><Showroom shop={u.id} kind={u.kind === 'bikes' ? 'bikes' : 'cars'} /></Sheet>;
  if (panel === 'telling') return <Telling />;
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
  const { life, zone, flat, shop } = useStore(), id = isCity(zone) ? zone : FIRST_CITY, all = flatsIn(id), one = flat && !shop ? flatById(flat) : null, [sure, setSure] = useState<Flat | null>(one ?? null), held = life?.flats.find((m) => m.flat === sure?.id), mail = life?.asked.find((a) => a.flat === sure?.id), asked = !!mail, asks = !!sure?.beside && !mail?.yes && !held;
  if (sure) return (
    <Sheet title={sure.name} bar={<Coins />} onClose={() => { set({ panel: null, flat: '', shop: '' }); }}>
      <p>{sure.kind}. {LINE[sure.kind]}. Above the {sure.floor === 1 ? 'first' : `${sure.floor}${sure.floor === 2 ? 'nd' : sure.floor === 3 ? 'rd' : 'th'}`} floor, in {CITIES[sure.city].name}.</p>
      {held?.until ? <p>Rented until {new Date(held.until).toLocaleString([], { weekday: 'long', hour: '2-digit', minute: '2-digit' })}.</p> : null}
      {asks ? <><p>This one is right beside our house, so the owner wants to know who asks. Write to them, and the answer comes to your phone in a minute or two.</p><div className="choices">{asked ? <button disabled>Your letter is with the owner</button> : <button className="primary" onClick={() => { wish('ask_owner', { flat: sure.id }); }}>Apply to the owner</button>}<button onClick={() => { if (one) set({ panel: null, flat: '' }); else setSure(null); }}>Not yet</button></div><p className="quiet">{sure.rent ? `Rent is ${sure.rent} coins a day. ` : ''}The price to buy it is {sure.price} coins.</p></> : <>
      {sure.rent ? <><h3>Rent it</h3><p>{sure.rent} coins a day, paid at once. You both get the key.</p><div className="choices">{([1, 3, 7] as const).map((d) => <button key={d} disabled={(life?.coins ?? 0) < sure.rent! * d} onClick={() => { wish('rent_flat', { flat: sure.id, days: d, key: key() }); set({ panel: null, flat: '', shop: '' }); }}>{d === 1 ? 'One day' : `${d} days`}, {sure.rent! * d}</button>)}</div><h3>Buy it</h3></> : <p className="quiet">This one is only for sale, not for rent.</p>}
      <p>It costs <b>{sure.price} coins</b>. It is paid from your own coins and belongs to both of you, with no rent.</p>
      <div className="choices"><button className="primary" disabled={(life?.coins ?? 0) < sure.price || (!!held && !held.until)} onClick={() => { wish('buy_flat', { flat: sure.id, key: key() }); set({ panel: null, flat: '', shop: '' }); }}>{(life?.coins ?? 0) < sure.price ? `You need ${sure.price - (life?.coins ?? 0)} more` : 'Buy it'}</button><button onClick={() => { if (one) set({ panel: null, flat: '' }); else setSure(null); }}>Not yet</button></div></>}
    </Sheet>
  );
  return (
    <Sheet title={`Homes in ${CITIES[id].name}`} bar={<Coins />} wide onClose={() => { set({ panel: null, flat: '', shop: '' }); }}>
      <p className="quiet">Each is a roof with a view, and you can go up and look first. The two beside our house need a word from their owner.</p>
      <HomesList all={all} onBuy={setSure} />
    </Sheet>
  );
}
export function HomesList({ all, onBuy }: { all: readonly Flat[]; onBuy?: (f: Flat) => void }) {
  const { life } = useStore();
  return <ul className="menu homes">{[...all].sort((a, b) => Number(b.beside) - Number(a.beside) || a.price - b.price).map((f) => { const own = life?.flats.find((m) => m.flat === f.id); return <li key={f.id}><span><b>{f.name}</b><small>{f.kind}. {f.rent ? `To rent for ${f.rent} a day` : 'Only for sale'}, {metres(Math.hypot(f.door.x - live.me.x, f.door.z - live.me.z))} from here</small></span><span className="price">{own ? (own.until ? 'Rented' : 'Yours') : f.price}</span><span className="choices"><button onClick={() => { set({ goal: { x: f.door.x + Math.sin(f.door.yaw) * 2, z: f.door.z + Math.cos(f.door.yaw) * 2, name: f.name }, panel: null }); }}>Show the way</button>{(!own || own.until) && onBuy && <button className="primary" aria-label={`Rent or buy ${f.name}`} onClick={() => { onBuy(f); }}>{f.rent ? 'Rent or buy' : 'Buy'}</button>}</span></li>; })}</ul>;
}
/** Planes and coaches, for one or for two. */
export function Tickets() {
  const { zone, life, partner } = useStore(), from = (isCity(zone) ? zone : FIRST_CITY) as CityId, coins = life?.coins ?? 0, held = life?.tickets ?? [], air = flightsFrom(from), road = coachesFrom(from);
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
function Postcard() {
  const { partner, zone, life } = useStore(), [text, setText] = useState(''), city = isCity(zone) ? cityName(zone) : 'the city';
  return <Sheet title={`A postcard from ${city}`} bar={<Coins />}><form onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; wish('postcard', { text, key: key() }); close(); paid('It will hang on the fridge at home.'); }}><label className="field">To {partner?.name ?? 'your partner'}<textarea className="paper" value={text} onChange={(e) => { setText(e.target.value); }} maxLength={300} rows={5} autoFocus placeholder={`Greetings from ${city}`} /></label><button className="primary" disabled={!text.trim() || (life?.coins ?? 0) < POSTCARD}>Send it, {POSTCARD} coins</button></form></Sheet>;
}
function GoHome() {
  const ride = useStore((s) => s.ride);
  return (
    <Sheet title="Home?">
      <p>Our house stands in every city, always the one with the terrace on its roof. You can walk there, take a cab, or be there at once.</p>
      <div className="choices"><button className="primary" disabled={!!ride} onClick={() => { wish('go_in', { far: true }); close(); }}>Be home at once</button><button onClick={() => { set({ goal: { x: 41, z: 23.5, name: 'Home' }, panel: null }); }}>Show me the way</button><button onClick={close}>Stay out</button></div>
      <h3>Stop playing</h3><Leaving />
    </Sheet>
  );
}
