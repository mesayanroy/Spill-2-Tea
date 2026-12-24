import type { ChatLine } from '@s2t/shared';
import { create } from 'zustand';
import { chosenQuality, type Quality } from './quality';

export type Phase = 'start' | 'entering' | 'home' | 'replaced' | 'lost';
export type Partner = { name: string; avatar: string; online: boolean };
export type Tod = 'dawn' | 'day' | 'golden' | 'night';

type State = {
  phase: Phase; error: string | null; reconnecting: boolean;
  memberId: string | null; name: string; avatar: string; code: string | null;
  partner: Partner | null; chat: ChatLine[]; chatOpen: boolean; unread: number;
  voice: 'off' | 'connecting' | 'on' | 'muted' | 'denied' | 'unavailable';
  tod: Tod; quality: Quality; locked: boolean; help: boolean; ready: boolean;
};

export const useStore = create<State>(() => ({
  phase: 'start', error: null, reconnecting: false, memberId: null, name: '', avatar: '', code: null,
  partner: null, chat: [], chatOpen: false, unread: 0, voice: 'off', tod: 'golden', quality: chosenQuality() ?? 'medium', locked: false, help: true, ready: false,
}));
export const set = useStore.setState;
export const get = useStore.getState;
