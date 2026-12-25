import { ROOM_INFO, findPath, freeNear, roomAt, type Point } from '@s2t/shared';
import { sfx } from '../sound/make';
import { play } from '../sound/out';
import { get, set, tell, type Goal } from '../store';
import { live } from '../world';

/** The way to the place somebody picked on the map. `path` begins with the next corner. */
export const guide = { path: [] as Point[], /** Metres still to walk. */ left: 0, /** Where to turn, in radians to the left of where I look. */ turn: 0 };
const JUMP = 15; // two corners this far apart belong to the stairs, where one level becomes the other
let from: Point = { x: 0, z: 0 }, aim: Point = { x: 0, z: 0 }, asked = 0;

export const placeName = (x: number, z: number): string => { const r = roomAt(x, z); return r ? ROOM_INFO[r].name : 'Garden'; };
const afresh = () => { guide.path = []; guide.left = 0; asked = 0; };
/** `keep` leaves the chosen beginning of the way as it is. */
export function setGoal(goal: Goal | null, keep = false): void { afresh(); set((s) => ({ goal, start: keep && goal ? s.start : null })); }
/** The way may begin somewhere else. Then the arrows lead there first. */
export function setStart(start: Goal | null): void { afresh(); set({ start }); }
/** Straight stretches, cut where the stairs take one level into the other, and how many metres they are together. */
export function stretches(way: Point[]): { lines: Point[][]; metres: number } {
  const lines: Point[][] = [[]]; let metres = 0;
  way.forEach((p, i) => { const d = i ? far(way[i - 1]!, p) : 0; if (d >= JUMP) lines.push([]); else metres += d; lines.at(-1)!.push(p); });
  return { lines, metres };
}
/** A pin where somebody pointed, or the nearest place to stand. */
export function pin(x: number, z: number): boolean { if (!roomAt(x, z)) return false; const p = freeNear({ x, z }); setGoal({ ...p, name: placeName(p.x, p.z) }, true); return true; }

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
function offPath(p: Point): number {
  const to = guide.path[0]!, l = far(from, to);
  if (l < 0.01 || l > JUMP) return Math.min(far(p, to), far(p, from));
  const u = Math.min(1, Math.max(0, ((p.x - from.x) * (to.x - from.x) + (p.z - from.z) * (to.z - from.z)) / (l * l)));
  return far(p, { x: from.x + (to.x - from.x) * u, z: from.z + (to.z - from.z) * u });
}
/** Keeps the way up to date. Called every frame, and does next to nothing in most of them. */
export function follow(now: number): void {
  const { goal, start, panel } = get(), me = live.me;
  if (!goal) return;
  if (start && !panel && placeName(me.x, me.z) === start.name) { setStart(null); tell(`This is ${start.name}. Now follow the arrows to ${goal.name}.`); return; }
  const to = start ?? (goal.partner ? live.partner : goal);
  if (!to) { setGoal(null); return; }
  if (live.seat.me || live.pair) return;
  while (guide.path.length > 1 && (far(me, guide.path[0]!) < 0.45 || far(me, guide.path[1]!) < 1)) from = guide.path.shift()!;
  if ((!guide.path.length || offPath(me) > 1.1 || far(aim, to) > 1) && now - asked > 400) {
    asked = now; aim = { x: to.x, z: to.z }; from = { x: me.x, z: me.z }; guide.path = findPath(me, to, true);
    if (!guide.path.length) { setGoal(null); tell('There is no way there from here.'); return; }
  }
  if (!guide.path.length) return;
  let left = 0, at: Point = me, ahead: Point | null = null;
  for (const p of guide.path) { const d = far(at, p); if (d < JUMP) { if (!ahead && left + d > 1.6) { const k = d ? Math.max(0, 1.6 - left) / d : 0; ahead = { x: at.x + (p.x - at.x) * k, z: at.z + (p.z - at.z) * k }; } left += d; } at = p; }
  ahead ??= at;
  guide.left = left;
  const off = Math.atan2(ahead.x - me.x, ahead.z - me.z) - me.look; guide.turn = Math.atan2(Math.sin(off), Math.cos(off));
  if (!start && left < (goal.partner ? 1.5 : 0.8)) { setGoal(null); play(sfx('arrive'), { gain: 0.12 }); tell(goal.partner ? `You found ${goal.name}.` : `You are there: ${goal.name}.`); }
}
