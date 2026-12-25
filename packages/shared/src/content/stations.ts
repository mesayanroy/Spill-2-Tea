/**
 * What is on: television stations, and music for the speakers and the gramophone.
 * Nothing is recorded. Picture and tune are worked out from the server's clock, so both see and hear the same at the same moment.
 */
export type Voice = 'keys' | 'pluck' | 'bell' | 'pad' | 'bass' | 'flute' | 'kick' | 'snare' | 'hat' | 'shaker';
export type Bed = 'waves' | 'rain' | 'crowd' | 'sizzle' | 'drone';
/** One player in the band. `at` are beats within a bar, and what they play is taken from the chord of that bar. */
export type Part = {
  voice: Voice; at: readonly number[];
  /** The lowest note of the chord, all of it at once, its notes one after another, or a free tune over it. */
  play: 'root' | 'chord' | 'broken' | 'tune' | 'beat';
  octave?: number; level: number;
  /** How often it plays at all, 0 to 1. The same for both listeners. */
  often?: number;
};
export type Score = { bpm: number; beats: number; /** Midi number of the home note. */ home: number; scale: readonly number[]; /** One per bar, in half tones above the home note. */ chords: readonly (readonly number[])[]; parts: readonly Part[]; bed?: Bed; bedLevel?: number; /** Brings all stations to the same loudness. */ gain?: number };
export type Picture = 'sea' | 'songs' | 'match' | 'cartoon' | 'kitchen' | 'train';
export type Station = { id: string; name: string; about: string; picture?: Picture; score: Score };

const MAJOR = [0, 2, 4, 7, 9], MINOR = [0, 3, 5, 7, 10], SOFT = [0, 2, 4, 5, 7, 9, 11], EVENING = [0, 1, 4, 5, 7, 8, 11];

