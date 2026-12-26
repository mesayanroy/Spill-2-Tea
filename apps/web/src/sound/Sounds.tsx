import { BALL, OBJECTS, PLAYING, ROOM_INFO, SCORES, SETS, SET_IDS, footprint, objectById, roomAt, stationOf, type RoomId, type SetId } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { ballAt, flight, juggling } from '../play/play';
import { get } from '../store';
import { live } from '../world';
import { Band, keepTime } from './band';
import { footstep, sfx, type Ground } from './make';
import { audio, house, listen, play, sounding, type Spot } from './out';

const SOFT = OBJECTS.filter((o) => o.model.kind === 'rug' || o.model.kind === 'mats' || o.model.kind === 'turf').map((o) => ({ f: footprint(o), on: (o.model.kind === 'turf' ? 'grass' : 'rug') as Ground }));
const STONE = new Set(['marble_01', 'terrazzo', 'painted_plaster_wall']);
export function groundAt(x: number, z: number): Ground {
  const room = roomAt(x, z), s = SOFT.find(({ f }) => x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1);
  if (s) return s.on;
  return !room ? 'grass' : room === 'gym' ? 'rubber' : STONE.has(ROOM_INFO[room].floor) ? 'stone' : 'wood';
}
/** How much of the house is between me and a room: nothing, an open door or walls. */
const between = (room: RoomId | null): number => (room === live.room ? 0 : room && live.visible.has(room) ? 0.4 : 0.85);

/** Hears feet from the way they move, so that every gait, and a dance too, has its own steps. */
class Feet {
  private was = { L: { top: 0, low: 1, down: true }, R: { top: 0, low: 1, down: true } };
  private n = 0;
  private air = false;
  constructor(private who: 'me' | 'partner') {}
  update() {
    const body = live.body[this.who], p = this.who === 'me' ? live.me : live.partner;
    if (!body?.root.visible || !p) return;
    const seat = live.seat[this.who], at = body.root.position, up = body.air > 0.02;
    if (this.air !== up) { this.air = up; if (!up) this.sound(at, true, 1); }
    for (const side of ['L', 'R'] as const) {
      const y = body.rig.at(`Bip01 ${side} Foot`).y - at.y, f = this.was[side];
      if (up) { f.top = 0; f.down = true; continue; }
      if (f.down) { f.low = Math.min(f.low, y); if (y > f.low + 0.045) { f.down = false; f.top = y; } }
      else { f.top = Math.max(f.top, y); if (y < Math.max(body.rig.ankle + 0.03, f.top - (f.top - f.low) * 0.82)) { f.down = true; f.low = y; if (f.top - y > 0.03 && (!seat || live.busy[this.who])) this.sound(at, false, Math.min(1, 0.45 + Math.abs(p.speed) * 0.2)); } }
    }
  }
  private sound(at: Spot, land: boolean, hard: number) {
    const on = groundAt(at.x, at.z), mine = this.who === 'me', dull = mine ? 0 : between(roomAt(at.x, at.z)), here = mine ? undefined : { x: at.x, y: at.y, z: at.z };
    this.n = (this.n + 1 + Math.floor(Math.random() * 2)) % 4;
    if (land) play(sfx('land'), { gain: mine ? 0.24 : 0.4, at: here, dull });
    play(footstep(on, this.n), { gain: (mine ? 0.13 : 0.32) * hard * (land ? 1.5 : 1), rate: 0.94 + Math.random() * 0.12, at: here, dull });
    steps[this.who]++;
  }
}
/** Counted for tests. */
export const steps = { me: 0, partner: 0, ball: 0 };

