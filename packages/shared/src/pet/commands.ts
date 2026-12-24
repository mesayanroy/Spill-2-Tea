import { ROOM_IDS, OPEN_ROOMS, type RoomId } from '../house/plan';
import { ROOM_INFO } from '../house/finishes';

/** A small language for the pet. Four steps, each opened by trust, so people learn it without noticing. */
export type Act =
  | { do: 'sit' | 'come' | 'follow' | 'stay' | 'sleep' | 'dance' | 'greet' | 'eat' | 'play' | 'speak' | 'tour'; times: number }
  | { do: 'fetch' | 'find'; times: number } | { do: 'go'; room: RoomId; times: number };
export type Event = 'partner enters' | 'night' | 'morning' | 'i sit' | 'food is ready';
export type Program = { steps: Act[]; when?: Event; everyHours?: number };
export type Parsed = { ok: true; program: Program; needs: number } | { ok: false; say: string };

export const LEVELS_OF_TRUST = [
  { trust: 0, name: 'Easy', examples: ['sit', 'come', 'follow', 'stay', 'sleep'] },
  { trust: 25, name: 'Medium 1', examples: ['fetch ball', 'go kitchen', 'find partner'] },
  { trust: 50, name: 'Medium 2', examples: ['go balcony then sit', 'dance x3', 'show around'] },
  { trust: 75, name: 'Medium 3', examples: ['when partner enters then greet', 'every 8h eat'] },
] as const;
const PLAIN: Record<string, { act: Act['do']; trust: number }> = {
  sit: { act: 'sit', trust: 0 }, come: { act: 'come', trust: 0 }, follow: { act: 'follow', trust: 0 }, stay: { act: 'stay', trust: 0 }, sleep: { act: 'sleep', trust: 0 }, speak: { act: 'speak', trust: 0 },
  play: { act: 'play', trust: 25 }, eat: { act: 'eat', trust: 25 }, greet: { act: 'greet', trust: 25 }, dance: { act: 'dance', trust: 50 },
};
const EVENTS: Record<string, Event> = { 'partner enters': 'partner enters', night: 'night', morning: 'morning', 'i sit': 'i sit', 'food is ready': 'food is ready' };
/** What people call a room, in the order a pet would guess. */
const SHORT: Partial<Record<string, RoomId>> = {
  kitchen: 'main_kitchen', bedroom: 'main_bedroom', bed: 'main_bedroom', balcony: 'balcony_e', bathroom: 'main_bathroom', bath: 'main_bathroom', closet: 'walk_in_closet', games: 'indoor_games', door: 'entry',
  home: 'pet_room', living: 'living_room', sofa: 'living_room', ballroom: 'ball_room', ball: 'ball_room', shop: 'inventory', study: 'working_room_1', office: 'working_room_1',
};
export const roomNamed = (words: string): RoomId | null => {
  const w = words.trim().replace(/^the /, '');
  if (SHORT[w]) return SHORT[w];
  const id = w.replace(/[\s-]+/g, '_') as RoomId;
  return ROOM_IDS.includes(id) ? id : ROOM_IDS.find((r) => ROOM_INFO[r].name.toLowerCase() === w) ?? null;
};

/** How many letters apart two words are, for "did you mean". */
function apart(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) row = row.reduce<number[]>((next, _, j) => [...next, j ? Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)) : i], []);
  return row[b.length]!;
}
const WORDS = [...Object.keys(PLAIN), 'fetch', 'go', 'find', 'show', 'when', 'every', 'then'];
const near = (w: string, from: readonly string[]): string | null => [...from].map((x) => [x, apart(w, x)] as const).filter(([x, d]) => d <= (x.length > 4 ? 2 : 1)).sort((p, q) => p[1] - q[1])[0]?.[0] ?? null;

class Puzzled extends Error {}
const huh = (say: string): never => { throw new Puzzled(say); };

