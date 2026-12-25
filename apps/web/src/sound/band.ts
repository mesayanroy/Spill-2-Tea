import { barOf, barSeconds, type Score } from '@s2t/shared';
import { serverNow } from '../world';
import { BASE, BED_SECONDS, bed, instrument } from './make';
import { house, placedAt, type Spot } from './out';

const AHEAD = 1.3;
/** Difference between the loudspeaker's clock and the house's. Followed slowly, so that notes keep their time. */
let gap: number | null = null;
export function keepTime(c: AudioContext): void {
  const now = c.currentTime - serverNow() / 1000;
  gap = gap === null || Math.abs(now - gap) > 0.08 ? now : gap + (now - gap) * 0.05;
}

/** Plays a score from one place. What sounds when follows from the clock of the house alone, so two people hear the same bar together. */
export class Band {
  private score: Score | null = null;
  private until = 0;
  private bus: GainNode | null = null;
  private wall: BiquadFilterNode | null = null;
  private live = new Set<AudioScheduledSourceNode>();
  /** Loudness it is heading for. */
  level = 0;
  constructor(private at: Spot | null, private near = 2.4) {}
  /** The last note that was sent to the loudspeaker, as the clock of the house, for tests. */
  last = 0;

  play(c: AudioContext, score: Score | null): void {
    if (score === this.score) return;
    this.hush(c); this.score = score; this.until = 0;
    const out = house();
    if (!score || !out) return;
    this.bus = new GainNode(c, { gain: 0 }); this.wall = new BiquadFilterNode(c, { type: 'lowpass', frequency: 9000, Q: 0.4 });
    const end = this.bus.connect(this.wall); (this.at ? end.connect(placedAt(c, this.at, this.near, 0.85)) : end).connect(out);
    this.level = 0;
    this.under = !score.bed;
  }
  /** Whether the loop below the music is on, or there is none. */
  private under = true;
  private lay(c: AudioContext, s: Score, bus: AudioNode) {
    const b = s.bed && bed(s.bed);
    if (!b) return;
    const src = new AudioBufferSourceNode(c, { buffer: b, loop: true, playbackRate: s.bed === 'drone' ? 2 ** ((s.home - BASE) / 12) : 1 }), g = new GainNode(c, { gain: 0 });
    g.gain.setTargetAtTime(0.16 * (s.bedLevel ?? 1) * (s.gain ?? 1), c.currentTime, 0.3); src.connect(g).connect(bus); src.start(0, (serverNow() / 1000) % BED_SECONDS); this.live.add(src); this.under = true;
  }
  private hush(c: AudioContext) {
    const { bus, live } = this;
    if (bus) { bus.gain.cancelScheduledValues(c.currentTime); bus.gain.setTargetAtTime(0, c.currentTime, 0.06); setTimeout(() => { bus.disconnect(); }, 600); }
    for (const s of live) s.stop(c.currentTime + 0.4);
    this.live = new Set(); this.bus = null; this.wall = null;
  }
  /** `dull` is how much wall is in between. */
  loud(c: AudioContext, level: number, dull: number): void {
    if (!this.bus || !this.wall || Math.abs(level - this.level) + Math.abs(dull - this.dull) < 0.01) return;
    this.level = level; this.dull = dull;
    this.bus.gain.setTargetAtTime(level, c.currentTime, 0.25); this.wall.frequency.setTargetAtTime(9000 * (1 - dull) ** 2 + 420, c.currentTime, 0.2);
  }
  private dull = 0;
  /** Sends out the notes of the next moment. Called a few times a second. */
  tick(c: AudioContext): void {
    const s = this.score, bus = this.bus;
    if (!s || !bus || gap === null) return;
    if (!this.under) this.lay(c, s, bus);
    const now = serverNow() / 1000, long = barSeconds(s), to = now + AHEAD;
    if (this.until < now - 0.02) this.until = now + 0.03; // just begun, or the page was asleep
    for (let bar = Math.floor(this.until / long); bar * long < to; bar++) for (const n of barOf(s, bar)) {
      const when = bar * long + n.at;
      if (when < this.until || when >= to) continue;
      const b = instrument(n.voice);
      if (!b) continue; // still being made
      const src = new AudioBufferSourceNode(c, { buffer: b, playbackRate: n.note ? 2 ** ((n.note - BASE) / 12) : 1 }), g = new GainNode(c, { gain: n.level * 0.5 * (s.gain ?? 1) });
      src.connect(g).connect(bus); src.start(Math.max(c.currentTime, when + gap)); this.last = when;
      this.live.add(src); src.onended = () => { this.live.delete(src); g.disconnect(); };
    }
    this.until = to;
  }
  get playing(): Score | null { return this.score; }
}
