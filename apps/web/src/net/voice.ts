import type { Room as LiveRoom } from 'livekit-client';
import { get, set } from '../store';
import { live } from '../world';
import { api } from './session';

let lk: LiveRoom | null = null;
let ctx: AudioContext | null = null;
let panner: PannerNode | null = null;
let ears: AnalyserNode | null = null; // partner's voice, before distance is applied
let mine: AnalyserNode | null = null;
let timer = 0;

const buf = new Float32Array(1024);
/** Loudness right now, 0 to 1. Drives the mouth, so it is read from the sound itself and not from server updates. */
function level(a: AnalyserNode | null): number {
  if (!a) return 0;
  a.getFloatTimeDomainData(buf);
  let sum = 0;
  for (const v of buf) sum += v * v;
  return Math.min(1, Math.max(0, Math.sqrt(sum / buf.length) - 0.004) * 7);
}
const analyser = (c: AudioContext) => new AnalyserNode(c, { fftSize: 1024 });

/** Voice goes through LiveKit. It is never recorded. Without keys the server returns no address and voice stays off. */
export async function startVoice(token: string): Promise<void> {
  if (lk) return;
  try {
    const r = await api<{ url: string | null; token?: string }>('voice', { token });
    if (!r.url || !r.token) { set({ voice: 'unavailable' }); return; }
    set({ voice: 'connecting' });
    const { Room, RoomEvent, RemoteAudioTrack, Track } = await import('livekit-client');
    const room = (lk = new Room({ audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }));
    room.on(RoomEvent.TrackSubscribed, (track) => {
      if (track.kind !== Track.Kind.Audio || !(track instanceof RemoteAudioTrack)) return;
      ctx ??= new AudioContext();
      // Clear up close, softer with distance, and placed where the partner stands.
      panner = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 2.5, rolloffFactor: 0.8, maxDistance: 40 });
      track.setAudioContext(ctx);
      ears = analyser(ctx);
      track.setWebAudioPlugins([ears, panner]);
      const el = track.attach();
      el.dataset.partnerVoice = '1'; el.style.display = 'none';
      document.body.append(el);
      void ctx.resume();
    });
    room.on(RoomEvent.TrackUnsubscribed, (track) => { for (const el of track.detach()) el.remove(); panner = null; ears = null; live.talk.partner = 0; });
    room.on(RoomEvent.Disconnected, () => { if (lk === room) { stopVoice(); set({ voice: 'off' }); } });
    await room.connect(r.url, r.token);
    timer = window.setInterval(tick, 50);
    room.on(RoomEvent.LocalTrackPublished, (pub) => {
      const t = pub.track?.mediaStreamTrack;
      if (!t) return;
      ctx ??= new AudioContext();
      mine = analyser(ctx);
      ctx.createMediaStreamSource(new MediaStream([t])).connect(mine); // measured only, never played back
    });
    try { await room.localParticipant.setMicrophoneEnabled(true); set({ voice: 'on' }); }
    catch { set({ voice: 'denied' }); } // no microphone: you can still hear your partner
  } catch (e) {
    console.warn('voice failed', (e as Error).message);
    stopVoice();
    set({ voice: 'unavailable' });
  }
}

function tick() {
  if (!lk) return;
  live.talk.me = get().voice === 'on' ? level(mine) : 0;
  live.talk.partner = level(ears);
  if (!ctx) return;
  if (ctx.state === 'suspended') void ctx.resume();
  const { me, partner } = live, l = ctx.listener, now = ctx.currentTime, put = (p: AudioParam | undefined, v: number) => p?.setTargetAtTime(v, now, 0.04);
  put(l.positionX, me.x); put(l.positionY, 1.6); put(l.positionZ, me.z);
  put(l.forwardX, Math.sin(me.look)); put(l.forwardY, 0); put(l.forwardZ, Math.cos(me.look));
  if (panner && partner) { put(panner.positionX, partner.x); put(panner.positionY, 1.6); put(panner.positionZ, partner.z); }
}

export function toggleMute(): void {
  const v = get().voice;
  if (!lk || (v !== 'on' && v !== 'muted')) return;
  const on = v === 'muted';
  set({ voice: on ? 'on' : 'muted' });
  void lk.localParticipant.setMicrophoneEnabled(on);
}

export function stopVoice(): void {
  clearInterval(timer);
  const r = lk;
  lk = null; panner = null; ears = null; mine = null; live.talk.me = live.talk.partner = 0;
  void r?.disconnect();
  document.querySelectorAll('[data-partner-voice]').forEach((e) => e.remove());
}