export const TV: readonly Station[] = [
  { id: 'sea', name: 'The sea at sunset', about: 'Waves, and nothing to do', picture: 'sea', score: { gain: 1.3, bpm: 54, beats: 4, home: 57, scale: MAJOR, bed: 'waves', bedLevel: 1, chords: [[0, 4, 7, 11], [5, 9, 12, 16], [-3, 0, 4, 7], [-5, -1, 2, 7]],
    parts: [{ voice: 'pad', at: [0], play: 'chord', level: 0.5 }, { voice: 'keys', at: [1, 2.5, 3], play: 'tune', octave: 1, level: 0.4, often: 0.45 }] } },
  { id: 'songs', name: 'Old love songs', about: 'A slow waltz and two dancers', picture: 'songs', score: { bpm: 84, beats: 3, home: 60, scale: SOFT, chords: [[0, 4, 7], [-3, 0, 4], [2, 5, 9], [-5, -1, 2, 5], [0, 4, 7], [5, 9, 12], [-5, -1, 2], [0, 4, 7]],
    parts: [{ voice: 'bass', at: [0], play: 'root', octave: -1, level: 0.75 }, { voice: 'keys', at: [1, 2], play: 'chord', level: 0.3 }, { voice: 'flute', at: [0, 1.5, 2], play: 'tune', octave: 1, level: 0.42, often: 0.62 }] } },
  { id: 'match', name: 'The match', about: 'Reds against blues, live', picture: 'match', score: { gain: 1.2, bpm: 112, beats: 4, home: 50, scale: MINOR, bed: 'crowd', bedLevel: 0.8, chords: [[0, 7, 12], [0, 7, 12], [-2, 5, 10], [-4, 3, 8]],
    parts: [{ voice: 'kick', at: [0, 2], play: 'beat', level: 0.42 }, { voice: 'snare', at: [1, 3, 3.5], play: 'beat', level: 0.2 }, { voice: 'bass', at: [0, 1.5, 2.5], play: 'root', level: 0.42 }] } },
  { id: 'cartoon', name: 'Mimi and the butterfly', about: 'A cat with big plans', picture: 'cartoon', score: { gain: 0.85, bpm: 132, beats: 4, home: 67, scale: MAJOR, chords: [[0, 4, 7], [0, 4, 7], [5, 9, 12], [-5, -1, 2]],
    parts: [{ voice: 'pluck', at: [0, 0.5, 1.5, 2, 3], play: 'tune', octave: 0, level: 0.42, often: 0.8 }, { voice: 'bass', at: [0, 2], play: 'root', octave: -2, level: 0.6 }, { voice: 'shaker', at: [1, 3], play: 'beat', level: 0.3 }] } },
  { id: 'kitchen', name: 'Cooking hour', about: 'Something good is in the pan', picture: 'kitchen', score: { gain: 0.8, bpm: 118, beats: 4, home: 62, scale: SOFT, bed: 'sizzle', bedLevel: 0.6, chords: [[0, 4, 7, 11], [0, 4, 7, 9], [2, 5, 9, 12], [-5, 2, 5, 9]],
    parts: [{ voice: 'pluck', at: [0, 1.5, 3], play: 'chord', octave: 0, level: 0.26 }, { voice: 'bass', at: [0, 1.5, 2, 3.5], play: 'root', octave: -1, level: 0.6 }, { voice: 'shaker', at: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], play: 'beat', level: 0.16 }, { voice: 'flute', at: [0.5, 2, 3], play: 'tune', octave: 1, level: 0.26, often: 0.4 }] } },
  { id: 'train', name: 'The night train', about: 'Rain on the window, lights far off', picture: 'train', score: { gain: 2.3, bpm: 74, beats: 4, home: 58, scale: MINOR, bed: 'rain', bedLevel: 0.9, chords: [[0, 3, 7, 10], [5, 8, 12, 15], [-4, 0, 3, 7], [-2, 2, 5, 8]],
    parts: [{ voice: 'keys', at: [0, 2.5], play: 'chord', level: 0.32 }, { voice: 'kick', at: [0, 2.5], play: 'beat', level: 0.42 }, { voice: 'snare', at: [1, 3], play: 'beat', level: 0.16 }, { voice: 'hat', at: [0.5, 1.5, 2.5, 3.5], play: 'beat', level: 0.14 }, { voice: 'bell', at: [1.5, 3], play: 'tune', octave: 1, level: 0.22, often: 0.4 }] } },
];
export const RADIO: readonly Station[] = [
  { id: 'slow', name: 'Slow dance', about: 'For holding each other', score: { bpm: 66, beats: 4, home: 60, scale: SOFT, chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [2, 5, 9, 12], [-5, -1, 2, 5]],
    parts: [{ voice: 'pad', at: [0], play: 'chord', level: 0.34 }, { voice: 'bass', at: [0, 2.5], play: 'root', octave: -1, level: 0.7 }, { voice: 'keys', at: [0.5, 1, 1.5, 2.5, 3], play: 'broken', octave: 1, level: 0.3 }, { voice: 'flute', at: [0, 2, 3], play: 'tune', octave: 1, level: 0.3, often: 0.45 }, { voice: 'snare', at: [1, 3], play: 'beat', level: 0.09 }] } },
  { id: 'rainy', name: 'Rainy evening', about: 'Quiet beats and warm keys', score: { bpm: 76, beats: 4, home: 57, scale: MINOR, bed: 'rain', bedLevel: 0.4, chords: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 9]],
    parts: [{ voice: 'keys', at: [0, 1.5, 3], play: 'chord', level: 0.32 }, { voice: 'bass', at: [0, 2.5], play: 'root', octave: -1, level: 0.7 }, { voice: 'kick', at: [0, 1.5, 2.5], play: 'beat', level: 0.45 }, { voice: 'snare', at: [1, 3], play: 'beat', level: 0.2 }, { voice: 'hat', at: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], play: 'beat', level: 0.11, often: 0.8 }] } },
  { id: 'sunday', name: 'Sunday morning', about: 'Light, with the windows open', score: { gain: 0.9, bpm: 124, beats: 4, home: 62, scale: SOFT, chords: [[0, 4, 7, 11], [2, 5, 9, 12], [-5, -1, 2, 5], [0, 4, 7, 9]],
    parts: [{ voice: 'pluck', at: [0, 1.5, 3], play: 'chord', level: 0.28 }, { voice: 'bass', at: [0, 1.5, 2, 3.5], play: 'root', octave: -1, level: 0.65 }, { voice: 'shaker', at: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], play: 'beat', level: 0.15 }, { voice: 'keys', at: [0.5, 1.5, 2.5], play: 'tune', octave: 1, level: 0.32, often: 0.5 }] } },
  { id: 'evening', name: 'Evening raga', about: 'Plucked strings over a drone', score: { gain: 2.3, bpm: 88, beats: 4, home: 61, scale: EVENING, bed: 'drone', bedLevel: 0.8, chords: [[0, 7, 12], [0, 7, 12], [5, 12, 17], [0, 7, 12]],
    parts: [{ voice: 'pluck', at: [0, 0.75, 1.5, 2, 2.5, 3.25], play: 'tune', octave: 0, level: 0.45, often: 0.7 }, { voice: 'kick', at: [0, 2.5], play: 'beat', level: 0.3 }, { voice: 'shaker', at: [1, 1.75, 3], play: 'beat', level: 0.2 }] } },
  { id: 'party', name: 'Ball room', about: 'Loud socks, polished floor', score: { gain: 0.5, bpm: 116, beats: 4, home: 55, scale: MAJOR, chords: [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [-5, -1, 2]],
    parts: [{ voice: 'kick', at: [0, 1, 2, 3], play: 'beat', level: 0.6 }, { voice: 'hat', at: [0.5, 1.5, 2.5, 3.5], play: 'beat', level: 0.2 }, { voice: 'snare', at: [1, 3], play: 'beat', level: 0.22 }, { voice: 'bass', at: [0, 0.75, 1.5, 2.5, 3.5], play: 'root', octave: -1, level: 0.65 }, { voice: 'pluck', at: [0.5, 1.5, 2.5, 3.5], play: 'chord', octave: 1, level: 0.2 }, { voice: 'bell', at: [0, 1.5, 3], play: 'tune', octave: 1, level: 0.24, often: 0.5 }] } },
];
/** While a ball is in play: light, and out of the way. */
export const PLAYING: Score = { bpm: 108, beats: 4, home: 62, scale: MAJOR, chords: [[0, 4, 7], [5, 9, 12], [-3, 0, 4], [-5, -1, 2]],
  parts: [{ voice: 'kick', at: [0, 2], play: 'beat', level: 0.42 }, { voice: 'snare', at: [1, 3], play: 'beat', level: 0.15 }, { voice: 'shaker', at: [0.5, 1.5, 2.5, 3.5], play: 'beat', level: 0.18 }, { voice: 'bass', at: [0, 1.5, 2.5], play: 'root', octave: -1, level: 0.6 }, { voice: 'pluck', at: [0, 0.5, 1.5, 2.5, 3], play: 'broken', octave: 1, level: 0.22, often: 0.75 }] };

