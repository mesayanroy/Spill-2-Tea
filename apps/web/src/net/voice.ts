import { SPEECH_MAX, type SignalMsg } from '@s2t/shared';
import { audio, wakeSound } from '../sound/out';
import { get, set, tell } from '../store';
import { live } from '../world';
import { api } from './account';
import { signal, speak, wish } from './session';

/**
 * Talking to each other. Nobody is connected before both have joined, and nothing is ever recorded.
 * With LiveKit keys on the server it goes through LiveKit. Otherwise the two browsers talk straight to each other,
 * and where their networks do not allow that, by way of the game server, which passes the sound on and keeps nothing.
 */
type Line = { close: () => void; signal?: (m: SignalMsg) => void; speech?: (b: Uint8Array) => void };
let joined = false, asked = 0, mic: MediaStream | null = null, line: Line | null = null, opening = false, timer = 0;
let ids = { me: '', partner: '' };
/** Signals that arrive a moment before the news that both have joined. */
let early: SignalMsg[] = [];
let mine: AnalyserNode | null = null, micIn: MediaStreamAudioSourceNode | null = null, ears: AnalyserNode | null = null, panner: PannerNode | null = null;
/** For tests: which way the voice takes. */
export const way = { force: '' as '' | 'direct' | 'server', now: '' as '' | 'livekit' | 'direct' | 'server' };

const buf = new Float32Array(1024);
/** Loudness right now, 0 to 1. Drives the mouth, so it is read from the sound itself and not from server updates. */
function level(a: AnalyserNode | null): number {
  if (!a) return 0;
  a.getFloatTimeDomainData(buf);
  let sum = 0;
  for (const v of buf) sum += v * v;
  return Math.min(1, Math.max(0, Math.sqrt(sum / buf.length) - 0.004) * 7);
}

export async function joinVoice(): Promise<void> {
  if (joined || get().voice === 'asking') return;
  const c = wakeSound();
  set({ voice: 'asking' });
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    set({ voice: 'on' });
    try { mine = new AnalyserNode(c, { fftSize: 1024 }); micIn = c.createMediaStreamSource(mic); micIn.connect(mine); /* measured only, never played back */ } catch { mine = micIn = null; /* Firefox, with a microphone of another rate: it can be sent, only not measured */ }
  } catch { mic = null; set({ voice: 'denied' }); tell('There is no microphone, or it is not allowed. You can still listen.'); }
  joined = true; asked = performance.now(); timer = window.setInterval(tick, 50);
  wish('voice', { on: true });
}
export function leaveVoice(): void { if (joined) wish('voice', { on: false }); hangUp(); }
/** Puts everything down, also the microphone. */
export function hangUp(): void {
  closeLine(); clearInterval(timer);
  for (const t of mic?.getTracks() ?? []) t.stop();
  micIn?.disconnect(); mic = null; micIn = null; mine = null; joined = false; early = [];
  live.talk.me = live.talk.partner = 0; set({ voice: 'off', line: 'none' });
}
/** V: joins, and once joined it mutes. */
export function voiceKey(): void {
  const v = get().voice;
  if (!joined) { void joinVoice(); return; }
  if (v !== 'on' && v !== 'muted') return;
  for (const t of mic?.getAudioTracks() ?? []) t.enabled = v === 'muted';
  set({ voice: v === 'muted' ? 'on' : 'muted' });
}

/** What the house knows about it, on every change of the shared picture. */
export function voiceChanged(me: string, partner: string, talking: boolean, theirs: boolean): void {
  ids = { me, partner };
  if (theirs !== get().theirVoice) {
    set({ theirVoice: theirs });
    if (theirs && !joined) tell(`${get().partner?.name ?? 'Your partner'} is in the voice chat. ${get().touch ? 'Tap the line at the top to join.' : 'Press V to join.'}`);
  }
  if (joined && !talking && performance.now() - asked > 1500) { asked = performance.now(); wish('voice', { on: true }); } // the server started anew
  const both = joined && talking && theirs;
  if (both && !line && !opening) void open(); else if (!both && line) closeLine();
}
export function heardSignal(m: SignalMsg): void { if (line?.signal) line.signal(m); else if (joined) early = [...early, m].slice(-60); }
export function heardSpeech(b: Uint8Array): void { line?.speech?.(b); }

