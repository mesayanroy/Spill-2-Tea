import { onRoof } from '@s2t/shared/city';
import { bed, footstep, type Ground } from '../sound/make';
import { audio, house, listen, play, sounding } from '../sound/out';
import { get } from '../store';
import { live } from '../world';
import { wheel } from './own';
import { hourNow } from '../house/skies';
import type { World } from './world';

const RATE = 48_000, made = new Map<string, AudioBuffer>();
/** One sound, worked out sample by sample, the first time it is needed. */
function make(name: string, seconds: number, wave: (t: number, i: number) => number): AudioBuffer {
  let b = made.get(name); if (b) return b; b = new AudioBuffer({ length: Math.round(seconds * RATE), sampleRate: RATE }); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = wave(i / RATE, i); made.set(name, b); return b;
}
const TAU = Math.PI * 2, rise = (t: number, s: number) => Math.min(1, t / s), fall = (t: number, s: number) => Math.exp(-t / s);
/** Little calls of birds: tones that slide up or down, a few in a row. */
const SONGS = [[[3100, 4200, 0.07, 0], [4300, 3300, 0.06, 0.12], [3100, 4200, 0.07, 0.24]], [[5200, 4700, 0.05, 0], [5200, 4700, 0.05, 0.09], [5200, 4700, 0.05, 0.18], [5200, 4700, 0.05, 0.27]], [[2400, 2900, 0.16, 0], [2900, 2300, 0.24, 0.2]], [[1450, 1750, 0.14, 0], [1750, 1750, 0.22, 0.2], [1450, 1800, 0.14, 0.75], [1800, 1800, 0.24, 0.95]]] as const;
const song = (k: number) => make(`bird${k}`, 1.3, (t) => { let s = 0; for (const [a, b, long, at] of SONGS[k % SONGS.length]!) { const u = t - at; if (u < 0 || u > long) continue; const q = u / long; s += Math.sin(TAU * (a * u + ((b - a) * u * q) / 2)) * Math.sin(Math.PI * q) ** 1.4; } return s * 0.5; });
const noisy = () => { let seed = 7; return () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; }; };
/** Four seconds of tyres and engines far off, or of an aeroplane, that end where they begin. */
function hum(name: string, low: number, buzz: number): AudioBuffer {
  const r = noisy(), L = 4; let a = 0, b = 0; const k = 1 - Math.exp((-TAU * low) / RATE);
  const buf = make(name, L, (t) => { a += (r() - a) * k; b += (a - b) * k; const w = 0.7 + 0.3 * Math.sin((TAU * t) / L); return b * 6 * w + buzz * (Math.sin(TAU * 62 * t) + 0.5 * Math.sin(TAU * 93 * t)) * 0.05; });
  const d = buf.getChannelData(0), n = Math.round(0.4 * RATE); if (!made.has(`${name}*`)) { made.set(`${name}*`, buf); for (let i = 0; i < n; i++) { const q = i / n; d[i] = d[i]! * q + d[d.length - n + i]! * (1 - q); } } return buf;
}
const horn = (k: number) => make(`horn${k}`, 0.34, (t) => { const f = [392, 330, 466][k % 3]!, v = (h: number) => Math.sin(TAU * f * h * t); return (v(1) + 0.6 * v(1.26) + 0.35 * v(2) + 0.2 * v(3)) * 0.3 * rise(t, 0.012) * Math.min(1, (0.34 - t) / 0.05); });
const bark = () => make('bark', 0.5, (t) => { const u = t % 0.25, f = 430 - 500 * u; return (Math.sin(TAU * f * u) + 0.6 * Math.sin(TAU * f * 2.02 * u) + 0.3 * Math.sin(TAU * f * 3.1 * u)) * rise(u, 0.01) * fall(u, 0.06) * 0.5; });
export const snapSound = (): void => { play(make('shutter', 0.14, (t) => { const c = (u: number) => (u < 0 ? 0 : (Math.sin(u * 51000) * 0.5 + Math.sin(u * 23000)) * fall(u, 0.004)); return (c(t) + 0.8 * c(t - 0.07)) * 0.5; }), { gain: 0.35 }); };
export const chime = (): void => { play(make('chime', 1.4, (t) => [0, 0.3].reduce((s, at, k) => { const u = t - at; return u < 0 ? s : s + Math.sin(TAU * (k ? 523 : 659) * u) * fall(u, 0.4) * rise(u, 0.01); }, 0) * 0.4), { gain: 0.3 }); };

