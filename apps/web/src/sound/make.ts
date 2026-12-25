import type { Bed, Voice } from '@s2t/shared';

/**
 * Every sound in the house is worked out here, sample by sample, the first time it is needed. There are no recordings,
 * so there is nothing to download and nobody else's work to license.
 */
const RATE = 24_000, TAU = Math.PI * 2;
type Wave = (t: number, i: number) => number;
/** How to work out one sound. `seam` seconds at the end flow into the beginning, for a loop. */
type Recipe = { name: string; seconds: number; wave: () => Wave; peak: number; seam?: number };
const kept = new Map<string, AudioBuffer>(), coming = new Set<string>();
/** Works in slices, so that a slow phone can draw pictures in between. */
function* cook(r: Recipe): Generator<undefined, AudioBuffer> {
  const n = Math.ceil(r.seconds * RATE), over = Math.round((r.seam ?? 0) * RATE), raw = new Float32Array(n + over), f = r.wave();
  for (let i = 0; i < raw.length; i++) { raw[i] = f(i / RATE, i); if (i % 1024 === 1023) yield; }
  const d = over ? raw.slice(0, n) : raw, end = Math.min(n, 120);
  for (let i = 0; i < over; i++) d[i] = raw[i]! * Math.sqrt(i / over) + raw[n + i]! * Math.sqrt(1 - i / over);
  let top = 1e-6;
  for (const v of d) top = Math.max(top, Math.abs(v));
  for (let i = 0; i < n; i++) d[i]! *= (r.peak / top) * (r.seam === undefined ? Math.min(1, (n - i) / end) : 1); // never ends with a click
  const b = new AudioBuffer({ length: n, sampleRate: RATE, numberOfChannels: 1 });
  b.copyToChannel(d, 0); kept.set(r.name, b);
  return b;
}
function now(r: Recipe): AudioBuffer { const was = kept.get(r.name); if (was) return was; const c = cook(r); for (;;) { const s = c.next(); if (s.done) return s.value; } }
let queue = Promise.resolve();
function soon(r: Recipe): AudioBuffer | null {
  const was = kept.get(r.name);
  if (was || coming.has(r.name)) return was ?? null;
  coming.add(r.name);
  queue = queue.then(async () => {
    const c = cook(r);
    for (let from = performance.now(); !kept.has(r.name) && !c.next().done;) if (performance.now() - from > 5) { await new Promise((done) => { setTimeout(done, 4); }); from = performance.now(); }
    coming.delete(r.name);
  });
  return null;
}
const noise = (seed: number) => { let s = seed | 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 2 ** 31 - 1; }; };
/** A small resonant filter: `kind` low, band or high. */
function filter(kind: 'low' | 'band' | 'high', hz: number, q = 0.8) {
  const w = (TAU * hz) / RATE, a = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + a;
  const [b0, b1, b2] = kind === 'low' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : kind === 'high' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [a, 0, -a];
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x: number) => { const y = (b0 * x + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - a) * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
const fall = (t: number, s: number) => Math.exp(-t / s);
const rise = (t: number, s: number) => Math.min(1, t / s);

/** What the foot lands on. */
export type Ground = 'wood' | 'stone' | 'rug' | 'grass' | 'rubber';
/** A soft shoe: the heel, then a breath of the sole. Four of each, so that no two steps in a row are the same. */
const stepOf = (on: Ground, n: number): Recipe => {
  const [body, bodyHz, click, clickHz, sole] = ({ wood: [1, 104, 0.5, 1150, 0.18], stone: [0.62, 120, 0.5, 2100, 0.2], rug: [0.8, 84, 0.12, 520, 0.2], grass: [0.6, 70, 0.1, 700, 0.42], rubber: [0.9, 82, 0.16, 640, 0.14] } as const)[on];
  return { name: `step-${on}-${n}`, seconds: 0.24, peak: 0.9, wave: () => {
    const r = noise(31 + n * 977), tick = filter('band', clickHz * (0.9 + n * 0.07), 1.1), brush = filter('band', on === 'grass' ? 3200 : 1700, 0.6), hz = bodyHz * (0.94 + n * 0.04);
    return (t) => {
      const x = r(), toe = t - 0.075 - n * 0.006;
      return body * Math.sin(TAU * (hz * t + 14 * (1 - fall(t, 0.02)) * 0.02)) * rise(t, 0.004) * fall(t, 0.036)
        + 2.2 * click * tick(x) * rise(t, 0.0015) * fall(t, 0.011) + 1.4 * sole * brush(x) * rise(t, 0.02) * fall(t, 0.05)
        + (toe > 0 ? 0.3 * body * Math.sin(TAU * hz * 1.3 * toe) * rise(toe, 0.004) * fall(toe, 0.022) : 0);
    };
  } };
};
export const footstep = (on: Ground, n: number): AudioBuffer => now(stepOf(on, n));
export type Noise = 'kick' | 'touch' | 'football' | 'basketball' | 'rim' | 'board' | 'net' | 'post' | 'glove' | 'score' | 'land' | 'zap' | 'arrive';
const noiseOf = (name: Noise): Recipe => {
  const bell = (hz: readonly number[], long: number, dull = 0.6): Wave => (t) => hz.reduce((s, f, i) => s + Math.sin(TAU * f * t) * fall(t, long / (1 + i * dull)) / (1 + i * 0.5), 0) * rise(t, 0.001);
  const [long, wave] = ({
    kick: [0.22, () => { const r = noise(5), f = filter('low', 1400); return (t: number) => Math.sin(TAU * (62 * t + 1.7 * (1 - fall(t, 0.018)))) * fall(t, 0.055) + 0.55 * f(r()) * fall(t, 0.014); }],
    touch: [0.16, () => { const r = noise(9), f = filter('low', 900); return (t: number) => Math.sin(TAU * (105 * t + 0.8 * (1 - fall(t, 0.012)))) * fall(t, 0.034) + 0.4 * f(r()) * fall(t, 0.01); }],
    football: [0.24, () => { const r = noise(7), f = filter('band', 420, 1.4); return (t: number) => Math.sin(TAU * (88 * t + 0.9 * (1 - fall(t, 0.02)))) * fall(t, 0.05) + 0.6 * f(r()) * fall(t, 0.02); }],
    basketball: [0.34, () => { const r = noise(11), f = filter('band', 760, 1.2); return (t: number) => Math.sin(TAU * (104 * t + 0.7 * (1 - fall(t, 0.014)))) * fall(t, 0.06) + 0.22 * Math.sin(TAU * 523 * t) * fall(t, 0.07) + 0.5 * f(r()) * fall(t, 0.008); }],
    rim: [0.7, () => bell([412, 688, 1043, 1467, 2210], 0.17)],
    board: [0.3, () => { const r = noise(13), f = filter('band', 540, 1.6); return (t: number) => Math.sin(TAU * 168 * t) * fall(t, 0.05) + 0.7 * f(r()) * fall(t, 0.03); }],
    net: [0.42, () => { const r = noise(17), f = filter('band', 2600, 0.7), g = filter('high', 900); return (t: number) => g(f(r())) * rise(t, 0.05) * fall(Math.max(0, t - 0.05), 0.09) * (0.75 + 0.25 * Math.sin(TAU * 23 * t)); }],
    post: [0.9, () => bell([286, 571, 921, 1544], 0.26)],
    glove: [0.2, () => { const r = noise(19), f = filter('band', 1100, 0.7); return (t: number) => f(r()) * fall(t, 0.022) + 0.7 * Math.sin(TAU * 128 * t) * fall(t, 0.04); }],
    score: [1.1, () => (t: number) => [523.25, 659.25, 783.99].reduce((s, f, i) => { const u = t - i * 0.085; return u > 0 ? s + (Math.sin(TAU * f * u) + 0.25 * Math.sin(TAU * 2 * f * u)) * rise(u, 0.004) * fall(u, 0.24) : s; }, 0)],
    land: [0.26, () => { const r = noise(23), f = filter('low', 520); return (t: number) => Math.sin(TAU * (64 * t + 0.6 * (1 - fall(t, 0.02)))) * fall(t, 0.055) + 0.5 * f(r()) * fall(t, 0.03); }],
    zap: [0.26, () => { const r = noise(29), f = filter('high', 1800); return (t: number) => f(r()) * rise(t, 0.01) * fall(t, 0.07); }],
    arrive: [1, () => (t: number) => [659.25, 987.77].reduce((s, f, i) => { const u = t - i * 0.12; return u > 0 ? s + Math.sin(TAU * f * u) * rise(u, 0.006) * fall(u, 0.22) : s; }, 0)],
  } as Record<Noise, [number, () => Wave]>)[name];
  return { name, seconds: long, wave, peak: 0.9 };
};
export const sfx = (name: Noise): AudioBuffer => now(noiseOf(name));

/** Midi number at which the buffers below sound when played at their own speed. */
export const BASE = 60;
const C4 = 261.63;
const voiceOf = (v: Voice): Recipe => {
  const [long, wave] = ({
    keys: [2.6, () => (t: number) => Math.sin(TAU * C4 * t + 1.5 * fall(t, 0.35) * Math.sin(TAU * C4 * t)) * rise(t, 0.004) * fall(t, 0.62) + 0.12 * Math.sin(TAU * C4 * 4 * t) * fall(t, 0.08)],
    pluck: [1.9, () => { const n = Math.round(RATE / C4 + 0.5), r = noise(101), ring = Float32Array.from({ length: n }, () => r()), soft = filter('low', 3200); for (let i = 0; i < n; i++) ring[i] = soft(ring[i]!); let k = 0; return () => { const x = ring[k]!, y = ring[(k + 1) % n]!; ring[k] = 0.4975 * (x + y); k = (k + 1) % n; return x; }; }],
    bell: [2.2, () => (t: number) => ([[1, 1, 0.62], [2.756, 0.32, 0.24], [5.404, 0.14, 0.1]] as const).reduce((s, [f, a, d]) => s + a * Math.sin(TAU * C4 * f * t) * fall(t, d), 0) * rise(t, 0.003)],
    pad: [5.6, () => { // six tones, each twice and a little apart. A tone follows from the two samples before it, which is quicker than asking for a sine
      const tones = [1, 2, 3, 4, 5, 6].flatMap((n) => [-0.0021, 0.0019].map((d) => { const w = (TAU * C4 * n * (1 + d)) / RATE, p = n * 1.3 + d * 900; return { k: 2 * Math.cos(w), a: Math.sin(p - w), b: Math.sin(p - 2 * w), v: 1 / n ** 1.7 }; }));
      return (t: number) => { let s = 0; for (const x of tones) { const y = x.k * x.a - x.b; x.b = x.a; x.a = y; s += y * x.v; } return s * rise(t, 0.9) * Math.min(1, Math.max(0, (5.5 - t) / 1.9)); };
    }],
    bass: [1.4, () => (t: number) => (Math.sin(TAU * C4 * t) + 0.28 * Math.sin(TAU * C4 * 2 * t) * fall(t, 0.15) + 0.1 * Math.sin(TAU * C4 * 3 * t) * fall(t, 0.06)) * rise(t, 0.006) * fall(t, 0.36)],
    flute: [1.7, () => { const r = noise(103), f = filter('band', C4 * 2, 2); return (t: number) => { const w = TAU * C4 * t + 0.09 * rise(t, 0.6) * Math.sin(TAU * 5.1 * t) * 3; return (Math.sin(w) + 0.22 * Math.sin(2 * w) + 0.07 * Math.sin(3 * w) + 0.1 * f(r())) * rise(t, 0.07) * Math.min(1, Math.max(0, (1.65 - t) / 0.9)); }; }],
    kick: [0.34, () => (t: number) => Math.sin(TAU * (47 * t + 1.9 * (1 - fall(t, 0.022)))) * rise(t, 0.002) * fall(t, 0.09)],
    snare: [0.24, () => { const r = noise(107), f = filter('band', 1900, 0.5); return (t: number) => f(r()) * rise(t, 0.004) * fall(t, 0.05) + 0.25 * Math.sin(TAU * 176 * t) * fall(t, 0.03); }],
    hat: [0.1, () => { const r = noise(109), f = filter('high', 6500); return (t: number) => f(r()) * fall(t, 0.02); }],
    shaker: [0.14, () => { const r = noise(113), f = filter('band', 5200, 0.8); return (t: number) => f(r()) * rise(t, 0.035) * fall(Math.max(0, t - 0.035), 0.024); }],
  } as Record<Voice, [number, () => Wave]>)[v];
  return { name: `voice-${v}`, seconds: long, wave, peak: 0.9 };
};
/** Null while it is still being made. */
export const instrument = (v: Voice): AudioBuffer | null => soon(voiceOf(v));
/** What is needed all the time is made ahead, in small pieces. */
export function makeAhead(): void {
  for (const on of ['stone', 'wood', 'rug', 'grass', 'rubber'] as const) for (let n = 0; n < 4; n++) soon(stepOf(on, n));
  for (const n of ['land', 'arrive', 'zap', 'touch', 'football', 'basketball', 'kick', 'net', 'score', 'glove', 'board', 'post', 'rim'] as const) soon(noiseOf(n));
}

/** Loops behind a station. Each is a whole number of seconds long, so both listeners can start it at the same place. */
export const BED_SECONDS = 12;
export function bed(b: Bed): AudioBuffer | null {
  const L = BED_SECONDS, loop = (hz: number, p = 0) => (t: number) => 0.5 - 0.5 * Math.cos(TAU * ((hz * t) % 1) + p); // hz times twelve is a whole number, so the end meets the start
  const waves: Record<Bed, () => Wave> = {
    waves: () => { const r = noise(201), low = filter('low', 420), high = filter('band', 1500, 0.5), a = loop(1 / 6), c = loop(1 / 4, 2), d = loop(1 / 12, 1); return (t) => { const x = r(), k = 0.25 + 0.75 * a(t) ** 2, m = c(t) ** 3; return low(x) * (0.8 + k + 0.6 * d(t)) + high(x) * 0.42 * (k * 0.7 + m * 0.5); }; },
    rain: () => { const r = noise(203), q = noise(205), hiss = filter('band', 2600, 0.45), low = filter('low', 500), drop = filter('band', 1500, 5); return (t) => { const x = r(), hit = q() > 0.9988 ? 12 * Math.abs(q()) : 0; return hiss(x) * 0.8 + low(x) * 0.5 * (0.7 + 0.3 * loop(1 / 6)(t)) + drop(hit) * 1.2; }; },
    crowd: () => { const r = noise(207), mid = filter('band', 480, 0.9), up = filter('band', 1050, 1.6), a = loop(1 / 12), c = loop(1 / 3, 1.4), d = loop(1 / 4, 0.6); return (t) => { const x = r(); return mid(x) * (0.55 + 0.8 * a(t) ** 3 + 0.12 * c(t)) + up(x) * 0.5 * (0.35 + a(t) ** 4 + 0.2 * d(t)); }; },
    sizzle: () => { const r = noise(209), q = noise(211), hiss = filter('high', 3800), pop = filter('band', 2700, 3); return (t) => { const hit = q() > 0.9975 ? 9 * Math.abs(q()) : 0; return hiss(r()) * (0.3 + 0.1 * loop(1 / 2)(t)) + pop(hit); }; },
    drone: () => { // four strings, one after another: fifth, home, home, low home. One is worked out, the others are it, slower or faster
      const long = 6 * RATE, one = new Float32Array(long), strings = [[0.75, 0], [1, 1.5], [1, 3], [0.5, 4.5]] as const;
      for (let n = 1; n < 9; n++) { const w = (TAU * (C4 / 2) * n) / RATE, k = 2 * Math.cos(w), die = Math.exp(-Math.sqrt(n) / (2.6 * RATE)); let a = 0, c = -Math.sin(w), e = 1 / n; for (let i = 0; i < long; i++) { one[i]! += a * e * (1 + 0.6 * Math.sin((i / RATE) * (1.1 + n * 0.37))); const y = k * a - c; c = a; a = y; e *= die; } }
      return (t) => { let s = 0; for (const [f, at] of strings) for (const again of [0, 6]) { const u = (((t - at - again) % L) + L) % L; if (u < 6) s += one[Math.floor(u * f * RATE)]! * rise(u, 0.03) * Math.min(1, (6 - u) / 0.8); } return s; };
    },
  };
  return soon({ name: `bed-${b}`, seconds: L, wave: waves[b], peak: 0.8, seam: b === 'drone' ? 0 : 0.5 });
}
