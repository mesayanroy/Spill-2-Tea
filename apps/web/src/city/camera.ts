import { sendPhoto } from '../net/session';
import { get, tell } from '../store';
import { keep, pieces, type Photo } from './album';
import { snapSound } from './sound';
import type { World } from './world';

/** The last picture taken, for the little window beside the button. */
export const shutter = { now: null as Photo | null, listeners: new Set<() => void>(), flash: 0 };
/** Takes a picture of what the phone sees and keeps it in this browser. */
export function shoot(w: World): void {
  const t = performance.now(); if (t - shutter.flash < 500) return; shutter.flash = t; snapSound();
  const s = get(), title = w.placeName(), p: Photo = { id: crypto.randomUUID(), at: Date.now(), title, city: w.city, from: s.name || 'me', data: w.snap(s.view === 'selfie') };
  shutter.now = p; for (const f of shutter.listeners) f(); void keep(p).then((ok) => { if (!ok) tell('This browser keeps no pictures in private windows.'); });
}
/** Sends a picture to the other, in pieces, not all at once. */
export async function send(p: Photo): Promise<void> {
  const s = get(); if (!s.partner?.online) { tell('They have to be here to get it.'); return; }
  for (const [k, m] of pieces({ ...p, id: crypto.randomUUID() }).entries()) { sendPhoto(m); if (k % 6 === 5) await new Promise((r) => setTimeout(r, 120)); } tell(`Sent to ${s.partner.name}.`);
}
