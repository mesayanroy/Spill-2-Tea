import { CITIES, FIRST_CITY, atDoor, cabFare, cityPlan, flatsIn, isCity, roadRoute } from '@s2t/shared/city';
import { clockText } from '@s2t/shared';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { wish } from '../net/session';
import { set, tell, useStore } from '../store';
import { close } from '../ui/Sheet';
import { live, serverNow } from '../world';
import { drop, photos, watchers, type Photo } from './album';
import { HomesList, Tickets } from './CityPanels';
import { around, labelOf, metres, sights } from './guide';
import { send } from './camera';
import { Bank, Garage, Jobs, News, Tasks, unread } from './Means';

type App = '' | 'photos' | 'cab' | 'tickets' | 'homes' | 'wallet' | 'bank' | 'tasks' | 'jobs' | 'garage' | 'news';
const TITLE: Record<App, string> = { photos: 'Photos', cab: 'Cabs', tickets: 'Tickets', homes: 'Homes', wallet: 'Wallet', bank: 'Bank', tasks: 'Tasks', jobs: 'Jobs', garage: 'Garage', news: 'News', '': '' };
const I = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden><path d={d} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" /></svg>;
/** P: the phone, for pictures, rides, tickets, homes and money. */
export function Phone() {
  const [app, open] = useState<App>(() => { const a = useStore.getState().app as App; return a in TITLE ? a : ''; }), { zones, partner, zone, partnerZone, life } = useStore(), city = isCity(zone) ? CITIES[zone].name : 'At home', fresh = unread(life); useEffect(() => () => { set({ app: '' }); }, []);
  const tile = (name: string, d: string, tone: string, run: () => void, badge = 0) => <button className="tile" onClick={run}><span style={{ background: tone }}><I d={d} />{badge > 0 && <em>{badge}</em>}</span>{name}</button>;
  return (
    <section className={`mobile${['tickets', 'photos', 'bank', 'tasks', 'jobs', 'garage'].includes(app) ? ' broad' : ''}`} role="dialog" aria-label="Phone" data-testid="phone">
      <header><span>{clockText(serverNow(), zones.house)}</span><span>{city}</span><button onClick={close} aria-label="Put the phone away">Put away</button></header>
      {app ? <div className="screen"><div className="bar"><button onClick={() => { open(''); }} aria-label="Back">Back</button><h2>{TITLE[app]}</h2></div>{app === 'photos' ? <Album /> : app === 'cab' ? <Cabs /> : app === 'tickets' ? <Tickets /> : app === 'homes' ? <Homes /> : app === 'bank' ? <Bank /> : app === 'tasks' ? <Tasks /> : app === 'jobs' ? <Jobs /> : app === 'garage' ? <Garage /> : app === 'news' ? <News /> : <Wallet />}</div> : (
        <div className="screen first">
          <p className="hello">{partner ? (partnerZone === zone ? (zone ? `${partner.name} is in ${city} too` : `${partner.name} is at home with you`) : partnerZone ? `${partner.name} is in ${isCity(partnerZone) ? CITIES[partnerZone].name : 'the city'}` : partner.online ? `${partner.name} is at home` : `${partner.name} is asleep`) : city}</p>
          <div className="tiles">
            {zone && <>{tile('Camera', 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7', '#33475c', () => { set({ panel: null, view: 'camera' }); })}
            {tile('Selfie', 'M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8M4 21c1-5 4-7 8-7s7 2 8 7', '#c4455a', () => { set({ panel: null, view: 'selfie' }); })}</>}
            {tile('Photos', 'M4 5h16v14H4zM4 16l5-5l4 4l3-3l4 4M15.5 9.5h.1', '#8a5aa8', () => { open('photos'); })}
            {tile('Map', 'M9 4L3 6v14l6-2l6 2l6-2V4l-6 2zM9 4v14M15 6v14', '#4e7a45', () => { set({ panel: 'map' }); })}
            {tile('News', 'M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4', '#b0562a', () => { open('news'); }, fresh)}
            {tile('Tasks', 'M5 6l2 2l3-4M5 13l2 2l3-4M5 20l2 2l3-4M13 7h7M13 14h7M13 20h7', '#5e7a3a', () => { open('tasks'); })}
            {tile('Bank', 'M4 9l8-5l8 5zM6 10v8M10 10v8M14 10v8M18 10v8M4 20h16', '#1f5f8a', () => { open('bank'); })}
            {tile('Jobs', 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', '#6a4b8a', () => { open('jobs'); })}
            {tile('Garage', 'M3 20V9l9-5l9 5v11M7 20v-8h10v8M7 16h10', '#4a5a66', () => { open('garage'); })}
            {zone && <>{tile('Cabs', 'M4 16v-4l2-5h12l2 5v4M4 16h16M4 12h16M7 16v2M17 16v2M9 4h6', '#d39a1c', () => { open('cab'); })}
            {tile('Tickets', 'M3 12l18-8l-6 17l-4-7z', '#2f5d94', () => { open('tickets'); })}</>}
            {tile('Homes', 'M4 11l8-7l8 7M6 10v10h12V10M10 20v-6h4v6', '#8a5a1c', () => { open('homes'); })}
            {tile('Wallet', 'M4 7h15v12H4zM4 7l11-3v3M15 13h.1', '#3c6e71', () => { open('wallet'); })}
            {zone ? tile('From above', 'M12 4v12M7 9l5-5l5 5M5 20h14', '#566b86', () => { set({ panel: null, view: 'sky' }); }) : tile('Go out', 'M13 4H5v16h8M10 12h10M16 8l4 4l-4 4', '#d39a1c', () => { if (atDoor(live.me)) set({ panel: 'cities' }); else { close(); tell('The way out is the front door. M shows you the way there.'); } })}
          </div>
        </div>
      )}
    </section>
  );
}
function Album() {
  const [list, setList] = useState<Photo[] | null>(null), [one, setOne] = useState<Photo | null>(null), partner = useStore((s) => s.partner);
  useEffect(() => { const load = () => void photos().then(setList); load(); watchers.add(load); return () => { watchers.delete(load); }; }, []);
  if (one) return <div className="one"><img src={one.data} alt={one.title} /><p><b>{one.title}</b><small>{new Date(one.at).toLocaleString([], { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}, taken by {one.from}</small></p><div className="choices">{partner && !one.id.startsWith('their-') && <button className="primary" onClick={() => void send(one)}>Send to {partner.name}</button>}<a className="button" href={one.data} download={`${one.title.replace(/[^\p{L}\d]+/gu, '-').toLowerCase()}.jpg`}>Save</a><button onClick={() => { void drop(one.id); setOne(null); }}>Delete</button><button onClick={() => { setOne(null); }}>All photos</button></div></div>;
  if (!list) return <p className="quiet">Looking for your pictures</p>;
  return list.length ? <div className="album" data-testid="album">{list.map((p) => <button key={p.id} onClick={() => { setOne(p); }} aria-label={p.title}><img src={p.data} alt="" loading="lazy" /></button>)}</div> : <p className="quiet">No pictures yet. Take the camera, or a selfie with {partner?.name ?? 'your partner'}. They stay in this browser until you send or save them.</p>;
}
function Cabs() {
  const { zone, trip, partner } = useStore(), plan = cityPlan(isCity(zone) ? zone : FIRST_CITY), [kind, setKind] = useState<'cab' | 'auto'>('cab');
  const places = useMemo(() => { const me = live.me, near = around(plan, me), first = ['cafe', 'restaurant', 'cinema', 'mall', 'hospital', 'property', 'museum'].flatMap((k) => near.find((f) => f.kind === k && f.far > 60) ?? []), mate = live.partner && !live.ride.partner ? [{ name: 'your partner', kind: 'partner', x: live.partner.x, z: live.partner.z, far: Math.hypot(live.partner.x - me.x, live.partner.z - me.z) }] : []; return [...mate, ...sights(plan.city.id), ...first].filter((f) => f.far > 60).map((f) => ({ ...f, name: f.kind === 'partner' ? partner?.name ?? f.name : f.name, road: roadRoute(plan, me, f).length })).filter((f) => f.road > 45); }, [plan, partner?.name]);
  if (trip) return <><p>{live.trip && live.trip.city !== zone ? `${partner?.name ?? 'Your partner'} has a ride under way in ${CITIES[live.trip.city].name}. You two share one at a time, so yours can come when it is over.` : 'A ride is on its way or under way already.'}</p><button className="primary" onClick={close}>All right</button></>;
  return (
    <>
      <div className="tabs" role="tablist"><button role="tab" aria-selected={kind === 'cab'} onClick={() => { setKind('cab'); }}>{plan.city.taxi === 'taxi' ? 'Yellow taxi' : 'Cab'}</button><button role="tab" aria-selected={kind === 'auto'} onClick={() => { setKind('auto'); }}>Auto or toto</button></div>
      <p className="quiet">It comes to the kerb beside you. The fare is paid when it sets off, by whoever called. For any other place, open the map.</p>
      <ul className="menu tight">{places.map((f) => <li key={f.name + f.x}><span><b>{f.name}</b><small>{labelOf(f.kind)}, {metres(f.road)}</small></span><span className="choices"><button className="primary" aria-label={`Ride to ${f.name}`} onClick={() => { wish('cab', { kind, x: f.x, z: f.z, name: f.name.slice(0, 40) }); close(); }}>{cabFare(kind, f.road)} coins</button></span></li>)}</ul>
      <button onClick={() => { set({ panel: 'map' }); }}>Choose on the map</button>
    </>
  );
}
function Homes() {
  const zone = useStore((s) => s.zone), id = isCity(zone) ? zone : FIRST_CITY;
  return <><p className="quiet">{zone ? `Homes in ${CITIES[id].name}.` : `Homes in ${CITIES[id].name}. Those of other cities are listed when you are there.`} Rent or buy at the door, up on the roof, or at a property office.</p><HomesList all={flatsIn(id)} /></>;
}
function Wallet() {
  const life = useStore((s) => s.life); if (!life) return null; let tail: ReactNode = null; if (life.ledger.length) tail = <ul className="plain money">{life.ledger.slice(0, 14).map((l, i) => <li key={i}><span>{l.why[0]!.toUpperCase() + l.why.slice(1).replace(/_/g, ' ')}</span><b>{l.amount > 0 ? `+${l.amount}` : l.amount}</b></li>)}</ul>;
  return <><p className="sum"><b>{life.coins}</b> coins</p><p className="quiet">Yours alone. Earn more with tasks and jobs in the city, at the desk in the home office, or by looking after each other. <button className="link" onClick={() => { set({ panel: 'bag' }); }}>Health, mood and things</button></p>{tail}</>;
}
