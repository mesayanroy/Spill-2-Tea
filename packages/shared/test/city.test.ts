import { describe, expect, it } from 'vitest';
import { ROOMS } from '../src/house/plan';
import {
  AIRPORTS, CITIES, FLIGHT, ROOF, SERVICES, airportOf, arrivalAt, beast, beastsNear, busAt, cabStand, cityPlan, coachStation, coachesFrom, flatSpots, flatsIn, flightAt, flightPrice, flightsFrom, floorUnder, guestOn, kerbBeside, loungeSeats, newCar, onFlat, peopleNear, placesSolid, roadRoute, onWay, roomOf, seatFor, servicesAt, solidsNear,
  someone, standNear, trafficNear, unitsNear, type CityId, type Plan, type Solid, type Unit, PLACE_KINDS, goodsOf, PLACES, YAW,
} from '../src/city';
import { footpath } from './path';

const IDS = Object.keys(CITIES) as CityId[], hits = (list: Solid[], x: number, z: number, y = 0, r = 0.18) => list.find((s) => x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r && s.y0 < y + 1.6 && s.y1 > y + 0.3);
const around = (p: Plan, x: number, z: number, r: number): Unit[] => { const seen = new Map<string, Unit>(); for (let a = x - r; a <= x + r; a += 60) for (let b = z - r; b <= z + r; b += 60) for (const u of unitsNear(p, { x: a, z: b }, 45)) seen.set(u.id, u); return [...seen.values()]; };

