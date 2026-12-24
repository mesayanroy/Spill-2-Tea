import { describe, expect, it } from 'vitest';
import { DOINGS, DOORS, ITEMS, OBJECTS, OPEN_ROOMS, PAIRS, RECIPES, REACH, ROOMS, ROOM_IDS, SOLID_OBJECTS, VERBS, WINDOWS, findPath, footprint, isFree, objectById, reach, roomAt, spotOf, standingPlace, toHouse } from '../src';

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
  it('has unique items with sensible prices', () => { unique(ITEMS.map((i) => i.id)); for (const i of ITEMS) expect.soft(i.price).toBeGreaterThan(0); });
  it('gives each paired action a gentle question', () => { for (const [id, p] of Object.entries(PAIRS)) { expect(p.id).toBe(id); expect.soft(p.ask).toContain('{name}'); } });
  it('has recipes for two', () => { for (const r of RECIPES) expect.soft(new Set(r.steps.map((s) => s.role))).toEqual(new Set(['chop', 'stir'])); });
});
