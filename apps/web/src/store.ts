import type { Asked, ChatLine, Doorstep, JobId, LifeView, Look, NoteRead, PetCard, TaskView, Unwrapped, WorkResult } from '@s2t/shared';
import { LOOK_START, type Meet, type SetId } from '@s2t/shared';
import { create } from 'zustand';
import { autoQuality, chosenQuality, type Quality } from './quality';

export type Phase = 'checking' | 'sign_in' | 'link_sent' | 'start' | 'asking' | 'entering' | 'home' | 'replaced' | 'lost' | 'left';
export type Partner = { name: string; avatar: string; online: boolean; asleep: boolean };

export type Panel = 'shop' | 'wrap' | 'bag' | 'work' | 'result' | 'unwrapped' | 'rate' | 'menu' | 'adopt' | 'pet' | 'note' | 'note_read' | 'fetch' | 'recipes' | 'closet' | 'map' | 'remote' | 'leave'
  /** Out in the city. */ | 'order' | 'goods' | 'flats' | 'tickets' | 'bank' | 'postcard' | 'phone' | 'cities' | 'showroom' | 'garage' | 'tasks' | 'jobs' | 'exam' | 'news' | 'telling' | null;
export type Goal = { x: number; z: number; name: string; /** Follows the partner about. */ partner?: boolean };
type State = {
  phase: Phase; error: string | null; reconnecting: boolean;
  memberId: string | null; name: string; avatar: string;
  /** How each of the two looks, and what is being tried on in front of the wardrobe. */
  looks: { me: Look; partner: Look }; draft: { avatar: string; look: Look; near: boolean } | null;
  partner: Partner | null; chat: ChatLine[]; chatOpen: boolean; unread: number;
  /** My side of the voice chat, whether the partner has joined, and whether the two are through to each other. */
  voice: 'off' | 'asking' | 'on' | 'muted' | 'denied'; theirVoice: boolean; line: 'none' | 'connecting' | 'open' | 'failed';
  /** How loud the house is for me, 0 to 1. */
  volume: number;
  /** What is on, and what the remote control in my hand is for. */
  sets: Record<SetId, { on: boolean; station: string }>; remote: SetId;
  /** Where I asked to be shown the way to. */
  goal: Goal | null; /** Where the way begins, when that is not where I am. */ start: Goal | null;
  /** The city I am out in, or '' at home, and that of the partner. */
  zone: string; partnerZone: string; /** What we have called, or ride in, as JSON. */ trip: string; ride: string; cleared: boolean; /** Which vehicles we have and where, so that the screen hears of changes. */ fleet: string; /** The shift I am on, and that of my partner, as JSON. */ shift: string; theirShift: string;
  /** The shop, or the flat, a panel is about. */
  shop: string; flat: string; /** Which part of the phone to open at once. */ app: string; /** Out in the city: through my own eyes, from behind myself, from above, or through the camera of the phone. In the house it is always 'eyes'. */ view: 'eyes' | 'behind' | 'sky' | 'camera' | 'selfie'; cityReady: boolean;
  /** Whose home it was that I just walked out of. */
  homeOf: string; /** Only a break, or out of the room itself. */ gone: 'break' | 'room';
  /** What the last thing we did was good for, shown for a moment. */
  gains: { health: number; love: number; trust: number; id: number } | null;
  /** The partner asks me to come somewhere. */
  meet: Meet | null;
  /** Everybody's part of the world, and that of the house. */
  zones: { me: string; partner: string; house: string }; rainy: boolean; raining: boolean;
  quality: Quality; /** Fingers on glass instead of keys and a mouse. */ touch: boolean; locked: boolean; help: boolean; ready: boolean;
  /** The pet, once there is one, and whether the line for commands is open. */
  pet: PetCard | null; commanding: boolean;
  /** The object a note is being written for, and the note being read. */
  writing: string; reading: NoteRead | null;
  life: LifeView | null; door: Doorstep; panel: Panel; note: { text: string; id: number } | null;
  asked: Asked | null; waiting: { id: string; action: string; until: number } | null;
  /** What the two are doing together now, for the screen. */
  moment: string | null; seated: boolean; busy: string; cooking: { recipe: string; step: number; stepAt: number; mine: boolean } | null;
  work: { session: string; job: JobId; tasks: TaskView[] } | null; result: WorkResult | null; unwrapped: Unwrapped | null; rate: { meal: string; cook: string } | null;
};

export const useStore = create<State>(() => ({
  phase: 'checking', error: null, reconnecting: false, memberId: null, name: '', avatar: '',
  looks: { me: LOOK_START, partner: LOOK_START }, draft: null, partner: null, chat: [], chatOpen: false, unread: 0, voice: 'off', theirVoice: false, line: 'none', volume: Number(localStorage.getItem('s2t.volume') ?? 0.7) || 0, remote: 'tv', goal: null, start: null, zone: '', partnerZone: '', trip: '', ride: '', cleared: false, fleet: '', shift: '', theirShift: '', shop: '', flat: '', app: '', view: 'eyes', cityReady: false, homeOf: '', gone: 'break', gains: null, meet: null,
  sets: { tv: { on: false, station: '' }, speaker_1: { on: false, station: '' }, gramophone: { on: false, station: '' } }, zones: { me: 'UTC', partner: 'UTC', house: 'UTC' }, rainy: true, raining: false, quality: chosenQuality() ?? autoQuality() ?? 'medium', touch: false, locked: false, help: true, ready: false,
  pet: null, commanding: false, writing: '', reading: null, life: null, door: { code: null, asking: null }, panel: null, note: null, asked: null, waiting: null, moment: null, seated: false, busy: '', cooking: null, work: null, result: null, unwrapped: null, rate: null,
}));
export const set = useStore.setState;
export const get = useStore.getState;

let notes = 0;
/** A line at the bottom of the screen that fades by itself. */
export const tell = (text: string): void => { set({ note: { text, id: ++notes } }); };
/** Gives the mouse pointer back, for a panel. Phones and tablets have none, and some do not even know the word. */
export const unlock = (): void => { if (document.pointerLockElement) document.exitPointerLock(); };
