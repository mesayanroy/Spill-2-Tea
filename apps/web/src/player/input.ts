import { SETS, SET_IDS, objectById, type SetId } from '@s2t/shared';
import { get, set, tell, unlock } from '../store';
import { stopAll, wish } from '../net/session';
import { aiming } from '../house/Things';
import { guardTo, hold, inGame, letGo, myTurn, press } from '../play/play';
import { finder, look, withPartner, type Choice, type Focus } from './focus';
import { live } from '../world';

const keys = new Set<string>();
export const input = { dx: 0, dy: 0, /** The thumb on the glass: which way, and how far out. */ stick: null as { x: number; z: number; hurry: boolean; slow: number } | null, /** Running with the thumb: from the button until the thumb rests. */ run: false, /** When a jump was asked for. */ hop: 0 };
/** Whether a key is held down right now, for what is not walking. */
export const down = (code: string): boolean => !still() && keys.has(code);
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '');
const still = () => !!get().panel || !!wheel.now;

const ahead = () => keys.has('KeyW') || keys.has('ArrowUp');
export const axis = (): { x: number; z: number; hurry: boolean; run?: boolean; slow?: number } => (still() ? { x: 0, z: 0, hurry: false } : input.stick && !inGame() ? { ...input.stick, run: input.run } : {
  run: ahead() && keys.has('Space'),
  x: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
  z: (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0),
  hurry: keys.has('ShiftLeft') || keys.has('ShiftRight'),
});

/** The ring of choices: hold the key, push the mouse towards one, let go. Or press its number. */
export type Wheel = { name: string; choices: Choice[]; picked: number };
export const wheel = { now: null as Wheel | null, key: '', x: 0, y: 0, listeners: new Set<() => void>() };
const show = (w: Wheel | null, key = '') => { wheel.now = w; wheel.key = key; wheel.x = wheel.y = 0; for (const f of wheel.listeners) f(); };
export const openWheel = (f: Focus | null, key: string): void => { if (f?.choices.length) show({ name: f.name, choices: f.choices, picked: -1 }, key); };
export const choose = (i: number): void => { const c = wheel.now?.choices[i]; show(null); c?.run(); };
export const closeWheel = (): void => { show(null); };
function push(dx: number, dy: number) {
  const w = wheel.now!;
  wheel.x = Math.max(-90, Math.min(90, wheel.x + dx)); wheel.y = Math.max(-90, Math.min(90, wheel.y + dy));
  const picked = Math.hypot(wheel.x, wheel.y) < 28 ? -1 : Math.round((Math.atan2(wheel.x, -wheel.y) / (Math.PI * 2) + 1) * w.choices.length) % w.choices.length;
  if (picked !== w.picked) { wheel.now = { ...w, picked }; for (const f of wheel.listeners) f(); }
}

/** What a remote control would be for in this room: what is playing, or else the first there is. */
export function setHere(): SetId | null {
  const here = SET_IDS.filter((id) => objectById(id)!.room === live.room);
  return here.find((id) => SETS[id].with.some((x) => live.on.get(x))) ?? here[0] ?? null;
}

/** Milliseconds until a key counts as held. */
const TAP = 280;