type Loop = { gain: GainNode; tone: BiquadFilterNode; source: AudioBufferSourceNode };
/** What the city sounds like: birds by day, traffic by how much of it there is, steps, rain, engines. All of it is made here, nothing is recorded. */
export class CitySound {
  private loops = new Map<string, Loop>(); private timer: number; private next = { bird: 0, horn: 0, bark: 0, bump: 0 }; private walked = 0; private was = { x: 0, z: 0 }; private theirs = { x: 0, z: 0, walked: 0 }; private n = 0; private wasGoing = false;
  constructor(private w: World) { this.timer = window.setInterval(() => { this.tick(); }, 90); }
  private loop(name: string, buffer: AudioBuffer | null, gain: number, tone = 20_000, rate = 1): void {
    const c = audio(), out = house(); if (!c || !out) return; let l = this.loops.get(name); if (!l) { if (gain < 0.002 || !buffer) return; const source = new AudioBufferSourceNode(c, { buffer, loop: true }); l = { source, gain: new GainNode(c, { gain: 0 }), tone: new BiquadFilterNode(c, { type: 'lowpass', frequency: tone }) }; source.connect(l.tone).connect(l.gain).connect(out); source.start(0, Math.random() * buffer.duration); this.loops.set(name, l); }
    l.gain.gain.setTargetAtTime(gain, c.currentTime, 0.35); l.tone.frequency.setTargetAtTime(tone, c.currentTime, 0.3); l.source.playbackRate.setTargetAtTime(rate, c.currentTime, 0.4);
  }
  private ground(): Ground { const { w } = this, me = live.me; if (w.unit || me.y > 3 && !onRoof(me.x, me.z)) return 'stone'; if (me.y > 3) return 'wood'; const b = w.plan.block(...w.plan.at(me.x, me.z)); return b.use === 'green' || b.use === 'park' || b.use === 'fields' ? 'grass' : 'stone'; }
  private tick(): void {
    if (!sounding()) return; const now = performance.now(), { w } = this, me = live.me, { view, volume } = get(), near = w.streetsNear, hour = hourNow(), day = hour > 5.4 && hour < 18.9, r = w.ride, eye = w.camera.position; if (volume <= 0) { for (const k of this.loops.keys()) this.loop(k, null, 0); return; }
    listen(now); const high = Math.max(0, eye.y - 4), shut = w.unit ? 0.35 : r && r.kind !== 'auto' ? 0.3 : 1;
    this.loop('traffic', hum('hum', 260, 0), (0.05 + Math.min(0.16, near.cars * 0.022)) * shut * Math.max(0.12, 1 - high / 160), 400 + 900 * shut);
    this.loop('people', bed('crowd'), Math.min(0.09, near.people * 0.007) * (w.unit ? 1.3 : shut) * (view === 'sky' ? 0.2 : 1), 1500);
    this.loop('rain', bed('rain'), w.rain * (r ? 0.22 : w.unit ? 0.08 : 0.2), w.unit || r ? 900 : 9000);
    const own = !!r?.own; this.loop('engine', hum('motor', 150, 1), r && r.kind !== 'jet' && r.kind !== 'bicycle' ? (own ? (r.open ? 0.13 : 0.08) + 0.16 * r.power : r.going ? 0.17 : 0.08) : 0, own ? 550 + 1300 * r!.power : 700, own ? 0.75 + 1.5 * (r!.power * 3.4 % 1) * 0.35 + r!.power * 0.7 : r?.going ? 1.25 : 0.8);
    if (own && wheel.bump > 0.12 && now > this.next.bump) { this.next.bump = now + 500; play(make('bump', 0.3, (t) => (Math.sin(TAU * 70 * t) + 0.5 * Math.sin(TAU * 173 * t)) * rise(t, 0.004) * fall(t, 0.05) * 0.7), { gain: 0.2 + 0.4 * wheel.bump }); }
    this.loop('jet', hum('jet', 700, 0), r?.kind === 'jet' ? 0.06 + 0.24 * r.power : 0, 500 + 1500 * (r?.power ?? 0), 0.7 + 0.5 * (r?.power ?? 0));
    if (r?.kind === 'jet' && r.going !== this.wasGoing) { chime(); this.wasGoing = r.going; } else if (!r) this.wasGoing = false;
    const at = (d: number, y: number) => { const a = Math.random() * TAU; return { x: me.x + Math.sin(a) * d, y: me.y + y, z: me.z + Math.cos(a) * d }; };
    if (day && !r && w.rain < 0.4 && now > this.next.bird && high < 60) { const dawn = hour < 8.5 ? 0.5 : 1; this.next.bird = now + (500 + Math.random() * 3600) * dawn; play(song(Math.floor(Math.random() * 4)), { gain: 0.16 * shut, rate: 0.9 + Math.random() * 0.25, at: at(4 + Math.random() * 10, 5) }); }
    if (near.cars > 1 && now > this.next.horn && high < 40) { this.next.horn = now + 6000 + Math.random() * 15_000; play(horn(Math.floor(Math.random() * 3)), { gain: 0.16 * shut, at: { x: near.carAt.x, y: 1, z: near.carAt.z } }); }
    if (!r && now > this.next.bark && high < 20) { if (this.next.bark) play(bark(), { gain: 0.12 * shut, rate: 0.85 + Math.random() * 0.4, at: at(14 + Math.random() * 14, 0.5) }); this.next.bark = now + 14_000 + Math.random() * 30_000; }
    // Steps, one every stride.
    const step = (speed: number, who: { x: number; y: number; z: number } | null) => { const g = this.ground(); play(footstep(g, this.n++ % 4), { gain: Math.min(0.34, 0.12 + 0.06 * speed) * (who ? 0.8 : 1), at: who ?? undefined, rate: 0.95 + Math.random() * 0.1 }); };
    if (!r && !live.spot.me) { this.walked += Math.hypot(me.x - this.was.x, me.z - this.was.z); const stride = 0.62 + 0.13 * Math.abs(me.speed); if (this.walked > stride) { if (this.walked < 3 && Math.abs(me.speed) > 0.2) step(Math.abs(me.speed), null); this.walked = 0; } } this.was.x = me.x; this.was.z = me.z;
    const p = live.partner; if (p && !live.ride.partner && !live.spot.partner) { const t = this.theirs; t.walked += Math.hypot(p.x - t.x, p.z - t.z); if (t.walked > 0.62 + 0.13 * Math.abs(p.speed)) { if (t.walked < 3 && Math.abs(p.speed) > 0.2) step(Math.abs(p.speed), { x: p.x, y: p.y, z: p.z }); t.walked = 0; } t.x = p.x; t.z = p.z; }
  }
  stop(): void { clearInterval(this.timer); const c = audio(); for (const l of this.loops.values()) { if (c) l.gain.gain.setTargetAtTime(0, c.currentTime, 0.1); setTimeout(() => { l.source.stop(); l.source.disconnect(); l.gain.disconnect(); }, 600); } this.loops.clear(); }
}
