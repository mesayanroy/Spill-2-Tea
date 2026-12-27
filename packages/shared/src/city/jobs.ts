import { CITIES, CITY_IDS, type CityId } from './cities';
import type { PlaceKind } from './kinds';
import type { ModelId } from './own';
import { unitsNear } from './outside';
import { YAW, type Plan, type Unit } from './plan';
import { roadRoute } from './routes';
import { FLIGHT } from './travel';

type P = { x: number; z: number };
export type OutJobId = 'courier' | 'taxi' | 'bus' | 'guide' | 'pilot';
export type Exam = { q: string; answers: readonly string[] };
export type OutJob = { name: string; line: string; /** Where a shift begins. */ at: PlaceKind | 'airport'; where: string; stops: number; /** How far apart they are, in metres. */ legs: readonly [number, number]; lent: ModelId | null; /** Coins for each stop, and for each kilometre between them. */ stop: number; km: number; words: string };
/** Work out in the city. `words` are what one may search for besides the name. */
export const OUT_JOBS: Record<OutJobId, OutJob> = {
  courier: { name: 'Courier', line: 'Four parcels on a lent scooter', at: 'post', where: 'A post office', stops: 4, legs: [120, 420], lent: 'work_scooter', stop: 28, km: 25, words: 'post parcel delivery scooter bike drive' },
  taxi: { name: 'Taxi driver', line: 'Three guests, each from door to door', at: 'station', where: 'The coach station', stops: 6, legs: [140, 620], lent: 'work_taxi', stop: 20, km: 45, words: 'cab car drive passengers' },
  bus: { name: 'Bus driver', line: 'One round with the big city bus', at: 'station', where: 'The coach station', stops: 5, legs: [220, 480], lent: 'work_bus', stop: 34, km: 40, words: 'drive passengers coach station' },
  guide: { name: 'City guide', line: 'Show visitors the great sights, and know what to say', at: 'property', where: 'A property office, where the visitors meet', stops: 0, legs: [0, 9999], lent: null, stop: 70, km: 20, words: 'tour sights landmarks walk talk travel' },
  pilot: { name: 'Pilot', line: 'Fly the evening plane to another city', at: 'airport', where: 'The airport, at the ticket desk', stops: 0, legs: [0, 0], lent: null, stop: 45, km: 0, words: 'plane flight airport captain fly aeroplane' },
};
export const OUT_JOB_IDS = Object.keys(OUT_JOBS) as OutJobId[];
export const isOutJob = (id: string): id is OutJobId => Object.hasOwn(OUT_JOBS, id);
/** Shifts with pay in one day, for each of the two. */
export const SHIFTS_PER_DAY = 5;
export const findJobs = (words: string): OutJobId[] => { const w = words.toLowerCase().split(/\s+/).filter(Boolean); return OUT_JOB_IDS.filter((id) => { const j = OUT_JOBS[id], all = `${j.name} ${j.line} ${j.words} ${j.where}`.toLowerCase(); return w.every((x) => all.includes(x)); }); };

/** Asked of whoever wants to fly. Four of five are enough, and one may try again at once. The right answers stay on the server. */
export const EXAM: readonly Exam[] = [
  { q: 'What comes before the plane is pushed back?', answers: ['The doors are closed', 'The wheels come up', 'The lamps go off'] },
  { q: 'Into which wind does one take off?', answers: ['The wind from behind', 'The wind from ahead', 'It makes no difference'] },
  { q: 'When do the wheels come up?', answers: ['While still on the runway', 'Over the clouds', 'Once the plane is climbing'] },
  { q: 'What slows the plane after landing?', answers: ['Brakes and reverse thrust', 'The rudder', 'Opening a door'] },
  { q: 'A thunderstorm stands on the way. What do you do?', answers: ['Fly through it quickly', 'Fly around it', 'Fly below it'] },
];
export const EXAM_NEEDS = 4;

