import { describe, expect, it } from 'vitest';
import { PET_START, parse, roomAt, standingPlace, type Act } from '@s2t/shared';
import { Brain, type Someone } from '../src/pet';

const steps = (t: string): Act[] => { const p = parse(t); if (!p.ok) throw new Error(p.say); return p.program.steps; };
const someone = (id: string, room: Parameters<typeof standingPlace>[0], o: Partial<Someone> = {}): Someone => ({ id, ...standingPlace(room), yaw: 0, seat: '', busy: '', low: false, ...o });
function pet(people: Someone[], o: { luck?: number } = {}) {
  let seed = 5; const done: string[] = [];
  const b = new Brain('dog', { people: () => people, needs: () => PET_START, feed: () => done.push('fed'), played: () => done.push('played'), random: () => o.luck ?? ((seed = (seed * 16807) % 2147483647) / 2147483647) });
  const pass = (s: number, until: () => boolean = () => false) => { for (let t = 0; t < s && !until(); t += 0.1) b.tick(0.1); };
  return { b, done, pass };
}
const near = (b: Brain, p: Someone) => Math.hypot(b.x - p.x, b.z - p.z);

describe('the pet', () => {
  it('comes when called and sits down in front of the caller', () => {
    const a = someone('a', 'living_room'), { b, pass } = pet([a]);
    b.obey(steps('come'), 'a'); pass(40, () => b.act === 'sit');
    expect(b.act).toBe('sit'); expect(near(b, a)).toBeLessThan(1.6);
  });
  it('does several things in order', () => {
    const { b, pass } = pet([someone('a', 'pet_room')]);
    b.obey(steps('go kitchen then sit then dance x2'), 'a');
    pass(40, () => b.act === 'sit'); expect(roomAt(b.x, b.z)).toBe('main_kitchen');
    pass(10, () => b.act === 'dance'); expect(b.act).toBe('dance');
  });
  it('brings the ball back', () => {
    const a = someone('a', 'living_room'), { b, done, pass } = pet([a]);
    b.obey(steps('fetch ball'), 'a'); pass(60, () => done.length > 0);
    expect(done).toEqual(['played']); expect(near(b, a)).toBeLessThan(1.8); expect(b.ball?.held).toBe(false);
  });
  it('follows someone down to the gym', () => {
    const a = someone('a', 'main_kitchen'), { b, pass } = pet([a]);
    b.obey(steps('follow'), 'a'); pass(20);
    Object.assign(a, standingPlace('gym')); pass(60);
    expect(roomAt(b.x, b.z)).toBe('gym'); expect(near(b, a)).toBeLessThan(2.1);
  });
  it('is sometimes puzzled, and then does nothing it was told', () => {
    const { b } = pet([someone('a', 'pet_room')], { luck: 0.99 });
    expect(b.hears(steps('sit'), 'a', 0)).toBe(false); expect(b.act).toBe('confused');
  });
  it('sits with someone who feels low, sooner or later', () => {
    const a = someone('a', 'main_bedroom', { low: true }), { b, pass } = pet([a]);
    pass(180, () => b.act === 'sit' && near(b, a) < 1.6);
    expect(near(b, a)).toBeLessThan(1.6);
  });
  it('stays on the floor for an hour of its own life, at a pace a pet can walk', () => {
    const { b } = pet([someone('a', 'studio'), someone('b', 'working_room_2')]);
    let last = { x: b.x, z: b.z }; const rooms = new Set<string | null>();
    for (let t = 0; t < 3600; t += 0.1) { b.tick(0.1); expect(Math.hypot(b.x - last.x, b.z - last.z)).toBeLessThan(0.28); last = { x: b.x, z: b.z }; rooms.add(roomAt(b.x, b.z)); }
    expect(rooms.has(null)).toBe(false); expect(rooms.size).toBeGreaterThan(2);
  });
});