function closeLine() {
  const l = line; line = null; early = []; way.now = '';
  l?.close(); ears?.disconnect(); panner?.disconnect(); ears = null; panner = null; live.talk.partner = 0;
  document.querySelectorAll('[data-partner-voice]').forEach((e) => { e.remove(); });
  if (joined) set({ line: 'none' });
}
async function open(): Promise<void> {
  opening = true; set({ line: 'connecting' });
  try {
    const r = way.force ? { url: null } : await api<{ url: string | null; token?: string }>('voice').catch(() => ({ url: null }) as { url: null; token?: string });
    if (!joined || !get().theirVoice) return;
    if (r.url && r.token) line = await byLiveKit(r.url, r.token); else if (way.force === 'server') toServer(false); else line = direct();
    for (const m of early.splice(0)) (line as Line | null)?.signal?.(m);
  } catch (e) { console.warn('the voice line did not open:', (e as Error).message); set({ line: 'failed' }); } finally { opening = false; }
}

/** Clear up close, softer with distance, and placed where the partner stands. */
function ear(): { c: AudioContext; into: AudioNode } {
  const c = wakeSound();
  ears = new AnalyserNode(c, { fftSize: 1024 }); panner = new PannerNode(c, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 2.5, rolloffFactor: 0.8, maxDistance: 40 });
  ears.connect(panner).connect(c.destination);
  return { c, into: ears };
}
function hear(track: MediaStreamTrack) {
  const { c, into } = ear(), stream = new MediaStream([track]), el = document.createElement('audio');
  el.srcObject = stream; el.muted = true; el.dataset.partnerVoice = '1'; el.style.display = 'none'; document.body.append(el); // Chrome lets the sound flow only when an element holds it
  void el.play().catch(() => { /* it is silent anyway */ });
  try { c.createMediaStreamSource(stream).connect(into); } catch { el.muted = false; void el.play().catch(() => { set({ line: 'failed' }); }); } // the same, on the listening side: from nowhere in particular, but heard
  set({ line: 'open' });
}

async function byLiveKit(url: string, token: string): Promise<Line> {
  const { Room, RoomEvent, Track } = await import('livekit-client'), room = new Room();
  room.on(RoomEvent.TrackSubscribed, (t) => { if (t.kind === Track.Kind.Audio) hear(t.mediaStreamTrack); });
  await room.connect(url, token); way.now = 'livekit';
  const own = mic?.getAudioTracks()[0];
  if (own) await room.localParticipant.publishTrack(own, { source: Track.Source.Microphone });
  return { close: () => { void room.disconnect(false); } };
}

const PATIENCE = 9000;
/** Straight from one browser to the other. */
function direct(): Line {
  const pc = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] }), calls = ids.me < ids.partner, ice: RTCIceCandidateInit[] = [];
  let work = Promise.resolve(), over = false;
  way.now = 'direct';
  const giveUp = () => { if (!over && line === l) { over = true; pc.close(); toServer(true); } }, wait = setTimeout(() => { if (pc.connectionState !== 'connected') giveUp(); }, PATIENCE);
  pc.onicecandidate = (e) => { if (e.candidate) signal({ kind: 'ice', data: JSON.stringify(e.candidate) }); };
  pc.ontrack = (e) => { e.track.onunmute = () => { if (!ears && !over) hear(e.track); }; if (!e.track.muted && !ears) hear(e.track); };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') giveUp(); if (pc.connectionState === 'connected' && !over) set({ line: 'open' }); };
  const own = mic?.getAudioTracks()[0];
  const add = () => { if (own) pc.addTrack(own, mic!); else pc.addTransceiver('audio', { direction: 'recvonly' }); };
  const say = async (kind: 'offer' | 'answer') => { await pc.setLocalDescription(kind === 'offer' ? await pc.createOffer() : await pc.createAnswer()); signal({ kind, data: pc.localDescription!.sdp }); };
  const l: Line = {
    close: () => { over = true; clearTimeout(wait); pc.close(); },
    signal: (m) => {
      if (m.kind === 'relay') { giveUp(); return; }
      work = work.then(async () => {
        if (over) return;
        if (m.kind === 'ice') { const c = JSON.parse(m.data) as RTCIceCandidateInit; if (pc.remoteDescription) await pc.addIceCandidate(c); else ice.push(c); return; }
        await pc.setRemoteDescription({ type: m.kind as 'offer' | 'answer', sdp: m.data });
        if (m.kind === 'offer') { if (own) pc.addTrack(own, mic!); await say('answer'); }
        for (const c of ice.splice(0)) await pc.addIceCandidate(c);
      }).catch((e: Error) => { if (!over) { console.warn('a voice signal did not fit:', e.message); } });
    },
  };
  if (calls) { add(); work = work.then(() => say('offer')).catch(giveUp); }
  return l;
}

