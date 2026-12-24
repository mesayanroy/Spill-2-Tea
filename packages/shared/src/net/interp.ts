export type Pose = { x: number; y: number; z: number; yaw: number; look: number; pitch: number; speed: number };
type Sample = Pose & { t: number };

export const lerpAngle = (a: number, b: number, k: number): number => {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * k;
};

/**
 * Plays a remote player's movement slightly in the past.
 * `t` is the sender's clock. The offset to ours is the smallest arrival delay seen lately,
 * so network jitter does not turn into visible jitter. After a stall it catches up by
 * playing a little faster, instead of jumping.
 */
export class InterpBuffer {
  private samples: Sample[] = [];
  private offsets: number[] = [];
  private play: { t: number; now: number } | null = null;
  constructor(private delayMs: number) {}

  push(p: Pose, t: number, now: number): void {
    const last = this.samples.at(-1);
    if (last && t <= last.t) {
      if (last.t - t < 2000) return; // late or repeated
      this.samples = []; this.offsets = []; this.play = null; // the sender's clock started again
    }
    this.samples.push({ ...p, t });
    this.offsets.push(now - t);
    if (this.samples.length > 40) this.samples.shift();
    if (this.offsets.length > 60) this.offsets.shift();
  }

  /** Where playback is, on the sender's clock. Its speed stays between 0.8 and 1.3 of normal. */
  private playhead(now: number): number {
    const goal = now - Math.min(...this.offsets) - this.delayMs, end = this.samples.at(-1)!.t;
    const p = this.play;
    if (!p || Math.abs(goal - p.t) > 1500) { this.play = { t: Math.min(goal, end), now }; return this.play.t; }
    const dt = Math.max(0, now - p.now), behind = goal - (p.t + dt);
    const rate = Math.min(1.3, Math.max(0.8, 1 + behind / 250));
    p.t = Math.min(p.t + dt * (Math.abs(behind) < 2 ? 1 : rate), end); // wait at the last known step when nothing new has come
    p.now = now;
    return p.t;
  }

  at(now: number): Pose | null {
    const s = this.samples;
    if (!s.length) return null;
    const t = this.playhead(now);
    if (t <= s[0]!.t) return s[0]!;
    for (let i = s.length - 1; i >= 0; i--) {
      const a = s[i]!;
      if (a.t > t) continue;
      const b = s[i + 1];
      if (!b) return a;
      const gap = Math.hypot(b.x - a.x, b.z - a.z);
      if (gap > 3) return b; // a teleport, not a step
      const k = (t - a.t) / (b.t - a.t);
      const mix = (p: number, q: number) => p + (q - p) * k;
      return {
        x: mix(a.x, b.x), y: mix(a.y, b.y), z: mix(a.z, b.z), speed: mix(a.speed, b.speed), pitch: mix(a.pitch, b.pitch),
        yaw: lerpAngle(a.yaw, b.yaw, k), look: lerpAngle(a.look, b.look, k),
      };
    }
    return s[0]!;
  }
}