describe.each(IDS)('%s', (id) => {
  const p = cityPlan(id);
  it('is the same every time and reaches over kilometres', () => {
    expect(p.xs.at(-1)!.at - p.xs[0]!.at).toBeGreaterThan(2000);
    const [i, j] = p.at(200, 200), b = JSON.stringify(p.block(i, j).buildings.map((o) => o.lot)); expect(JSON.stringify(cityPlan(id).block(i, j).buildings.map((o) => o.lot))).toBe(b);
  });
  it('has a shop of every kind within a walk or a short ride, with somebody behind the counter and a free seat', () => {
    const kinds = new Map<string, Unit[]>(); for (const u of around(p, 0, 0, 900)) kinds.set(u.kind, [...(kinds.get(u.kind) ?? []), u]);
    for (const kind of PLACE_KINDS) { const u = kinds.get(kind)?.[0] ?? p.campusFor(kind); expect(u, kind).toBeTruthy(); const room = roomOf(u!); expect(room.till, kind).toBeTruthy(); for (const s of servicesAt(kind)) { const seat = seatFor(u!, s, u!.door, null, 1000, 18); expect(seat.at[0], `${kind} ${s.id}`).toBeGreaterThan(u!.room.x0 - 0.3); expect(seat.at[0]).toBeLessThan(u!.room.x1 + 0.3); } }
  });
  it('lets one walk from the pavement to the till of the shops nearby', () => {
    let seen = 0; for (const u of around(p, 60, 60, 240).slice(0, 40)) { // straight in through the door, then across the floor in small steps
      const list = solidsNear(p, u.door, 30), t = roomOf(u).till, free = (x: number, z: number) => !hits(list, x, z, 0, 0.24), start = { x: u.door.x, z: u.door.z }, seenAt = new Set<string>(), open = [start]; let there = false;
      expect(free(start.x, start.z), `${u.id} ${u.kind} door`).toBe(true);
      while (open.length && !there) { const q = open.shift()!; for (const [dx, dz] of [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]] as const) { const n = { x: q.x + dx, z: q.z + dz }, key = `${n.x.toFixed(2)},${n.z.toFixed(2)}`; if (seenAt.has(key) || n.x < u.room.x0 - 1 || n.x > u.room.x1 + 1 || n.z < u.room.z0 - 1 || n.z > u.room.z1 + 1) continue; seenAt.add(key); if (!free(n.x, n.z)) continue; if (Math.hypot(n.x - t.x, n.z - t.z) < 0.6) there = true; open.push(n); } }
      expect(there, `${u.id} ${u.kind} till`).toBe(true); seen++;
    }
    expect(seen).toBeGreaterThan(8);
  });
  it('sets one down where one can walk to the door, for every kind of place', () => {
    const near = new Map<string, Unit>(); for (const u of around(p, 0, 0, 500).sort((a, b) => Math.hypot(a.door.x, a.door.z) - Math.hypot(b.door.x, b.door.z))) if (!near.has(u.kind)) near.set(u.kind, u);
    for (const u of near.values()) {
      const s = Math.sin(YAW[u.front]), c = Math.cos(YAW[u.front]), way = roadRoute(p, { x: 60, z: 30 }, { x: u.door.x + s * 2, z: u.door.z + c * 2 }), end = onWay(way, way.length), k = kerbBeside(p, end), at = standNear(p, k, 0, k.yaw + Math.PI / 2);
      const walk = footpath(p, at, { x: u.door.x - s * 0.8, z: u.door.z - c * 0.8 }); expect(walk, `${u.id} ${u.kind} from ${at.x.toFixed(1)}, ${at.z.toFixed(1)} to ${u.door.x.toFixed(1)}, ${u.door.z.toFixed(1)}`).toBeTruthy();
      let far = 0; for (let n = 1; n < walk!.length; n++) far += Math.hypot(walk![n]!.x - walk![n - 1]!.x, walk![n]!.z - walk![n - 1]!.z); expect(far, `${u.id} ${u.kind} ${at.x.toFixed(1)}, ${at.z.toFixed(1)} to ${u.door.x.toFixed(1)}, ${u.door.z.toFixed(1)}`).toBeLessThan(95);
    }
  });
  it('keeps people on pavements, out of walls and out of the traffic', () => {
    const list = Array.from({ length: 400 }, someone), cars = Array.from({ length: 400 }, newCar); let all = 0, bad = 0, wet = 0; const why: string[] = [];
    for (const at of [{ x: 60, z: 60 }, { x: CITIES[id].core.x, z: CITIES[id].core.z }]) { const walls = solidsNear(p, at, 130); for (const now of [1e6, 1e6 + 7.3, 1e6 + 19]) {
      const n = peopleNear(p, now, 18, 0, at, 110, list), m = trafficNear(p, now, 18, at, 130, cars);
      for (const s of list.slice(0, n)) { if (s.fixed) continue; all++; const h = hits(walls, s.x, s.z, 0, 0.1); if (h) { bad++; if (why.length < 4) why.push(`${s.id} ${s.act} ${s.x.toFixed(1)},${s.z.toFixed(1)} in ${JSON.stringify(h)}`); } if (cars.slice(0, m).some((c) => c.kind !== 'bicycle' && Math.abs((c.x - s.x) * Math.cos(c.yaw) - (c.z - s.z) * Math.sin(c.yaw)) < 0.9 && Math.abs((c.x - s.x) * Math.sin(c.yaw) + (c.z - s.z) * Math.cos(c.yaw)) < 1.9)) { wet++; if (why.length < 4) why.push(`car at ${s.id}`); } }
    } }
    expect(all).toBeGreaterThan(id === 'rishikesh' ? 20 : 60); expect(bad / all, why.join('; ')).toBeLessThan(0.02); expect(wet, why.join('; ')).toBe(0);
  });
  it('walks smoothly: nobody jumps from one moment to the next', () => {
    const a = Array.from({ length: 300 }, someone), b = Array.from({ length: 300 }, someone), at = { x: 60, z: 60 }, n = peopleNear(p, 5000, 12, 0, at, 90, a), m = peopleNear(p, 5000.1, 12, 0, at, 90, b), then = new Map(b.slice(0, m).map((s) => [s.id, s])); let seen = 0;
    for (const s of a.slice(0, n)) { const t = then.get(s.id); if (!t || s.fixed) continue; seen++; expect(Math.hypot(t.x - s.x, t.z - s.z), String(s.id)).toBeLessThan(0.42); } expect(seen).toBeGreaterThan(5);
  });
  it('has animals about, and none of them in a wall', () => { const out = Array.from({ length: 200 }, beast), at = { x: 60, z: 60 }, n = beastsNear(p, 9000, 10, at, 200, out), walls = solidsNear(p, at, 210); expect(n).toBeGreaterThan(8); for (const o of out.slice(0, n)) if (o.y < 1 && o.kind !== 'pigeon') expect(hits(walls, o.x, o.z, 0, 0.02), `${o.kind} ${o.id}`).toBeUndefined(); });
  it('has ten flats and two beside our house that one can stand, sit and sleep in', () => {
    const flats = flatsIn(id); expect(flats.length).toBe(12); expect(new Set(flats.map((f) => f.id)).size).toBe(12); expect(flats.filter((f) => f.beside && f.rent).length).toBe(2);
    for (const f of flats) { const walls = solidsNear(p, f.door, 40), s = flatSpots(f), l = onFlat(f, s.lift); expect(hits(walls, l.x, l.z, f.y, 0.22), `${f.id} lift`).toBeUndefined(); expect(floorUnder(p, l, f.y, [f])).toBe(f.y); expect(f.price).toBeGreaterThan(500); const street = standNear(p, { x: f.door.x + Math.sin(f.door.yaw) * 1.2, z: f.door.z + Math.cos(f.door.yaw) * 1.2 }, 0, f.door.yaw); expect(hits(walls, street.x, street.z, 0, 0.22), `${f.id} street`).toBeUndefined(); }
  });
  it('can be crossed by cab, and nobody is set down in a wall or on the road', () => {
    const from = cabStand(id); for (const to of [{ x: 300, z: 300 }, { x: -400, z: 100 }, { x: CITIES[id].core.x, z: CITIES[id].core.z }]) { const w = roadRoute(p, from, to); expect(w.length).toBeGreaterThan(100); const end = kerbBeside(p, onWay(w, w.length)), q = standNear(p, end, 0); expect(hits(solidsNear(p, q, 4), q.x, q.z, 0, 0.2)).toBeUndefined(); expect(floorUnder(p, q, 0, [])).toBe(0); }
    const b = Array.from({ length: 600 }, newCar), n = trafficNear(p, 777, 12, { x: 0, z: 0 }, 900, b); for (const c of b.slice(0, n)) if (c.kind === 'bus') { const s = busAt(p, c.id, 777)!; expect(Math.hypot(s.x - c.x, s.z - c.z)).toBeLessThan(0.01); }
  });
  it('can be left and reached', () => {
    const by = [...flightsFrom(id), ...coachesFrom(id)]; expect(by.length).toBeGreaterThan(0);
    if (CITIES[id].airport) {
      const a = airportOf(id)!, walls = solidsNear(p, { x: a.x, z: a.terminal.z0 + 20 }, 110), free = (q: { x: number; z: number }, r = 0.24) => expect(hits(walls, q.x, q.z, 0, r), JSON.stringify(q)).toBeUndefined();
      for (const q of [a.doors, a.tickets, a.security, a.lounge, a.gate, arrivalAt(id, 'flight')]) free(q); for (const s of loungeSeats(id).slice(0, 6)) free({ x: s.x, z: s.z - 0.75 }, 0.1);
      for (const to of flightsFrom(id)) { expect(flightPrice(id, to)).toBeGreaterThan(50); expect(flightAt(id, to, 0).city).toBe(id); expect(flightAt(id, to, FLIGHT.end).city).toBe(to); }
    }
    if (coachesFrom(id).length) { const s = coachStation(p)!; expect(s).toBeTruthy(); const q = arrivalAt(id, 'coach'); expect(hits(solidsNear(p, q, 6), q.x, q.z, 0, 0.2)).toBeUndefined(); }
  });
});

