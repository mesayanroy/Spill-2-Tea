import { z } from 'zod';

export const ROOM_NAME = 'home';
export const TICKS_PER_SEC = 15;
export const INTERP_DELAY_MS = 120;
export const RECONNECT_SECONDS = 60;

/** No I, L, O, U, 0 or 1: easy to read out over the phone. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export const CODE_LENGTH = 6;
export const normaliseCode = (s: string): string => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const isCode = (s: string): boolean =>
  s.length === CODE_LENGTH && [...s].every((c) => CODE_ALPHABET.includes(c));

export const MOTIONS = ['idle', 'walk', 'hurry', 'turn_l', 'turn_r'] as const;
export type Motion = (typeof MOTIONS)[number];

const coord = z.number().finite().min(-20).max(70);
export const MoveMsg = z.object({
  x: coord, y: z.number().finite().min(-5).max(6), z: coord,
  /** Body heading and view direction, radians. */
  yaw: z.number().finite(), look: z.number().finite(), pitch: z.number().finite().min(-1.6).max(1.6),
  /** Metres per second along the body heading. Negative walks backwards. */
  motion: z.enum(MOTIONS), speed: z.number().finite().min(-4).max(4),
  /** Sender's clock in milliseconds, for smooth playback on the other side. */
  t: z.number().finite().min(0).max(1e13),
});
export type MoveMsg = z.infer<typeof MoveMsg>;

export const ChatMsg = z.object({ text: z.string().trim().min(1).max(500) });
export type ChatMsg = z.infer<typeof ChatMsg>;
export type ChatLine = { id: string; from: string; name: string; text: string; at: number };

/** Close code when the same person opens the house somewhere else. */
export const CODE_REPLACED = 4100;

export type PlayerView = {
  name: string; avatar: string; x: number; y: number; z: number; yaw: number; look: number; pitch: number;
  speed: number; motion: string; t: number; online: boolean;
};

export const WALK_SPEED = 1.35;
/** There is no run clip in the avatar set, and a walk played faster than this looks silly. */
export const HURRY_SPEED = 2.1;
