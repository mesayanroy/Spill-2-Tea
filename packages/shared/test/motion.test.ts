import { describe, expect, it } from 'vitest';
import { HOUSE_SIZE, InterpBuffer, SKYLIGHTS, WALLS, WINDOWS, roomAt, visibleRooms, type Pose, type RoomId } from '../src';

const pose = (x: number, over: Partial<Pose> = {}): Pose => ({ x, y: 0, z: 0, yaw: 0, look: 0, pitch: 0, speed: 1, ...over });

describe('interpolation', () => {
  it('moves evenly despite jittery arrival', () => {
    const b = new InterpBuffer(120);
    for (let i = 0; i < 30; i++) b.push(pose(i * 0.1), i * 66, 5000 + i * 66 + (i % 3) * 20);
    let prev = b.at(5800)!.x;
    for (let now = 5816; now < 6500; now += 16) {
      const x = b.at(now)!.x;
      expect(x - prev).toBeGreaterThan(0.02);
      expect(x - prev).toBeLessThan(0.03);
      prev = x;
    }
  });
  it('catches up after a stall without jumping', () => {
    const b = new InterpBuffer(120);
    // One metre per second. Nothing arrives between 1000 and 1500, then the backlog comes at once.
    const arrivals = Array.from({ length: 60 }, (_, i) => ({ t: i * 66, at: i * 66 >= 1000 && i * 66 < 1500 ? 1500 : i * 66 }));
    let prev = 0, next = 0;
    for (let now = 0; now < 3800; now += 16) {
      while (next < arrivals.length && arrivals[next]!.at <= now) { b.push(pose(arrivals[next]!.t / 1000), arrivals[next]!.t, now); next++; }
      const x = b.at(now)!.x;
      expect(x - prev, `at ${now}`).toBeLessThan(0.0165 * 1.3);
      expect(x).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = x;
    }
    expect(prev).toBeGreaterThan(3.8 - 0.12 - 0.08); // fully caught up
  });
  it('turns the short way round', () => {
    const b = new InterpBuffer(0);
    b.push(pose(0, { yaw: 3.1 }), 0, 0); b.at(0); b.push(pose(0, { yaw: -3.1 }), 100, 100);
    expect(Math.abs(b.at(50)!.yaw)).toBeGreaterThan(3.1);
  });
  it('accepts a sender whose clock restarted', () => {
    const b = new InterpBuffer(0);
    b.push(pose(1), 90000, 0); b.at(50); b.push(pose(9), 10, 100);
    expect(b.at(200)!.x).toBe(9);
  });
});

describe('visible rooms', () => {
  const closed = () => false, open = () => true;
  it('sees the main kitchen from the entry through the opening, looking north', () => {
    expect(visibleRooms('entry', 38, 19.5, Math.PI, 0.6, closed)).toContain('main_kitchen');
  });
  it('does not see it looking away', () => {
    expect(visibleRooms('entry', 38, 19.5, 0, 0.6, closed)).toEqual(new Set(['entry']));
  });
  it('shut doors hide the room behind', () => {
    expect(visibleRooms('main_kitchen', 37, 15.6, Math.PI / 2, 0.6, closed)).not.toContain('store_room_3');
    expect(visibleRooms('main_kitchen', 37, 15.6, Math.PI / 2, 0.6, open)).toContain('store_room_3');
  });
  it('never misses a room that a sight line through open doors reaches', () => {
    // March rays through the plan and compare: every room entered must be in the set.
    const pts: [RoomId, number, number][] = [['entry', 38, 19.5], ['living_room', 24, 8], ['passage_nw', 5, 4], ['studio', 35, 10], ['stairs_e', 29, 13]];
    for (const [room, x, z] of pts) for (let yaw = 0; yaw < 6.28; yaw += 0.35) {
      const vis = visibleRooms(room, x, z, yaw, 0.6, open);
      for (let a = -0.59; a <= 0.59; a += 0.04) {
        const dir = [Math.sin(yaw + a), Math.cos(yaw + a)] as const;
        let cur: string = room;
        for (let s = 0.02; s < 40; s += 0.02) {
          const [px, pz] = [x + dir[0] * s, z + dir[1] * s];
          const next = roomAt(px, pz) ?? 'OUT';
          if (next === cur) continue;
          const w = WALLS.find((q) => (q.neg === cur && q.pos === next || q.pos === cur && q.neg === next)
            && Math.abs((q.axis === 'x' ? px : pz) - q.at) < 0.03 && (q.axis === 'x' ? pz : px) >= q.from && (q.axis === 'x' ? pz : px) <= q.to);
          const c = w?.axis === 'x' ? pz : px;
          if (!w?.doors.some((d) => Math.abs(d.centre - c) < d.width / 2 - 0.03) || next === 'OUT') break;
          expect(vis, `${room} yaw ${yaw.toFixed(2)} -> ${next}`).toContain(next);
          cur = next;
        }
      }
    }
  });
});

describe('openings', () => {
  it('puts every window in an outer wall of its room, clear of doors and other windows', () => {
    for (const w of WINDOWS) {
      const [a, b] = [w.centre - w.width / 2, w.centre + w.width / 2];
      const wall = WALLS.find((s) => s.axis === w.axis && s.at === w.wall && (s.neg === w.room || s.pos === w.room) && s.from + 0.1 < a && s.to - 0.1 > b);
      expect(wall?.kind, `${w.room} ${w.centre}`).toBe('outer');
      for (const d of wall!.doors) expect(b < d.centre - d.width / 2 - 0.1 || a > d.centre + d.width / 2 + 0.1).toBe(true);
      for (const o of WINDOWS) if (o !== w && o.axis === w.axis && o.wall === w.wall) expect(Math.abs(o.centre - w.centre)).toBeGreaterThan((o.width + w.width) / 2 + 0.2);
    }
  });
  it('keeps skylights inside their room', () => {
    for (const [room, rs] of Object.entries(SKYLIGHTS)) for (const r of rs!) {
      expect(roomAt(r[0] - 0.2, r[1] - 0.2)).toBe(room); expect(roomAt(r[2] + 0.2, r[3] + 0.2)).toBe(room);
    }
    expect(HOUSE_SIZE.x).toBe(44);
  });
});
