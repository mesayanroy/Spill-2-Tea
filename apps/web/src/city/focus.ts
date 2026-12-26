import { ASK_RANGE, LOW_MOOD, PAIRS, type PairId } from '@s2t/shared';
import { AIRPORTS, FARE, cityName, isCity, HOME_CITY, NEAR, ROOF, airportOf, atCounter, atDoor, busAt, coachStation, flatDoor, flatSpots, flatsIn, goodsOf, guestOn, loungeSeats, newCar, onFlat, onRoof, placeKind, roomOf, servicesAt, thingsOf, trafficNear, unitsNear, type Flat, type Unit } from '@s2t/shared/city';
import { hourNow } from '../house/skies';
import { ask, askLabel, wish } from '../net/session';
import type { Choice, Focus } from '../player/focus';
import { get, set, unlock, type Panel } from '../store';
import { live, serverNow } from '../world';
import type { World } from './world';

type P = { x: number; z: number };
const cars = Array.from({ length: 40 }, newCar);
const open = (panel: Panel, more = {}): (() => void) => () => { unlock(); set({ panel, view: 'eyes', ...more }); };
export const key = (): string => crypto.randomUUID();
/** What a shop is there for, on the button. */
export function doorChoices(u: Unit): Choice[] {
  const out: Choice[] = [], sells = goodsOf(u.kind), does = servicesAt(u.kind);
  if (does.length) out.push({ label: does.length > 1 ? (['cafe', 'restaurant', 'stall', 'juice', 'mall'].includes(u.kind) ? 'See the menu' : 'See what they offer') : does[0]!.name, run: open('order', { shop: u.id }) });
  if (sells.length) out.push({ label: 'See what they sell', run: open('goods', { shop: u.id }) });
  if (u.kind === 'property') out.push({ label: 'See the homes for sale', run: open('flats', { shop: u.id }) });
  if (u.kind === 'bank') out.push({ label: 'Give coins to your partner', run: open('bank', { shop: u.id }) });
  if (u.kind === 'post') out.push({ label: 'Write a postcard', run: open('postcard', { shop: u.id }) });
  if (u.kind === 'station') out.push({ label: 'Coach tickets', run: open('tickets', { shop: u.id }) });
  return out;
}
export const homesHere = (f: Flat): Choice[] => { const mine = get().life?.flats?.find((q) => q.flat === f.id); return mine ? [] : [{ label: `Buy it, ${f.price} coins`, run: open('flats', { flat: f.id }) }]; };