/** What the pilot does, and at which second of the flight. */
export const PILOT_ACTS: readonly { at: number; label: string }[] = [
  { at: FLIGHT.push + 1, label: 'Release the brakes' }, { at: FLIGHT.roll, label: 'Throttles forward' }, { at: FLIGHT.lift - 1.5, label: 'Raise the nose' }, { at: FLIGHT.lift + 5, label: 'Wheels up' }, { at: FLIGHT.out + 9, label: 'Wheels down' }, { at: FLIGHT.touch + 0.5, label: 'Brakes and reverse thrust' },
];
/** Seconds one has for each, before and after its moment. */
export const ACT_TIME = { early: 1.5, late: 4 } as const;

export type Stop = P & { name: string; /** What one does there. */ line: string; ask?: Exam };
/** A shift under way, as both of the two see it. */
export type Shift = { id: string; job: OutJobId; by: string; city: CityId; stops: Stop[]; i: number; /** Coins earned so far. */ pay: number; /** The vehicle lent for it. */ car: string; began: number; /** The things a pilot has done in time. */ acts?: number[] };
/** How near one has to come to a stop, and the slowest that counts as having stopped. */
export const STOP = { reach: 17, slow: 1.6 } as const;

/** The stops of a round. `roll` gives even numbers from 0 to 1. */
export function round(plan: Plan, job: OutJobId, from: P, roll: () => number): Stop[] {
  const j = OUT_JOBS[job], out: Stop[] = [];
  if (job === 'guide') { // the right answer is its own line, among those of two others
    const others = CITY_IDS.flatMap((c) => CITIES[c].landmarks).filter((l) => !plan.marks.some((m) => m.kind === l.kind || m.line === l.line));
    return plan.marks.map((m) => { const wrong = [0, 1].map((k) => others[Math.floor(roll() * others.length * 0.5 + k * others.length * 0.5)]!.line), answers = [m.line, ...wrong].map((a) => ({ a, r: roll() })).sort((a, b) => a.r - b.r).map((q) => q.a); return { x: m.view.x, z: m.view.z, name: m.name, line: 'Tell the visitors about it', ask: { q: `What do you say about ${m.name}?`, answers } }; });
  }
  let at = from; const seen = new Set<string>();
  for (let k = 0; k < j.stops; k++) {
    const u = near(plan, at, j.legs, seen, roll); if (!u) break; seen.add(u.id); at = u.door;
    const line = job === 'courier' ? 'Hand over the parcel' : job === 'bus' ? 'Let people on and off' : k % 2 ? 'Your guest gets out here' : 'A guest is waiting';
    out.push({ x: u.door.x + Math.sin(YAW[u.front]) * 1.5, z: u.door.z + Math.cos(YAW[u.front]) * 1.5, name: u.name, line });
  }
  return out;
}
function near(plan: Plan, at: P, [least, most]: readonly [number, number], seen: Set<string>, roll: () => number): Unit | null {
  for (let n = 0; n < 40; n++) {
    const a = roll() * Math.PI * 2, d = least + (most - least) * roll(), p = { x: at.x + Math.sin(a) * d, z: at.z + Math.cos(a) * d }; if (Math.abs(p.x) > plan.city.half - 120 || Math.abs(p.z) > plan.city.half - 120) continue;
    const u = unitsNear(plan, p, 40).find((q) => !seen.has(q.id)); if (u && Math.hypot(u.door.x - at.x, u.door.z - at.z) > least * 0.7 && roadRoute(plan, at, u.door).length < most * 2.4) return u;
  }
  return null;
}
/** Coins for reaching one stop. */
export const stopPay = (job: OutJobId, metres: number, right = true): number => Math.round((OUT_JOBS[job].stop + (OUT_JOBS[job].km * Math.min(metres, 3000)) / 1000) * (right ? 1 : 0.4));
/** The base for a flight. Each thing done in time adds the pay of a stop. */
export const FLIGHT_PAY = 130;
