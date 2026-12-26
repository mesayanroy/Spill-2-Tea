import { AIRPORTS, CITIES, FRONT_DOOR, HOME_CITY, airportOf, cityPlan, coachStation, flatsIn, isCity, onWay, placeKind, roadRoute, unitsNear, type CityId, type PlaceKind, type Plan, type Way } from '@s2t/shared/city';
import { get, set, tell } from '../store';
import { live, serverNow } from '../world';

type P = { x: number; z: number };
export type Found = P & { name: string; kind: string; far: number };
/** What people look for, in groups, on the phone and on the map. */
export const GROUPS: readonly { name: string; kinds: readonly PlaceKind[] }[] = [
  { name: 'Eat and drink', kinds: ['cafe', 'restaurant', 'stall', 'juice', 'bakery', 'sweets'] }, { name: 'Shops', kinds: ['clothes', 'shoes', 'jeweller', 'electronics', 'furniture', 'art', 'flowers', 'pets', 'kitchenware', 'grocery', 'mall'] },
  { name: 'Health', kinds: ['hospital', 'clinic', 'pharmacy', 'salon', 'studio'] }, { name: 'Going out', kinds: ['cinema', 'museum', 'library', 'temple', 'hotel'] }, { name: 'Services', kinds: ['bank', 'post', 'property', 'station', 'police', 'fire', 'school'] },
];
const REACH = 9;
let kept = { key: '', list: [] as Found[] };
/** The nearest places of every kind, the closest first. */
export function around(plan: Plan, at: P): Found[] {
  const [ci, cj] = plan.at(at.x, at.z), key = `${plan.city.id} ${ci} ${cj}`; if (kept.key === key) return kept.list; const best = new Map<string, Found[]>();
  const add = (kind: PlaceKind, name: string, x: number, z: number) => { const l = best.get(kind) ?? []; l.push({ kind, name, x, z, far: Math.hypot(x - at.x, z - at.z) }); best.set(kind, l); };
  for (let i = ci - REACH; i <= ci + REACH; i++) for (let j = cj - REACH; j <= cj + REACH; j++) if (plan.has(i, j)) for (const u of plan.units(i, j)) add(u.kind, u.name, u.door.x, u.door.z);
  for (const kind of ['hospital', 'mall', 'station', 'museum', 'temple', 'school', 'police', 'fire', 'library', 'cinema', 'hotel', 'property', 'bank', 'post'] as const) { const u = plan.campusFor(kind); if (u && !best.get(kind)?.some((f) => f.name === u.name)) add(kind, u.name, u.door.x, u.door.z); }
  const list = [...best.values()].flatMap((l) => l.sort((a, b) => a.far - b.far).slice(0, 4)).sort((a, b) => a.far - b.far); kept = { key, list }; return list;
}
/** What everybody would want to see of a city, and where one comes and goes. */
export function sights(id: CityId): Found[] {
  const plan = cityPlan(id), me = live.me, f = (name: string, kind: string, p: P): Found => ({ name, kind, x: p.x, z: p.z, far: Math.hypot(p.x - me.x, p.z - me.z) }), a = airportOf(id), s = coachStation(plan), bank = plan.areas.find((q) => q.kind === 'river');
  return [...(id === HOME_CITY ? [f('Home', 'home', { x: FRONT_DOOR.x, z: 27 })] : []), ...plan.marks.map((m) => { const out = m.kind === 'river_bridge' || m.kind === 'rope_bridge' ? { x: (bank?.x1 ?? m.x) + 6, z: m.z + 26 } : { x: m.x, z: m.z + m.r + 8 }; return f(m.name, 'sight', out); }), ...plan.areas.filter((q) => q.kind === 'park' || q.kind === 'lake').map((q) => f(q.name, q.kind, { x: q.kind === 'lake' ? q.x0 - 14 : (q.x0 + q.x1) / 2, z: q.kind === 'lake' ? (q.z0 + q.z1) / 2 : q.z0 - 4 })), ...(a ? [f(plan.areas.find((q) => q.kind === 'airport')!.name, 'airport', { x: a.doors.x, z: a.doors.z + 8 })] : []), ...(s ? [f('Coach station', 'station', s)] : [])];
}
export const homesFor = (id: CityId): Found[] => flatsIn(id).map((q) => ({ name: q.name, kind: 'flat', x: q.door.x, z: q.door.z, far: Math.hypot(q.door.x - live.me.x, q.door.z - live.me.z) }));
export const labelOf = (kind: string): string => ({ home: 'Our house', sight: 'Worth seeing', park: 'Park', lake: 'Lake', airport: 'Airport', station: 'Coach station', flat: 'Home for sale', partner: 'Your partner', point: 'A place' }[kind] ?? placeKind(kind as PlaceKind).label);
/** What a point on the map is called. */
export function nameAt(plan: Plan, p: P): string { const u = unitsNear(plan, p, 14)[0]; if (u) return u.name; const m = plan.marks.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r); if (m) return m.name; const b = plan.block(...plan.at(p.x, p.z)); return b.area?.name ?? b.name; }
export const metres = (d: number): string => (d < 950 ? `${Math.max(10, Math.round(d / 10) * 10)} m` : `${(d / 1000).toFixed(1)} km`);

/** The way to where somebody wants to walk: along the streets, a little ahead of oneself. */
export const way = { path: null as Way | null, key: '', left: 0, turn: 0, at: 0 };
/** The cab that waits for me, when no other place was asked for. */
export function cabGoal(): { x: number; z: number; name: string; partner?: boolean } | null { const t = live.trip, at = serverNow(); return t && (t.kind === 'cab' || t.kind === 'auto') && !live.ride.me && at >= t.comes - 2500 && (!t.at || at < t.at) && t.city === get().zone && Math.hypot(t.x0 - live.me.x, t.z0 - live.me.z) > 3.4 ? { x: t.x0, z: t.z0, name: t.kind === 'auto' ? 'Your auto' : 'Your ride' } : null; }
export function follow(now: number): void {
  const { goal: set_, zone } = get(), me = live.me, goal = set_ ?? cabGoal(); if (!goal || !isCity(zone) || live.ride.me) { way.path = null; return; } const to = goal.partner ? live.partner : goal; if (!to) { set({ goal: null }); return; }
  const far = Math.hypot(to.x - me.x, to.z - me.z); if (far < 7 && set_) { set({ goal: null }); way.path = null; tell(`You are there: ${goal.name}.`); return; }
  if (now - way.at > 1500 || way.key !== `${goal.x} ${goal.z}`) { way.at = now; way.key = `${goal.x} ${goal.z}`; way.path = far > 45 ? roadRoute(cityPlan(zone), me, to) : null; }
  const p = way.path, ahead = p && p.length > 26 ? onWay(p, 24) : to; way.left = p ? Math.max(far, p.length) : far; way.turn = Math.atan2(ahead.x - me.x, ahead.z - me.z) - me.look;
}
export const stateOf = (id: string): string => (isCity(id) ? CITIES[id].state : ''); export { AIRPORTS };
