import { describe, expect, it } from 'vitest';
import { DOINGS, DOORS, ITEMS, OBJECTS, OPEN_ROOMS, PAIRS, REACH, STOVE, ROOMS, ROOM_IDS, SOLID_OBJECTS, VERBS, WALLS, WINDOWS, aimSpot, findPath, footprint, isFree, itemById, misplaced, objectById, reach, roomAt, spotOf, standingPlace, toHouse } from '../src';

const unique = (ids: string[]) => expect(new Set(ids).size).toBe(ids.length);

describe('objects', () => {
  it('have unique names, known verbs, and stand inside their room', () => {
    unique(OBJECTS.map((o) => o.id));
    for (const o of OBJECTS) {
      for (const v of o.verbs) expect.soft(VERBS[v], `${o.id} ${v}`).toBeDefined();
      const f = footprint(o);
      const inside = ROOMS[o.room].some((r) => f.x0 >= r[0] + 0.05 && f.x1 <= r[2] - 0.05 && f.z0 >= r[1] + 0.05 && f.z1 <= r[3] - 0.05);
      expect.soft(inside, `${o.id} sticks out of ${o.room}: ${JSON.stringify(f)}`).toBe(true);
    }
  });
  it('do not stand inside each other', () => {
    for (const [i, a] of SOLID_OBJECTS.entries()) for (const b of SOLID_OBJECTS.slice(i + 1)) {
      const [f, g] = [footprint(a), footprint(b)];
      const over = Math.min(Math.min(f.x1, g.x1) - Math.max(f.x0, g.x0), Math.min(f.z1, g.z1) - Math.max(f.z0, g.z0));
      const chairs = [a, b].some((o) => o.model.kind === 'chair') && [a, b].some((o) => ['table', 'desk'].includes(o.model.kind)); // chairs tuck in
      expect.soft(over, `${a.id} / ${b.id}`).toBeLessThan(chairs ? 0.15 : 0.011);
    }
  });
  it('leave every doorway clear', () => {
    for (const d of DOORS) for (const s of [-0.75, -0.4, 0.4, 0.75])
      expect.soft(isFree(d.axis === 'x' ? { x: d.wall + s, z: d.centre } : { x: d.centre, z: d.wall + s }), `${d.id} ${s}`).toBe(true);
  });
  it('do not cover a window', () => {
    for (const w of WINDOWS) for (const o of SOLID_OBJECTS.filter((x) => x.room === w.room)) {
      const f = footprint(o), across = w.axis === 'x' ? [f.z0, f.z1] : [f.x0, f.x1], near = w.axis === 'x' ? Math.min(Math.abs(f.x0 - w.wall), Math.abs(f.x1 - w.wall)) : Math.min(Math.abs(f.z0 - w.wall), Math.abs(f.z1 - w.wall));
      const covers = near < 0.4 && Math.min(across[1]!, w.centre + w.width / 2) - Math.max(across[0]!, w.centre - w.width / 2) > 0.05 && f.height > w.sill + 0.12;
      expect.soft(covers, `${o.id} covers a window of ${w.room}`).toBe(false);
    }
  });
  it('can each be walked up to, with room to stand at every standing place', () => {
    const from = standingPlace('entry');
    for (const o of SOLID_OBJECTS.filter((x) => x.verbs.length || x.doings || x.power)) {
      const end = findPath(from, { x: o.at[0], z: o.at[2] }).at(-1);
      expect.soft(end && reach(o, end.x, end.z), o.id).toBeLessThan(REACH);
      for (const a of o.anchors.filter((x) => x.pose === 'stand' && !x.inside)) { const p = toHouse(o, a.at); expect.soft(isFree({ x: p[0], z: p[2] }), `${o.id}/${a.id}`).toBe(true); }
    }
  });
  it('have a place for whoever does something there, and two for every version for two', () => {
    for (const o of OBJECTS) for (const id of o.doings ?? []) {
      expect.soft(o.anchors.length, `${o.id} ${id}`).toBeGreaterThan(0);
      if ('together' in DOINGS[id] && id !== 'brush_teeth') expect.soft(o.anchors.length, `${o.id} ${id} for two`).toBeGreaterThan(1);
    }
    const used = new Set(OBJECTS.flatMap((o) => o.doings ?? []));
    expect.soft(Object.keys(DOINGS).filter((id) => id !== 'stroke' && !used.has(id as never)), 'doings nobody can reach').toEqual([]);
  });
  it('give every indoor room a light switch', () => {
    expect(ROOM_IDS.filter((r) => !OPEN_ROOMS.has(r) && !objectById(`light_${r}`))).toEqual([]);
  });
  it('turn local places the right way', () => {
    const bed = spotOf('main_bed/left')!; // the feet point west, so the sides of the bed lie along z
    expect(bed.at[0]).toBeCloseTo(6.79); expect.soft(bed.at[2]).toBeCloseTo(8.16);
    expect(spotOf('main_bed/nowhere')).toBeNull(); expect.soft(roomAt(bed.at[0], bed.at[2])).toBe('main_bedroom');
  });
});

