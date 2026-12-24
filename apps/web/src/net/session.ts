import { CODE_REPLACED, INTERP_DELAY_MS, InterpBuffer, TICKS_PER_SEC, type ChatLine, type MoveMsg, type PlayerView, type Pose } from '@s2t/shared';
import { Client, type Room } from '@colyseus/sdk';
import { get, set } from '../store';
import { live } from '../world';
import { startVoice, stopVoice } from './voice';

export const SERVER = (import.meta.env.VITE_SERVER_URL as string | undefined) || 'http://localhost:2567';
const KEY = 's2t.home';
type HomeStateView = { players: Map<string, PlayerView> };
type Room_ = Room<unknown, HomeStateView>;

let room: Room_ | null = null;
let buffer = new InterpBuffer(INTERP_DELAY_MS);
let still: Pose | null = null;
let lastT = -1, lastSent = 0, last = '';

export const savedToken = (): string | null => localStorage.getItem(KEY);
export const forget = (): void => { localStorage.removeItem(KEY); };

const MESSAGES: Record<string, string> = {
  no_such_code: 'That code does not open a home. Check it with your partner: codes work once, for 48 hours.',
  slow_down: 'Too many tries. Wait ten minutes and try again.',
  signed_out: 'This browser is no longer signed in to a home.',
  bad_request: 'Please fill in your name and confirm that you are 18 or over.',
};

export async function api<T>(path: string, body: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`${SERVER}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch { throw new Error('The house server did not answer. Check your connection and try again.'); }
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw Object.assign(new Error(MESSAGES[j.error ?? ''] ?? 'Something went wrong. Please try again.'), { kind: j.error });
  return j;
}

export async function createHome(name: string, avatar: string): Promise<void> {
  const r = await api<{ token: string }>('homes', { name, avatar, adult: true });
  localStorage.setItem(KEY, r.token);
  await enter();
}
export async function joinHome(code: string, name: string, avatar: string): Promise<void> {
  const r = await api<{ token: string }>('homes/join', { code, name, avatar, adult: true });
  localStorage.setItem(KEY, r.token);
  await enter();
}

type Seat = Parameters<Client['consumeSeatReservation']>[0];
export async function enter(): Promise<void> {
  const token = savedToken();
  if (!token) return;
  set({ phase: 'entering', error: null });
  try {
    const r = await api<{ seat: Seat; memberId: string; name: string; code: string | null }>('enter', { token });
    set({ memberId: r.memberId, name: r.name, code: r.code });
    wire((await new Client(SERVER).consumeSeatReservation(r.seat)) as unknown as Room_, r.memberId);
    void startVoice(token);
  } catch (e) {
    if ((e as { kind?: string }).kind === 'signed_out') { forget(); set({ phase: 'start', error: (e as Error).message }); }
    else set({ phase: 'lost', error: (e as Error).message });
  }
}

function wire(r: Room_, me: string) {
  room = r;
  buffer = new InterpBuffer(INTERP_DELAY_MS);
  still = null; lastT = -1;
  let placed = false;
  r.onMessage<ChatLine[]>('chat_history', (chat) => set({ chat }));
  r.onMessage<ChatLine>('chat', (line) => set((s) => ({ chat: [...s.chat, line].slice(-200), unread: s.chatOpen || line.from === me ? s.unread : s.unread + 1 })));
  r.onMessage<string>('chat_deleted', (id) => set((s) => ({ chat: s.chat.filter((l) => l.id !== id) })));
  r.onMessage<{ x: number; z: number }>('correct', (p) => { live.correct = p; });
  r.onStateChange((state) => {
    const mine = state.players.get(me);
    if (mine && !placed) {
      placed = true;
      Object.assign(live.me, { x: mine.x, y: mine.y, z: mine.z, yaw: mine.yaw, look: mine.look, pitch: 0, speed: 0 });
      set({ phase: 'home', avatar: mine.avatar });
    }
    let other: PlayerView | null = null;
    state.players.forEach((p, id) => { if (id !== me) other = p; });
    const p = other as PlayerView | null, was = get().partner;
    if (!p) { if (was) { set({ partner: null }); buffer = new InterpBuffer(INTERP_DELAY_MS); still = null; lastT = -1; } return; }
    if (!was || was.online !== p.online || was.name !== p.name || was.avatar !== p.avatar) set({ partner: { name: p.name, avatar: p.avatar, online: p.online }, code: null });
    if (p.t !== lastT) {
      lastT = p.t;
      still = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, look: p.look, pitch: p.pitch, speed: p.speed };
      if (p.t > 0) buffer.push(still, p.t, performance.now());
    }
  });
  r.onDrop(() => set({ reconnecting: true }));
  r.onReconnect(() => { set({ reconnecting: false }); last = ''; });
  r.onLeave((code) => {
    if (room !== r) return;
    room = null;
    stopVoice();
    set({ reconnecting: false, partner: null, phase: code === CODE_REPLACED ? 'replaced' : 'lost', error: null });
    document.exitPointerLock();
  });
  r.send('hello');
}

export const partnerPose = (now: number): Pose | null => buffer.at(now) ?? still;

/** Called every frame. Sends 15 times a second while something changes, and once a second otherwise. */
export function sendMove(now: number): void {
  if (!room || get().reconnecting || now - lastSent < 1000 / TICKS_PER_SEC) return;
  const m = live.me, f = (v: number) => Math.round(v * 1000) / 1000;
  const msg: Omit<MoveMsg, 't'> = {
    x: f(m.x), y: f(m.y), z: f(m.z), yaw: f(m.yaw), look: f(m.look), pitch: f(m.pitch), speed: f(m.speed),
    motion: Math.abs(m.speed) > 1.6 ? 'hurry' : m.speed ? 'walk' : 'idle',
  };
  const key = JSON.stringify(msg);
  if (key === last && now - lastSent < 1000) return;
  last = key; lastSent = now;
  room.send('move', { ...msg, t: Math.round(performance.timeOrigin + now) });
}

export const say = (text: string): void => { room?.send('chat', { text }); };
export const unsay = (id: string): void => { room?.send('chat_delete', id); };
export const debugRoom = (): Room_ | null => room;