/** The ball: a foot against it, the floor, the ring, the net, the gloves. */
class BallSound {
  private y = 0; private v = 0; private shot = 0; private said = 0; private touches = 0;
  constructor(private kind: 'football' | 'basketball') {}
  update(dt: number) {
    const b = ballAt(this.kind), far = between('indoor_games'), hit = (name: Parameters<typeof sfx>[0], gain: number, at: Spot = b, rate = 1) => { steps.ball++; play(sfx(name), { gain, rate: rate * (0.97 + Math.random() * 0.06), at, dull: far }); };
    const v = dt > 0 ? (b.y - this.y) / dt : 0;
    if (!b.held && !b.touch && this.v < -0.7 && v > this.v * 0.35 && b.y < BALL[this.kind] + 0.3) hit(this.kind, Math.min(0.5, 0.07 * -this.v));
    this.y = b.y; this.v = b.held ? 0 : v;
    if (b.touch && b.touch !== this.touches) { if (this.touches) hit('touch', 0.34); this.touches = b.touch; } else if (!b.touch) this.touches = 0;
    const g = live.game, f = g && (this.kind === 'football') === (g.kind === 'penalties') ? flight() : null;
    if (!g || !f) return;
    if (this.shot !== g.shotAt && f.t >= 0) { this.shot = g.shotAt; this.said = 0; if (this.kind === 'football') hit('kick', 0.42 + 0.3 * g.power); }
    if (this.shot === g.shotAt && !this.said && f.t >= f.f.decided) {
      this.said = 1; const r = f.f.result, at = f.f.cross;
      if (r === 'post') hit('post', 0.32, at); else if (r === 'saved' || r === 'blocked') hit('glove', 0.5, at); else if (r === 'rim') hit('rim', 0.3, at); else if (r === 'bank') hit('board', 0.45, at); else if (r === 'short' || r === 'long') hit('rim', 0.18, at, 1.1);
      if (SCORES.has(r)) { play(sfx('net'), { gain: 0.42, at, dull: far, after: r === 'swish' || r === 'goal' ? 0.02 : 0.16 }); play(sfx('score'), { gain: 0.11, dull: far, after: 0.2 }); }
    }
  }
}

/** Where each set stands, and how loud it is beside the others. */
const PLACE: Record<SetId, { at: Spot; level: number }> = {
  tv: { at: { x: 21, y: 1.2, z: 11.1 }, level: 0.62 }, speaker_1: { at: { x: 21, y: 0.8, z: 11.1 }, level: 0.6 }, gramophone: { at: { x: 21.5, y: 1.2, z: 19.6 }, level: 0.66 },
};
export const bands = Object.fromEntries(SET_IDS.map((id) => [id, new Band(PLACE[id].at, id === 'gramophone' ? 3.4 : 3)])) as Record<SetId, Band>;
export const gameBand = new Band(null);
export const isOn = (set: SetId): boolean => SETS[set].with.some((id) => live.on.get(id));

/** Everything the house sounds like. Nothing here is seen. */
export function Sounds() {
  const all = useMemo(() => ({ feet: [new Feet('me'), new Feet('partner')], balls: [new BallSound('football'), new BallSound('basketball')] }), []);
  useEffect(() => {
    const t = setInterval(() => {
      const c = audio();
      if (!c || !sounding()) return;
      keepTime(c);
      const quiet = get().volume <= 0 || !!live.zone; // out in the city the house is not heard
      for (const id of SET_IDS) {
        const b = bands[id], room = objectById(id)!.room, wall = between(room), on = isOn(id) && !quiet;
        // Two rooms further on nothing is heard, so nothing is worked out either.
        const near = on && (wall < 0.5 || Math.hypot(live.me.x - PLACE[id].at.x, live.me.z - PLACE[id].at.z) < 13);
        b.play(c, near ? stationOf(id, live.tuned.get(id)).score : null);
        b.loud(c, PLACE[id].level * (1 - 0.55 * wall), wall); b.tick(c);
      }
      const ball = live.room === 'indoor_games' && (!!live.game || juggling()) && !quiet;
      gameBand.play(c, ball ? PLAYING : null); gameBand.loud(c, 0.3, 0); gameBand.tick(c);
      house()?.gain.setTargetAtTime(live.talk.partner > 0.08 || live.talk.me > 0.12 ? 0.5 : 1, c.currentTime, 0.25);
    }, 120);
    return () => { clearInterval(t); const c = audio(); if (c) { for (const b of [...Object.values(bands), gameBand]) b.play(c, null); } };
  }, []);
  useFrame((_, dt) => {
    if (!sounding()) return;
    listen(performance.now());
    for (const f of all.feet) f.update();
    if (live.visible.has('indoor_games')) for (const b of all.balls) b.update(dt);
  });
  return null;
}