function step(text: string): { act: Act; trust: number } {
  const m = /^(.*?)(?:\s*x\s*(\d+))?$/.exec(text.trim())!, words = m[1]!.trim().split(/\s+/).filter(Boolean), times = m[2] ? Number(m[2]) : 1, [verb = '', ...rest] = words, arg = rest.join(' ');
  if (!verb) return huh(m[2] ? 'Three times what? Try `dance x3`' : 'And then? Something is missing after `then`');
  if (times < 1 || times > 5) return huh('I can count from 1 to 5');
  const more = m[2] ? 50 : 0;
  if (verb === 'fetch') return arg === '' || arg === 'ball' || arg === 'the ball' ? { act: { do: 'fetch', times }, trust: Math.max(25, more) } : huh(`I can only fetch the ball, not \`${arg}\``);
  if (verb === 'find') return arg === 'partner' || arg === 'my partner' ? { act: { do: 'find', times }, trust: Math.max(25, more) } : huh('Find whom? Try `find partner`');
  if (verb === 'show' || verb === 'tour') return verb === 'tour' || arg === 'around' || arg === 'me around' ? { act: { do: 'tour', times: 1 }, trust: 50 } : huh('Show what? Try `show around`');
  if (verb === 'go') {
    if (!arg) return huh('I know `go`, but where? Try `go kitchen`');
    const room = roomNamed(arg.replace(/^to /, ''));
    if (room) return { act: { do: 'go', room, times }, trust: Math.max(25, more) };
    const guess = near(arg, Object.keys(SHORT));
    return huh(guess ? `I do not know \`${arg}\`. Did you mean \`go ${guess}\`?` : `I do not know where \`${arg}\` is. Try \`go kitchen\``);
  }
  const plain = Object.hasOwn(PLAIN, verb) ? PLAIN[verb] : undefined;
  if (plain) return arg ? huh(`\`${verb}\` stands alone. Try \`${verb}\`, or \`${verb} then ...\``) : { act: { do: plain.act, times } as Act, trust: Math.max(plain.trust, more) };
  const guess = near(verb, WORDS);
  return huh(guess ? `I do not know \`${verb}\`. Did you mean \`${guess}\`?` : `I do not know \`${verb}\` yet`);
}

export function parse(text: string): Parsed {
  try {
    const line = text.toLowerCase().replace(/[.,!?]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!line) return huh('I am listening. Try `sit`');
    let body = line, trust = 0;
    const program: Program = { steps: [] };
    const when = /^when\b\s*(.*)$/.exec(line), every = /^every\b\s*(.*)$/.exec(line);
    if (when) {
      const [event = '', ...after] = when[1]!.split(/\s*\bthen\b\s*/);
      const known = Object.hasOwn(EVENTS, event) ? EVENTS[event] : undefined;
      if (!known) return huh(event ? `When what? I notice: ${Object.keys(EVENTS).map((e) => `\`${e}\``).join(', ')}` : 'When what? Try `when partner enters then greet`');
      if (!after.length) return huh(`When ${known}, then what? Try \`when ${known} then greet\``);
      program.when = known; body = after.join(' then '); trust = 75;
    } else if (every) {
      const m = /^(\d+)\s*(?:hours?|h)\b\s*(?:then )?(.*)$/.exec(every[1]!);
      if (!m) return huh('How often? Try `every 8h eat`');
      const h = Number(m[1]);
      if (h < 1 || h > 24) return huh('Between `1h` and `24h`, please');
      if (!m[2]) return huh(`Every ${h} hours, do what? Try \`every ${h}h eat\``);
      program.everyHours = h; body = m[2]; trust = 75;
    }
    const parts = body.split(/\s*\bthen\b\s*/);
    if (parts.length > 5) return huh('That is a lot at once. Five steps, please');
    for (const p of parts) { const s = step(p); program.steps.push(s.act); trust = Math.max(trust, s.trust, parts.length > 1 ? 50 : 0); }
    return { ok: true, program, needs: trust };
  } catch (e) { if (e instanceof Puzzled) return { ok: false, say: e.message }; throw e; }
}

/** What could come next, for the grey words behind the cursor. Only what the pet has learned to understand. */
export function suggest(text: string, trust: number): string[] {
  const line = text.toLowerCase().replace(/^\s+/, ''), cut = Math.max(line.lastIndexOf(' then ') + 6, 0), start = line.lastIndexOf(' then ') < 0 ? 0 : cut, head = line.slice(0, start), tail = line.slice(start);
  const rooms = Object.keys(SHORT).filter((r) => !OPEN_ROOMS.has(r as RoomId));
  const all = [...Object.entries(PLAIN).filter(([, v]) => v.trust <= trust).map(([k]) => k), ...(trust >= 25 ? ['fetch ball', 'find partner', ...rooms.map((r) => `go ${r}`)] : []), ...(trust >= 50 ? ['show around'] : []),
    ...(trust >= 75 && !head ? [...Object.keys(EVENTS).map((e) => `when ${e} then `), 'every 8h eat'] : [])];
  return all.filter((x) => x.startsWith(tail) && x !== tail).slice(0, 6).map((x) => head + x);
}
