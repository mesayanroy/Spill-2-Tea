import { DOORS, HOUSE_SIZE, OPEN_ROOMS, ROOMS, ROOM_IDS, WALL_IN, WALL_OUT, type Axis, type Door, type RoomId } from './plan';

/** A stretch of wall with the same room on each side for its whole length. */
export type WallSegment = {
  id: string;
  axis: Axis;
  /** Constant coordinate of the wall centre line. */
  at: number;
  from: number;
  to: number;
  /** Room on the lower-coordinate side, and on the higher one. */
  neg: RoomId | 'OUT';
  pos: RoomId | 'OUT';
  thickness: number;
  kind: 'inner' | 'outer' | 'railing';
  doors: Door[];
};

const EPS = 1e-6;

type Edge = { from: number; to: number; room: RoomId };

function classify(neg: RoomId | 'OUT', pos: RoomId | 'OUT'): WallSegment['kind'] {
  const openN = neg !== 'OUT' && OPEN_ROOMS.has(neg);
  const openP = pos !== 'OUT' && OPEN_ROOMS.has(pos);
  if ((openN && pos === 'OUT') || (openP && neg === 'OUT')) return 'railing';
  if (neg === 'OUT' || pos === 'OUT' || openN || openP) return 'outer';
  return 'inner';
}

export function buildWalls(): WallSegment[] {
  const out: WallSegment[] = [];
  for (const axis of ['x', 'z'] as const) {
    const lines = new Map<number, { neg: Edge[]; pos: Edge[] }>();
    const line = (v: number) => {
      const key = Math.round(v * 1000) / 1000;
      let l = lines.get(key);
      if (!l) lines.set(key, (l = { neg: [], pos: [] }));
      return l;
    };
    const lo = axis === 'x' ? 0 : 1;
    for (const room of ROOM_IDS)
      for (const r of ROOMS[room]) {
        const from = r[1 - lo]!, to = r[3 - lo]!;
        line(r[lo + 2]!).neg.push({ from, to, room }); // the room lies below this line
        line(r[lo]!).pos.push({ from, to, room });
      }
    for (const [at, l] of lines) {
      const cuts = [...new Set([...l.neg, ...l.pos].flatMap((e) => [e.from, e.to]))].sort((a, b) => a - b);
      const owner = (edges: Edge[], m: number): RoomId | 'OUT' => edges.find((e) => e.from < m && m < e.to)?.room ?? 'OUT';
      let last: WallSegment | null = null;
      for (let i = 0; i + 1 < cuts.length; i++) {
        const from = cuts[i]!, to = cuts[i + 1]!, m = (from + to) / 2;
        const neg = owner(l.neg, m), pos = owner(l.pos, m);
        if (neg === pos) { last = null; continue; } // inside one room, or outside
        if (last && last.neg === neg && last.pos === pos && Math.abs(last.to - from) < EPS) { last.to = to; continue; }
        const kind = classify(neg, pos);
        last = { id: '', axis, at, from, to, neg, pos, kind, thickness: kind === 'inner' ? WALL_IN : kind === 'outer' ? WALL_OUT : 0.06, doors: [] };
        out.push(last);
      }
    }
  }
  for (const w of out) {
    w.id = `${w.axis}${w.at}_${w.from}-${w.to}`;
    w.doors = DOORS.filter((d) => d.axis === w.axis && Math.abs(d.wall - w.at) < EPS && d.centre > w.from && d.centre < w.to)
      .sort((p, q) => p.centre - q.centre);
  }
  return out;
}

export const WALLS: readonly WallSegment[] = buildWalls();

/** Solid stretches of a wall at floor level, after its doors are cut out. */
export function solidSpans(w: WallSegment): [number, number][] {
  const spans: [number, number][] = [];
  let c = w.from;
  for (const d of w.doors) {
    if (d.centre - d.width / 2 - c > EPS) spans.push([c, d.centre - d.width / 2]);
    c = d.centre + d.width / 2;
  }
  if (w.to - c > EPS) spans.push([c, w.to]);
  return spans;
}

export const isShellEdge = (w: WallSegment): boolean =>
  w.at === 0 || w.at === (w.axis === 'x' ? HOUSE_SIZE.x : HOUSE_SIZE.z);
