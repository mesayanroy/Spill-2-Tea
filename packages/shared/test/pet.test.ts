import { describe, expect, it } from 'vitest';
import { LEVELS_OF_TRUST, obeys, parse, petThrough, suggest, type Parsed } from '../src';

const good = (p: Parsed) => { if (!p.ok) throw new Error(p.say); return p; };
const said = (t: string) => { const p = parse(t); if (p.ok) throw new Error(`understood ${t}`); return p.say; };

describe('talking to the pet', () => {
  it('understands every example at the trust it promises', () => {
    for (const l of LEVELS_OF_TRUST) for (const e of l.examples) expect(good(parse(e)).needs, e).toBe(l.trust);
  });
  it('reads steps, counts, events and hours', () => {
    expect(good(parse('Go balcony, then sit!')).program.steps).toEqual([{ do: 'go', room: 'balcony_e', times: 1 }, { do: 'sit', times: 1 }]);
    expect(good(parse('dance x3')).program.steps).toEqual([{ do: 'dance', times: 3 }]);
    expect(good(parse('when partner enters then greet')).program).toEqual({ when: 'partner enters', steps: [{ do: 'greet', times: 1 }] });
    expect(good(parse('every 8 hours eat')).program).toEqual({ everyHours: 8, steps: [{ do: 'eat', times: 1 }] });
    expect(good(parse('go to the living room')).program.steps[0]).toMatchObject({ room: 'living_room' });
  });
  it('explains kindly what is missing', () => {
    expect(said('go')).toBe('I know `go`, but where? Try `go kitchen`');
    expect(said('go kichen')).toContain('Did you mean `go kitchen`?');
    expect(said('dnace')).toContain('Did you mean `dance`?');
    expect(said('sit then')).toContain('missing after `then`');
    expect(said('when it rains then sit')).toContain('partner enters');
    expect(said('every eat')).toContain('every 8h eat');
    expect(said('dance x9')).toContain('1 to 5');
    expect(said('constructor')).toContain('do not know');
    expect(said('   ')).toContain('listening');
  });
  it('suggests only what trust has opened, and every suggestion parses', () => {
    expect(suggest('f', 0)).toEqual(['follow']);
    expect(suggest('go k', 25)).toEqual(['go kitchen']);
    expect(suggest('go kitchen then s', 50)).toContain('go kitchen then sit');
    expect(suggest('when ', 50)).toEqual([]);
    for (const start of ['', 's', 'go ', 'f']) for (const s of suggest(start, 74)) expect(good(parse(s)).needs, s).toBeLessThanOrEqual(74);
  });
  it('obeys more with trust, and a cat less than a dog', () => {
    expect(obeys('dog', 0)).toBeCloseTo(0.6); expect(obeys('dog', 100)).toBe(1); expect(obeys('cat', 100)).toBeCloseTo(0.85);
  });
  it('never suffers while everybody is away', () => {
    const p = petThrough({ food: 70, play: 60, clean: 90, trust: 40 }, 24 * 30);
    expect(p).toEqual({ food: 10, play: 10, clean: 20, trust: 40 });
  });
});
