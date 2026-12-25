import { get, set } from '../store';
import { live } from '../world';
import { makeAhead } from './make';

/** The loudspeaker of the game. It opens with the first click, key or touch, since browsers allow no sound before one. */
let ctx: AudioContext | null = null, main: GainNode | null = null, soft: GainNode | null = null;
export const audio = (): AudioContext | null => ctx;
export const sounding = (): boolean => ctx?.state === 'running';
export function wakeSound(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: 48_000 });
    const squeeze = new DynamicsCompressorNode(ctx, { threshold: -16, ratio: 4, attack: 0.004, release: 0.2 });
    main = new GainNode(ctx, { gain: get().volume }); soft = new GainNode(ctx, { gain: 1 });
    soft.connect(main).connect(squeeze).connect(ctx.destination);
    makeAhead();
  }
  if (ctx.state !== 'running' && !document.hidden) void ctx.resume().catch(() => { /* not yet, the next touch will do */ });
  return ctx;
}
export function watchSound(): () => void {
  const go = () => { wakeSound(); }, kinds = ['pointerdown', 'pointerup', 'keydown', 'touchend'];
  for (const k of kinds) addEventListener(k, go, true);
  const seen = () => { if (ctx && !document.hidden) void ctx.resume().catch(() => { /* as above */ }); };
  document.addEventListener('visibilitychange', seen);
  return () => { for (const k of kinds) removeEventListener(k, go, true); document.removeEventListener('visibilitychange', seen); };
}

const KEEP = 's2t.volume';
/** For this person only: the other hears the house as loud as they like it. Voices are not touched by it. */
export function setVolume(v: number): void {
  set({ volume: v }); localStorage.setItem(KEEP, String(v));
  if (ctx && main) main.gain.setTargetAtTime(v, ctx.currentTime, 0.03);
}
/** Where sounds of the house go. The music steps back while somebody speaks. */
export const house = (): GainNode | null => soft;

export type Spot = { x: number; y: number; z: number };
/** Heard from a place in the room, softer from further away. */
export const placedAt = (c: AudioContext, at: Spot, near = 1.4, off = 1.2): PannerNode =>
  new PannerNode(c, { panningModel: 'equalpower', distanceModel: 'inverse', refDistance: near, rolloffFactor: off, positionX: at.x, positionY: at.y, positionZ: at.z });
/** Plays something once. `dull` is how much of a wall is in between, 0 to 1. */
export function play(b: AudioBuffer, o: { gain: number; rate?: number; at?: Spot; dull?: number; after?: number }): void {
  if (!ctx || !soft || ctx.state !== 'running' || get().volume <= 0) return;
  const s = new AudioBufferSourceNode(ctx, { buffer: b, playbackRate: o.rate ?? 1 }), g = new GainNode(ctx, { gain: o.gain * (1 - 0.7 * (o.dull ?? 0)) });
  let last: AudioNode = s.connect(g);
  if (o.dull) last = last.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 6000 * (1 - o.dull) + 500 }));
  if (o.at) last = last.connect(placedAt(ctx, o.at));
  last.connect(soft); s.start(ctx.currentTime + (o.after ?? 0));
  lately.push(performance.now()); if (lately.length > 40) lately.shift();
}
/** When the last few sounds began, for tests. */
export const lately: number[] = [];

let heard = 0;
/** Ears go where the eyes are. A few times a second is enough. */
export function listen(now: number): void {
  if (!ctx || now - heard < 45) return;
  heard = now;
  const { me } = live, l = ctx.listener, t = ctx.currentTime;
  if (l.positionX as AudioParam | undefined) {
    const put = (p: AudioParam, v: number) => { p.setTargetAtTime(v, t, 0.03); };
    put(l.positionX, me.x); put(l.positionY, me.y + 1.6); put(l.positionZ, me.z); put(l.forwardX, Math.sin(me.look)); put(l.forwardY, 0); put(l.forwardZ, Math.cos(me.look));
  } else { // Firefox knows only the older way
    const old = l as AudioListener & { setPosition: (x: number, y: number, z: number) => void; setOrientation: (x: number, y: number, z: number, a: number, b: number, c: number) => void };
    old.setPosition(me.x, me.y + 1.6, me.z); old.setOrientation(Math.sin(me.look), 0, Math.cos(me.look), 0, 1, 0);
  }
}