/** What E does, out in the city. The first choice is the main one. */
export function lookOut(w: World): Focus | null {
  const s = get(), me = live.me; if (s.moment || live.having.me || s.view === 'sky' || !s.cityReady) return null;
  const { plan } = w, now = serverNow(), city = plan.city.id, trip = live.trip;
  if (live.ride.me) {
    if (trip && live.ride.me.startsWith(trip.id)) { const waits = !trip.at || now < trip.at; return waits ? { key: 'ride', name: trip.kind === 'flight' ? 'On board' : trip.name, choices: [{ label: 'Set off now', run: () => { wish('hop_off', { skip: true }); } }] } : trip.kind === 'cab' || trip.kind === 'auto' ? { key: 'ride', name: `On the way to ${trip.name}`, choices: [{ label: 'Arrive at once', run: () => { wish('hop_off', { skip: true }); } }, { label: 'Get out here', run: () => { wish('hop_off', { skip: false }); } }] } : { key: 'ride', name: trip.kind === 'flight' ? 'In the air' : 'On the road', choices: [{ label: 'Arrive at once', run: () => { wish('hop_off', { skip: true }); } }] }; }
    const b = w.ride; return b && !b.going ? { key: 'bus', name: 'The bus has stopped', choices: [{ label: 'Get off', run: () => { wish('hop_off', { skip: false }); } }] } : null;
  }
  const found: { d: number; focus: Focus }[] = [], fx = Math.sin(me.look), fz = Math.cos(me.look), low = me.y < 3;
  /** How far, if it lies ahead: closer to the middle of the view counts as closer. */
  const see = (p: P, reach: number, wide = 0.5): number | null => { const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz); if (d > reach) return null; const c = d < 0.7 ? 1 : (dx * fx + dz * fz) / d; return c < wide ? null : d * (1.6 - 0.6 * c); };
  const add = (d: number | null, focus: Focus) => { if (d !== null && focus.choices.length) found.push({ d, focus }); };
  const seat = (x: number, y: number, z: number, yaw: number, pose: 'sit' | 'lie' = 'sit'): Choice => ({ label: pose === 'lie' ? 'Lie down' : 'Sit down', run: () => { wish('rest', { x, y, z, yaw, pose }); } });
  const full = (x: number, z: number): boolean => !!live.spot.me || !!live.spot.partner && !!live.partner && Math.hypot(live.partner.x - x, live.partner.z - z) < 0.42;

  if (live.spot.me && !live.spot.me.includes('#')) return null;
  if (city === HOME_CITY) {
    if (low && atDoor(me)) add(see({ x: 41, z: 21.5 }, 4.4, 0.2), { key: 'door', name: 'Our front door', choices: [{ label: 'Go inside', run: () => { wish('go_in', { far: false }); } }] });
    if (!low && onRoof(me.x, me.z, 0.5)) for (const x of [34.8, 35.8]) if (!full(x, 17.2)) add(see({ x, z: 17.2 }, 2.3), { key: `sofa${x}`, name: 'The sofa on our roof', choices: [seat(x, ROOF.y + 0.44, 17.2, 0)] });
  }
  if (low) {
    if (trip && (trip.kind === 'cab' || trip.kind === 'auto') && trip.city === city && now >= trip.comes && (!trip.at || now < trip.at)) add(see({ x: trip.x0, z: trip.z0 }, NEAR.cab - 0.7, -0.3) === null ? null : 0.5, { key: 'cab', name: `Your ${trip.kind === 'auto' ? 'auto' : 'cab'} to ${trip.name}`, choices: [{ label: 'Get in', run: () => { wish('hop_in', { ride: trip.id }); } }] });
    const n = trafficNear(plan, now / 1000, hourNow(), me, 18, cars); for (let k = 0; k < n; k++) { const c = cars[k]!; if (c.kind !== 'bus' || !c.standing || Math.hypot(c.x - me.x, c.z - me.z) > NEAR.bus - 1.5) continue; const b = busAt(plan, c.id, now / 1000); if (b?.standing && b.wait > 0.8) add(2.6, { key: `bus${c.id}`, name: 'The city bus', choices: [{ label: `Get on, ${FARE.bus} coins`, run: () => { wish('hop_in', { ride: `bus:${c.id}` }); } }] }); }
    const a = airportOf(city), flights = s.life?.tickets?.filter((t) => t.from === city && AIRPORTS.includes(t.to as never) && t.by === 'flight') ?? [], coaches = s.life?.tickets?.filter((t) => t.from === city && t.by === 'coach') ?? [];
    if (a) {
      if (atCounter(city, 'gate', me) && live.cleared) add(1.5, { key: 'gate', name: 'The gate', choices: flights.length ? flights.filter((t, i) => flights.findIndex((q) => q.to === t.to) === i).map((t) => ({ label: `Board the plane to ${cityOf(t.to)}`, run: () => { wish('board', { ticket: t.id }); } })) : [{ label: 'Tickets', run: open('tickets', { shop: '' }) }] });
      else if (atCounter(city, 'security', me) && !live.cleared) add(1.6, { key: 'security', name: 'Security check', choices: [flights.length ? { label: 'Show the ticket and go through', run: () => { wish('check_in', {}); } } : { label: 'You need a ticket first', run: open('tickets', { shop: '' }) }] });
      if (atCounter(city, 'tickets', me)) add(see(a.tickets, NEAR.desk, 0.1), { key: 'tickets', name: 'Cha Air tickets', choices: [{ label: 'Choose a flight', run: open('tickets', { shop: '' }) }] });
      if (Math.abs(me.z - a.lounge.z) < 14) for (const q of loungeSeats(city)) if (Math.hypot(q.x - me.x, q.z - me.z) < 2 && !full(q.x, q.z)) add(see(q, 1.9), { key: `lounge${q.x}`, name: 'A seat by the window', choices: [seat(q.x, 0.46, q.z, q.yaw)] });
    }
    const st = coaches.length ? coachStation(plan) : null; if (st && Math.hypot(st.x - me.x, st.z - me.z) < 13) add(1.4, { key: 'coach', name: 'The coach is ready', choices: coaches.filter((t, i) => coaches.findIndex((q) => q.to === t.to) === i).map((t) => ({ label: `Get on, to ${cityOf(t.to)}`, run: () => { wish('board', { ticket: t.id }); } })) });
    const mine = w.unit;
    for (const u of unitsNear(plan, me, 3.3)) {
      const inside = mine?.id === u.id, choices = doorChoices(u), d = inside ? 2.2 : see(u.door, 4.4, 0.25); if (d !== null && choices.length) add(d + (inside ? 0 : 0.4), { key: u.id, name: inside ? u.name : `${u.name}, ${placeKind(u.kind).label.toLowerCase()}`, choices });
      if (inside) roomOf(u).seats.forEach((q, i) => { if (q.pose === 'stand' || guestOn(u.id, u.kind, i, q.pose, now / 1000, hourNow()) !== null || full(q.at[0], q.at[2])) return; const sit = see({ x: q.at[0], z: q.at[2] }, 1.7, 0.78); if (sit !== null) add(sit, { key: `${u.id}#${q.id}`, name: u.name, choices: [...choices, seat(q.at[0], q.at[1], q.at[2], q.yaw, q.pose as 'sit' | 'lie')] }); });
    }
    if (!mine) { const [i, j] = plan.at(me.x, me.z); for (let p = i - 1; p <= i + 1; p++) for (let q = j - 1; q <= j + 1; q++) if (plan.has(p, q)) for (const t of thingsOf(plan, plan.block(p, q))) if (t.kind === 'bench' && Math.hypot(t.x - me.x, t.z - me.z) < 2.4) for (const e of [-0.4, 0.4]) { const x = t.x + Math.cos(t.yaw) * e, z = t.z - Math.sin(t.yaw) * e; if (!full(x, z)) add(see({ x, z }, 2.2), { key: `bench${x}`, name: 'A bench', choices: [seat(x, 0.46, z, t.yaw)] }); } }
  }
  for (const f of flatsIn(city)) {
    const own = !!s.life?.flats?.some((q) => q.flat === f.id);
    if (low && flatDoor(f, me)) add(see(f.door, NEAR.lift + 3.5, 0.3), { key: f.id, name: f.name, choices: [{ label: own ? 'Take the lift up to our flat' : 'Go up and look at the flat', run: () => { wish('lift', { flat: f.id, up: true }); } }, ...homesHere(f)] });
    else if (Math.abs(me.y - f.y) < 1.2 && Math.hypot((f.roof.x0 + f.roof.x1) / 2 - me.x, (f.roof.z0 + f.roof.z1) / 2 - me.z) < 30) {
      const o = flatSpots(f), at = (q: P) => onFlat(f, q); add(see(at(o.lift), 2.6, 0.2), { key: 'lift', name: 'The lift', choices: [{ label: 'Down to the street', run: () => { wish('lift', { flat: f.id, up: false }); } }, ...homesHere(f)] });
      for (const [k, q] of o.sofa.entries()) { const p = onFlat(f, q, Math.PI / 2); if (!full(p.x, p.z)) add(see(p, 2), { key: `fs${k}`, name: 'The sofa', choices: [seat(p.x, f.y + 0.44, p.z, p.yaw)] }); }
      for (const [k, q] of o.chairs.entries()) { const p = onFlat(f, q, 0); if (!full(p.x, p.z)) add(see(p, 1.9), { key: `fc${k}`, name: 'A chair on the terrace', choices: [seat(p.x, f.y + 0.46, p.z, p.yaw)] }); }
      for (const [k, q] of o.bed.entries()) { const p = onFlat(f, q, 0); if (!full(p.x, p.z)) add(see(p, 2.6), { key: `fb${k}`, name: 'The bed', choices: [seat(p.x, f.y + q.y, p.z, p.yaw, 'lie')] }); }
      if (!own) add(9, { key: f.id, name: f.name, choices: homesHere(f) });
    }
  }
  return found.sort((a, b) => a.d - b.d)[0]?.focus ?? null;
}
export const cityOf = (id: string): string => (isCity(id) ? cityName(id) : id);

/** What the two can do where they stand. The same as at home, and a picture together. */
export function partnerOut(): Focus | null {
  const s = get(), p = live.partner, me = live.me; if (!p || !s.partner?.online || s.moment || live.having.me || live.spot.me || live.ride.me || live.spot.partner || live.ride.partner || s.view === 'sky') return null;
  const far = Math.hypot(p.x - me.x, p.z - me.z), a = Math.atan2(p.x - me.x, p.z - me.z) - me.look, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (far > ASK_RANGE || Math.abs(p.y - me.y) > 1 || off > 0.6) return null;
  const ids = (Object.keys(PAIRS) as PairId[]).filter((id) => { const d = PAIRS[id]; return d.where === 'stand' && (!d.hidden || id === 'photo') && (!d.needsLowMood || (s.life?.partner?.mood ?? 100) < LOW_MOOD); });
  ids.sort((x, y) => Number(y === 'photo') - Number(x === 'photo')); return { key: 'partner', name: s.partner.name, choices: ids.map((id) => ({ label: askLabel(id), run: () => { ask(id); } })) };
}