describe('content', () => {
  it('hangs what hangs on the face of a wall, not inside it or in the air', () => {
    for (const o of OBJECTS.filter((x) => ['picture', 'clock', 'towel_rail', 'utensils', 'hooks', 'scoreboard', 'film_screen', 'whiteboard', 'mirror'].includes(x.model.kind))) {
      const axis = Math.abs(Math.sin(o.yaw)) > 0.5 ? 'x' : 'z', at = axis === 'x' ? o.at[0] : o.at[2], along = axis === 'x' ? o.at[2] : o.at[0];
      const gaps = WALLS.filter((w) => w.axis === axis && w.kind !== 'railing' && along > w.from && along < w.to).map((w) => Math.abs(w.at - at) - w.thickness / 2 - o.model.size[2] / 2);
      const gap = gaps.sort((a, b) => Math.abs(a) - Math.abs(b))[0]!;
      expect.soft(gap, `${o.id} is ${(gap * 100).toFixed(1)} cm off its wall`).toBeGreaterThan(-0.021); expect.soft(gap, o.id).toBeLessThan(0.08);
    }
  });
  it('has at least 80 things in the shop, some to stand and some to hang', () => { expect(ITEMS.length).toBeGreaterThanOrEqual(80); expect(new Set(ITEMS.map((i) => i.stands)).size).toBe(4); });
  it('has unique items with sensible prices', () => { unique(ITEMS.map((i) => i.id)); for (const i of ITEMS) expect.soft(i.price).toBeGreaterThan(0); });
  it('gives each paired action a gentle question', () => { for (const [id, p] of Object.entries(PAIRS)) { expect(p.id).toBe(id); expect.soft(p.ask).toContain('{name}'); } });
  it('has recipes for two', () => { for (const r of STOVE) expect.soft(new Set(r.steps.map((s) => s.role))).toEqual(new Set(['chop', 'stir'])); });
});

describe('placing what you bought', () => {
  const chair = itemById('armchair')!, print = itemById('sea_print')!, rug = itemById('small_rug')!;
  it('finds a free floor in front of you, on the grid, and refuses doors, furniture and other rooms', () => {
    const s = aimSpot(chair, { x: 20, z: 5.6 }, 0.4)!;
    expect((s.x / 0.25) % 1).toBe(0); expect(roomAt(s.x, s.z)).toBe('living_room');
    expect(misplaced(chair, { x: 25.75, y: 0, z: 10, yaw: 0 }, [])).toBeNull();
    expect(misplaced(chair, { x: 25.75, y: 0, z: 10, yaw: 0 }, [{ item: chair, spot: { x: 26, y: 0, z: 10, yaw: 0 } }])).toBe('taken');
    expect(misplaced(chair, { x: 21, y: 0, z: 9.25, yaw: 0 }, []), 'on the coffee table').toBe('taken');
    expect(misplaced(rug, { x: 21, y: 0, z: 9.25, yaw: 0 }, []), 'a rug goes under it').toBeNull();
    const d = DOORS.find((x) => x.a === 'living_room' || x.b === 'living_room')!;
    expect(misplaced(chair, d.axis === 'x' ? { x: d.wall + 0.75, y: 0, z: d.centre, yaw: 0 } : { x: d.centre, y: 0, z: d.wall + 0.75, yaw: 0 }, [])).not.toBeNull();
    expect(misplaced(chair, { x: 80, y: 0, z: 9, yaw: 0 }, [])).toBe('nowhere');
  });
  it('hangs pictures on walls, at eye height, away from doors and windows', () => {
    let hung = 0;
    for (const room of ROOM_IDS) { const p = standingPlace(room); for (let a = 0; a < 6.28; a += 0.2) { const s = aimSpot(print, p, a); if (s && !misplaced(print, s, [])) { hung++; expect(s.y).toBe(1.6); expect(roomAt(s.x, s.z)).toBe(room); } } }
    expect(hung).toBeGreaterThan(60);
  });
});
