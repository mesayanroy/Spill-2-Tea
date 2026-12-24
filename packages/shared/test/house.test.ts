import { describe, expect, it } from 'vitest';
import { DOORS, FLIGHTS, HOUSE_SIZE, LOWER, ROOMS, ROOM_IDS, SLOPE, WALLS, changeLevel, floorY, moveAllowed, neighbours, rectArea, roomAt, roomCentre, roomPath, sameFlight, solidSpans, walkRoute } from '../src';

const UP = ROOM_IDS.filter((r) => !LOWER.has(r));
const rects = UP.flatMap((id) => ROOMS[id].map((r) => ({ id, r })));

describe('floor plan', () => {
  it('fills the shell: 30 rooms, 946 m2', () => {
    expect(UP).toHaveLength(30);
    expect(rects.reduce((s, { r }) => s + rectArea(r), 0)).toBeCloseTo(946, 6);
    expect(HOUSE_SIZE.x * HOUSE_SIZE.z).toBeCloseTo(946, 6);
  });
  it('has no overlaps', () => {
    for (let i = 0; i < rects.length; i++)
      for (let j = i + 1; j < rects.length; j++) {
        const [a, b] = [rects[i]!.r, rects[j]!.r];
        const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
        const h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
        expect(w > 1e-6 && h > 1e-6, `${rects[i]!.id} / ${rects[j]!.id}`).toBe(false);
      }
  });
  it('reaches every room from the entry without going outside', () => {
    for (const id of UP) expect(roomPath('entry', id), id).not.toBeNull();
  });
});

describe('stairs', () => {
  it('lead to the gym by the nearer flight, and back up', () => {
    for (const [from, x] of [['corridor_w', 12.1], ['main_kitchen', 21.4]] as const) {
      const way = walkRoute(from, 'gym'), at = way.findIndex((p) => p.room === 'gym');
      expect(at).toBeGreaterThan(0); expect(Math.abs(way[at]!.x - x)).toBeLessThan(0.3);
      expect(sameFlight(way[at - 1]!, way[at]!)).toBe(true);
      expect(walkRoute('gym', from).at(-1)!.room).toBe(from);
    }
  });
  it('change level at the same height above the steps, and never twice in a row', () => {
    for (const f of FLIGHTS) for (let u = 0.05; u < 2.6; u += 0.05) {
      const p = f.along === 'x' ? { x: f.house[0] + u, z: f.house[1] + 0.6 } : { x: f.house[0] + 0.6, z: f.house[1] + u }, to = changeLevel(p);
      if (!to) continue;
      expect(changeLevel(to)).toBeNull(); expect(moveAllowed(p, to, 0.1)).toBe(true);
      expect(floorY(p.x, p.z) - floorY(to.x, to.z)).toBeCloseTo(-SLOPE * (f.along === 'x' ? 2.65 : 3.5));
    }
    expect(moveAllowed({ x: 20, z: 10 }, { x: 20, z: 56 }, 0.1)).toBe(false);
  });
});

describe('walls', () => {
  it('puts every door in exactly one wall, between the rooms it names', () => {
    for (const d of DOORS) {
      const hits = WALLS.filter((w) => w.doors.includes(d));
      expect(hits, d.id).toHaveLength(1);
      expect(new Set([hits[0]!.neg, hits[0]!.pos]), d.id).toEqual(new Set([d.a, d.b]));
      expect(d.centre - d.width / 2).toBeGreaterThanOrEqual(hits[0]!.from);
      expect(d.centre + d.width / 2).toBeLessThanOrEqual(hits[0]!.to);
    }
  });
  it('leaves no wall inside a room that is one space', () => {
    for (const w of WALLS) expect(w.neg).not.toBe(w.pos);
  });
  it('keeps solid spans out of door openings', () => {
    for (const w of WALLS) for (const [a, b] of solidSpans(w)) for (const d of w.doors)
      expect(b <= d.centre - d.width / 2 + 1e-6 || a >= d.centre + d.width / 2 - 1e-6).toBe(true);
  });
});

describe('walking', () => {
  it('routes through doors, and each waypoint lies in the room it names', () => {
    for (const id of ROOM_IDS) for (const p of walkRoute('entry', id)) expect(roomAt(p.x, p.z), `${id}: ${p.x},${p.z}`).toBe(p.room);
  });
  it('has a centre inside each room', () => {
    for (const id of ROOM_IDS) { const [x, z] = roomCentre(id); expect(roomAt(x, z)).toBe(id); }
  });
  it('gives every room a neighbour', () => {
    for (const id of UP) expect(neighbours(id).length, id).toBeGreaterThan(0);
  });
});