export function bindInput(canvas: HTMLElement, onVoice: () => void): () => void {
  let held = 0, pressed = 0, space = 0;
  const press_ = (e: KeyboardEvent) => {
    if (typing()) return;
    const s = get();
    if (!s.panel && !wheel.now && (e.code === 'KeyX' || e.code === 'Escape') && finder.key?.(e.code)) return;
    if (e.code === 'Escape' && (s.panel || wheel.now)) { if (s.panel !== 'work') set({ panel: null }); closeWheel(); return; }
    if (e.repeat) return;
    if (e.code === 'KeyX') { closeWheel(); if (s.panel === 'work') set({ panel: null, work: null }); stopAll(); return; }
    if (s.asked && (e.code === 'KeyY' || e.code === 'KeyN')) { wish('answer', { id: s.asked.id, yes: e.code === 'KeyY' }); set({ asked: null }); return; }
    const digit = /^Digit([1-9])$/.exec(e.code);
    if (wheel.now && digit) { choose(Number(digit[1]) - 1); return; }
    if ((s.panel === 'map' && e.code === 'KeyM') || (s.panel === 'leave' && e.code === 'KeyL') || (s.panel === 'remote' && e.code === 'KeyF') || (s.panel === 'phone' && e.code === 'KeyP')) { set({ panel: null }); return; }
    if (s.panel) return;
    if (finder.key?.(e.code)) { e.preventDefault(); keys.clear(); return; } // the phone and the view from above, out in the city
    if (inGame()) { if (e.code === 'Space') { e.preventDefault(); if (myTurn()) hold(); else guardTo('up'); } const way = ({ KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up' } as const)[e.code as 'KeyA']; if (way) guardTo(way); if (way || e.code === 'Space' || e.code === 'KeyS' || e.code === 'ArrowDown') return; }
    if (e.code === 'Space') { // alone it is a jump, held together with walking ahead it is a run
      if (e.isTrusted && !s.locked && document.activeElement instanceof HTMLButtonElement) return; // that one is meant for the button
      e.preventDefault(); space = e.timeStamp;
      if (input.stick && input.stick.z > 0.3) input.run = !input.run; else if (!ahead()) input.hop = performance.now();
    }
    keys.add(e.code);
    if (e.code === 'KeyT') { e.preventDefault(); keys.clear(); unlock(); set({ chatOpen: true, unread: 0 }); }
    if (e.code === 'KeyC' && s.pet && !s.zone) { e.preventDefault(); keys.clear(); set({ commanding: true }); }
    if (e.code === 'KeyR') aiming.turn++;
    if (e.code === 'KeyV') onVoice();
    if (e.code === 'KeyM') { unlock(); keys.clear(); set({ panel: 'map' }); }
    if (e.code === 'KeyP' && !s.zone) { unlock(); keys.clear(); set({ panel: 'phone', app: '' }); }
    if (e.code === 'KeyL') { unlock(); keys.clear(); set({ panel: 'leave' }); }
    if (e.code === 'KeyF' && !s.zone) { const near = setHere(); if (near) { unlock(); keys.clear(); set({ panel: 'remote', remote: near }); } else tell('The remote works in the living room and in the ball room.'); }
    if (e.code === 'KeyH') set({ help: !s.help });
    if (e.code === 'KeyB') { unlock(); keys.clear(); set({ panel: 'bag' }); }
    if (e.code === 'KeyE' && !wheel.now) { const f = look(); pressed = e.timeStamp; if (f) held = window.setTimeout(() => { held = 0; openWheel(look(), 'KeyE'); }, f.choices.length > 1 ? TAP : 1e7); }
    if (e.code === 'KeyQ') { if (wheel.now) closeWheel(); else openWheel(withPartner(), 'KeyQ'); }
  };
  const up = (e: KeyboardEvent) => {
    keys.delete(e.code);
    if (e.code === 'Space') { letGo(); if (space && e.isTrusted && ahead() && e.timeStamp - space < 170) input.hop = performance.now(); space = 0; } // a short press while walking is a jump too
    if (wheel.now && e.code === wheel.key && wheel.now.picked >= 0) { choose(wheel.now.picked); return; } // with nothing picked it stays open for the numbers
    // When the picture stutters the ring can open although the key was only tapped. What counts is when the key itself went down and up.
    if (e.code === 'KeyE' && wheel.now && wheel.key === 'KeyE' && pressed && e.timeStamp - pressed < TAP) { choose(0); return; }
    if (e.code === 'KeyE' && held) { clearTimeout(held); held = 0; look()?.choices[0]?.run(); }
  };
  const blur = () => { keys.clear(); input.run = false; press.from = 0; }, mouse = (e: MouseEvent) => { if (e.button || !inGame() || document.pointerLockElement !== canvas) return; if (e.type === 'mouseup') letGo(); else if (myTurn()) hold(); else guardTo('up'); };
  const move = (e: MouseEvent) => {
    if (document.pointerLockElement !== canvas) return;
    if (wheel.now) push(e.movementX, e.movementY); else { input.dx += e.movementX; input.dy += e.movementY; }
  };
  const lock = () => set({ locked: document.pointerLockElement === canvas });
  const click = () => { if (wheel.now) { if (wheel.now.picked >= 0) choose(wheel.now.picked); else closeWheel(); return; } if (!document.pointerLockElement && !get().touch) void Promise.resolve(canvas.requestPointerLock()).catch(() => {}); };
  addEventListener('keydown', press_); addEventListener('keyup', up); addEventListener('blur', blur);
  document.addEventListener('mousemove', move); document.addEventListener('pointerlockchange', lock);
  canvas.addEventListener('click', click); addEventListener('mousedown', mouse); addEventListener('mouseup', mouse);
  return () => {
    removeEventListener('keydown', press_); removeEventListener('keyup', up); removeEventListener('blur', blur);
    document.removeEventListener('mousemove', move); document.removeEventListener('pointerlockchange', lock);
    canvas.removeEventListener('click', click); removeEventListener('mousedown', mouse); removeEventListener('mouseup', mouse); keys.clear(); clearTimeout(held); closeWheel();
  };
}