describe('our own house in the city', () => {
  const p = cityPlan('kolkata');
  it('has a gate to walk through, and stairs to the roof', () => {
    const walls = solidsNear(p, { x: 41, z: 22 }, 30); for (let z = 22.4; z < 30; z += 0.2) expect(hits(walls, 41, z, 0, 0.24), `z ${z}`).toBeUndefined();
    let y = 0; const x = (ROOF.stairs.x0 + ROOF.stairs.x1) / 2; for (let z = ROOF.stairs.z1 + 0.4; z > 14.6; z -= 0.1) { y = floorUnder(p, { x, z }, y, []); expect(hits(walls, x, z, y, 0.24), `stairs ${z.toFixed(1)}`).toBeUndefined(); } expect(y).toBeCloseTo(ROOF.y);
    for (let u = x; u > 42; u -= 0.1) { y = floorUnder(p, { x: u, z: 14.8 }, y, []); expect(hits(walls, u, 14.8, y, 0.24), `deck ${u.toFixed(1)}`).toBeUndefined(); } expect(y).toBe(ROOF.y);
    expect(hits(walls, 31.45, 10, ROOF.y, 0.1), 'a railing at the edge').toBeTruthy(); expect(hits(walls, ROOMS.entry[0]![0] + 1, ROOMS.entry[0]![1] + 1)).toBeTruthy();
  });
  it('cannot be reached through the river, but over the bridge', () => {
    const river = p.areas.find((a) => a.kind === 'river')!, bridge = p.marks.find((m) => m.kind === 'river_bridge')!, mid = (river.x0 + river.x1) / 2; expect(placesSolid(p).length).toBeGreaterThan(50);
    expect(hits(solidsNear(p, { x: mid, z: bridge.z }, 30), mid, bridge.z + 6.5)).toBeUndefined(); expect(hits(solidsNear(p, { x: mid, z: bridge.z + 200 }, 30), mid, bridge.z + 200)).toBeTruthy();
  });
  it('gives a guest’s chair to nobody', () => { const u = around(p, 60, 60, 260).find((o) => o.kind === 'cafe')!, s = SERVICES.find((q) => q.id === 'coffee')!; for (let k = 0; k < 40; k++) { const now = k * 700, seat = seatFor(u, s, u.door, null, now, 18), i = roomOf(u).seats.findIndex((q) => `${u.id}#${q.id}` === seat.spot); if (i >= 0) expect(guestOn(u.id, u.kind, i, 'sit', now, 18)).toBeNull(); } });
  it('has shops for everything that can be bought', () => { const sold = new Set(PLACE_KINDS.flatMap((k) => goodsOf(k))); for (const k of ['treat', 'flowers', 'clothes', 'shoes', 'jewellery', 'watch', 'electronics', 'furniture', 'art', 'kitchen', 'big', 'pet'] as const) expect(sold.has(k), k).toBe(true); expect(AIRPORTS.length).toBe(4); expect(Object.keys(PLACES).length).toBeGreaterThan(30); });
});