const RATE = 48_000, FRAME = 2880; // sixty milliseconds
const WORKLET = `class Mic extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(${FRAME});this.n=0}process(i){const x=i[0][0];if(x)for(let k=0;k<x.length;k++){this.b[this.n++]=x[k];if(this.n===${FRAME}){this.port.postMessage(this.b);this.b=new Float32Array(${FRAME});this.n=0}}return true}}registerProcessor('mic',Mic)`;
/** The long way round, for networks that let nobody in: small pieces of speech through the game server. */
function toServer(sayIt: boolean) {
  if (sayIt) signal({ kind: 'relay', data: '' });
  ears?.disconnect(); ears = null;
  if (!('AudioEncoder' in window) || !('AudioDecoder' in window)) { set({ line: 'failed' }); line = { close: () => {} }; tell('Your networks do not let the two of you talk directly, and this browser knows no other way. Try Chrome, or another network.'); return; }
  const { c, into } = ear(); way.now = 'server';
  let next = 0, quiet = 0, at = 0, node: AudioWorkletNode | null = null, over = false;
  const encoder = new AudioEncoder({ error: () => { set({ line: 'failed' }); }, output: (chunk) => { if (chunk.byteLength <= SPEECH_MAX) { const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b); speak(b); } } });
  encoder.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1, bitrate: 24_000, opus: { frameDuration: 60_000 } } as AudioEncoderConfig);
  const decoder = new AudioDecoder({ error: () => { /* one lost piece is not worth a word */ }, output: (d) => {
    const x = new Float32Array(d.numberOfFrames); d.copyTo(x, { planeIndex: 0, format: 'f32-planar' });
    const b = new AudioBuffer({ length: x.length, sampleRate: d.sampleRate, numberOfChannels: 1 }); b.copyToChannel(x, 0); d.close();
    if (next < c.currentTime + 0.02 || next > c.currentTime + 0.6) next = c.currentTime + 0.14; // a little in hand for a bumpy line
    const s = new AudioBufferSourceNode(c, { buffer: b }); s.connect(into); s.start(next); next += b.duration;
  } });
  decoder.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1 });
  if (micIn) void c.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }))).then(() => {
    if (over || !micIn) return;
    node = new AudioWorkletNode(c, 'mic', { numberOfOutputs: 0 }); micIn.connect(node);
    node.port.onmessage = (e: MessageEvent<Float32Array<ArrayBuffer>>) => {
      const x = e.data; at += 60_000;
      quiet = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0) < 0.004 ? quiet + 1 : 0;
      if (quiet > 8 || encoder.state !== 'configured' || encoder.encodeQueueSize > 8) return; // silence need not travel
      const d = new AudioData({ format: 'f32-planar', sampleRate: c.sampleRate, numberOfFrames: x.length, numberOfChannels: 1, timestamp: at, data: x }); encoder.encode(d); d.close();
    };
  }).catch(() => { set({ line: 'failed' }); });
  set({ line: 'open' });
  let n = 0;
  line = {
    speech: (b) => { if (decoder.state === 'configured') decoder.decode(new EncodedAudioChunk({ type: 'key', timestamp: (n++) * 60_000, data: b })); },
    signal: () => { /* the two are through already */ },
    close: () => { over = true; if (node) { micIn?.disconnect(node); node.port.onmessage = null; } if (encoder.state !== 'closed') encoder.close(); if (decoder.state !== 'closed') decoder.close(); },
  };
}

function tick() {
  live.talk.me = get().voice === 'on' ? level(mine) : 0;
  live.talk.partner = level(ears);
  const c = audio(), p = live.partner;
  if (!c || !panner || !p) return;
  const put = (a: AudioParam, v: number) => { a.setTargetAtTime(v, c.currentTime, 0.04); };
  put(panner.positionX, p.x); put(panner.positionY, 1.6); put(panner.positionZ, p.z);
}
