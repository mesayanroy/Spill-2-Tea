import { CITIES, CITY_IDS, type CityId } from './cities';

/** What the server saw somebody do out in the city. */
export type DeedKind = 'visit' | 'order' | 'fly' | 'coach' | 'cab' | 'auto' | 'bus' | 'drive' | 'vehicle' | 'fix' | 'fund' | 'matured' | 'shift' | 'card' | 'roof' | 'photo' | 'home';
export type Deed = { kind: DeedKind; /** Which landmark, shop, model or job. */ what?: string; /** How many metres or times. */ by?: number; /** Both were there. */ together?: boolean };
export type Step = { label: string; kind: DeedKind; what?: readonly string[]; times?: number; together?: true; /** The city it happens in, when it can be only one. */ city?: CityId };
export type Task = { id: string; title: string; line: string; pay: 100 | 200 | 300 | 1000 | 2000; steps: readonly Step[] };
export const HARDNESS: Record<Task['pay'], string> = { 100: 'Easy', 200: 'Easy', 300: 'Easy', 1000: 'A bit harder', 2000: 'Hard' };

/** What a landmark is called in a deed. */
export const markId = (city: CityId, kind: string): string => `${city}/${kind}`;
const see = (city: CityId, kind: string, together?: true): Step => ({ label: `${together ? 'Check in together' : 'Check in'} at ${CITIES[city].landmarks.find((l) => l.kind === kind)!.name}`, kind: 'visit', what: [markId(city, kind)], city, ...(together ? { together } : {}) });
const all = (city: CityId): Step[] => CITIES[city].landmarks.map((l) => see(city, l.kind));
const tour = (city: CityId, pay: 200 | 300): Task => ({ id: `see_${city}`, title: `See ${CITIES[city].name}`, line: CITIES[city].line, pay, steps: all(city) });

/** Things to do if one likes. Nobody has to: they stay open for ever and cost nothing to leave alone. */
export const TASKS_OUT: readonly Task[] = [
  { id: 'picture', title: 'The two of us', line: 'Stand side by side and ask for a photo together', pay: 100, steps: [{ label: 'Take a photo together outside', kind: 'photo' }] },
  { id: 'coffee', title: 'Two cups, one table', line: 'One orders for two', pay: 100, steps: [{ label: 'Have something at a café together', kind: 'order', what: ['cafe'], together: true }] },
  { id: 'roof', title: 'Above our own house', line: 'The stairs are in the garden', pay: 100, steps: [{ label: 'Go up to our roof', kind: 'roof' }] },
  { id: 'bus', title: 'A window seat', line: 'Red buses stop at every big crossing', pay: 100, steps: [{ label: 'Ride the city bus', kind: 'bus' }] },
  { id: 'auto', title: 'Three wheels', line: 'Call one from the phone', pay: 100, steps: [{ label: 'Ride in an auto or toto', kind: 'auto' }] },
  { id: 'card', title: 'Wish you were here', line: 'It will hang on the fridge', pay: 100, steps: [{ label: 'Send a postcard from a post office', kind: 'card' }] },
  { id: 'save', title: 'Something put by', line: 'You can take it out again at any time', pay: 100, steps: [{ label: 'Open a fixed deposit', kind: 'fix' }] },
  { id: 'fund', title: 'Let it grow', line: 'It can fall as well as rise', pay: 200, steps: [{ label: 'Put coins into a fund', kind: 'fund' }] },
  tour('kolkata', 200), tour('haridwar', 200), tour('dehradun', 200), tour('rishikesh', 300), tour('bengaluru', 300), tour('hyderabad', 300),
  { id: 'evening', title: 'Dinner and a film', line: 'The old way to spend an evening', pay: 300, steps: [{ label: 'Eat at a restaurant together', kind: 'order', what: ['restaurant'], together: true }, { label: 'See a film together', kind: 'order', what: ['cinema'], together: true }] },
  { id: 'shift', title: 'First day at work', line: 'Look for a job in the phone', pay: 300, steps: [{ label: 'Finish a shift in any job', kind: 'shift' }] },
  { id: 'wheels', title: 'Two wheels of our own', line: 'Every city has a bike showroom', pay: 300, steps: [{ label: 'Buy a bicycle, a scooter or a motorbike', kind: 'vehicle', what: ['bicycle', 'scooter', 'motorbike', 'cruiser'] }] },
  { id: 'river', title: 'Up the Ganga', line: 'Three cities, one state, and coaches between them', pay: 1000, steps: [see('haridwar', 'holy_ghat', true), see('rishikesh', 'rope_bridge', true), see('dehradun', 'clock_tower', true)] },
  { id: 'air', title: 'Heads in the clouds', line: 'Tickets are in the phone and at the airport', pay: 1000, steps: [{ label: 'Take three flights', kind: 'fly', times: 3 }] },
  { id: 'captain', title: 'This is your captain', line: 'Become a pilot at any airport', pay: 1000, steps: [{ label: 'Fly a plane as its pilot', kind: 'shift', what: ['pilot'] }] },
  { id: 'road', title: 'The long way round', line: 'In or on anything of your own', pay: 1000, steps: [{ label: 'Drive ten kilometres', kind: 'drive', times: 10_000 }] },
  { id: 'keys', title: 'A second set of keys', line: 'Buy one or rent one', pay: 1000, steps: [{ label: 'Get a flat', kind: 'home' }] },
  { id: 'patience', title: 'Patience pays', line: 'Take a fixed deposit out after its time', pay: 1000, steps: [{ label: 'Let a deposit of three days or more run to its end', kind: 'matured', what: ['three', 'week'] }] },
  { id: 'india', title: 'From the river to the lake', line: 'Every landmark in all six cities', pay: 2000, steps: CITY_IDS.flatMap(all) },
  { id: 'fleet', title: 'A garage to be proud of', line: 'There is room for ten', pay: 2000, steps: [{ label: 'Buy a car', kind: 'vehicle', what: ['hatch', 'sedan', 'suv', 'van'] }, { label: 'Buy two of the bikes', kind: 'vehicle', what: ['bicycle', 'scooter', 'motorbike', 'cruiser'], times: 2 }] },
  { id: 'work', title: 'Twelve shifts', line: 'In any jobs, by either of you', pay: 2000, steps: [{ label: 'Finish twelve shifts', kind: 'shift', times: 12 }] },
  { id: 'miles', title: 'Fifty kilometres', line: 'Pack something to drink', pay: 2000, steps: [{ label: 'Drive fifty kilometres', kind: 'drive', times: 50_000 }] },
];
export const taskById = (id: string): Task | undefined => TASKS_OUT.find((t) => t.id === id);
/** How far each step has come, or null when this deed changes nothing for the task. */
export function advance(task: Task, seen: readonly number[], deed: Deed): number[] | null {
  let moved = false;
  const next = task.steps.map((s, i) => { const was = seen[i] ?? 0, want = s.times ?? 1; if (was >= want || s.kind !== deed.kind || (s.what && !s.what.includes(deed.what ?? '')) || (s.together && !deed.together)) return was; moved = true; return Math.min(want, was + (deed.by ?? 1)); });
  return moved ? next : null;
}
export const finished = (task: Task, seen: readonly number[]): boolean => task.steps.every((s, i) => (seen[i] ?? 0) >= (s.times ?? 1));
export type TaskSeen = { id: string; seen: number[]; done: boolean };