/** What can be tuned, and everything in the room that belongs to it. The projector shows what the television plays. */
export const SETS = {
  tv: { stations: TV, with: ['tv', 'film_screen'] }, speaker_1: { stations: RADIO, with: ['speaker_1', 'speaker_2'] }, gramophone: { stations: RADIO, with: ['gramophone', 'ball_speaker'] },
} as const satisfies Record<string, { stations: readonly Station[]; with: readonly string[] }>;
export type SetId = keyof typeof SETS;
export const SET_IDS = Object.keys(SETS) as SetId[];
export const setOf = (object: string): SetId | null => (object === 'remote' ? 'tv' : SET_IDS.find((id) => (SETS[id].with as readonly string[]).includes(object)) ?? null);
export const stationOf = (set: SetId, id: string | undefined): Station => SETS[set].stations.find((s) => s.id === id) ?? SETS[set].stations[0]!;

export type Sounding = { /** Seconds from the start of the bar. */ at: number; voice: Voice; /** Midi number, or 0 for a drum. */ note: number; level: number };
const dice = (n: number): number => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 2 ** 32; };
export const barSeconds = (s: Score): number => (60 / s.bpm) * s.beats;
/** Everything that sounds in one bar. The same bar is the same for everybody who works it out. */
export function barOf(s: Score, bar: number): Sounding[] {
  const chord = s.chords[((bar % s.chords.length) + s.chords.length) % s.chords.length]!, beat = 60 / s.bpm, out: Sounding[] = [];
  for (const [n, p] of s.parts.entries()) for (const [i, at] of p.at.entries()) {
    const luck = (k: number) => dice(bar * 977 + n * 131 + i * 17 + k * 7919);
    if (luck(1) > (p.often ?? 1)) continue;
    const up = s.home + 12 * (p.octave ?? 0), say = (note: number, late = 0, level = 1) => { out.push({ at: at * beat + late, voice: p.voice, note, level: p.level * level * (0.86 + 0.14 * luck(2)) }); };
    if (p.play === 'beat') say(0);
    else if (p.play === 'root') say(up + chord[i % 2 && chord.length > 2 && luck(3) > 0.6 ? 2 : 0]!);
    else if (p.play === 'broken') say(up + chord[i % chord.length]!);
    else if (p.play === 'chord') for (const [k, c] of chord.entries()) say(up + c, k * 0.012, 1 / Math.sqrt(chord.length));
    else { // a tune keeps to the chord on the beat, and walks through the scale between beats
      const free = at % 1 !== 0 && luck(4) > 0.35, from = free ? s.scale : chord;
      say(up + from[Math.floor(luck(5 + (bar % 8 < 4 ? 0 : 1)) * from.length)]!);
    }
  }
  return out.sort((a, b) => a.at - b.at);
}
