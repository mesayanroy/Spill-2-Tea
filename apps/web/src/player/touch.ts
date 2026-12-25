import { get, set } from '../store';
import { input } from './input';

/** Whether fingers steer the game. A tablet or phone says so at once; on a laptop with a touch screen the last thing used decides. */
const lockable = 'requestPointerLock' in HTMLElement.prototype, fingers = () => matchMedia('(pointer: coarse)').matches || !lockable;
export function watchTouch(): () => void {
  const seen = (e: PointerEvent) => { const touch = e.pointerType === 'touch' || !lockable; if (touch !== get().touch && (touch || !fingers())) set({ touch }); };
  // Above a keyboard on the screen only part of the page can be seen. Panels keep to that part.
  const view = () => { const v = visualViewport; document.documentElement.style.setProperty('--seen', `${v?.height ?? innerHeight}px`); document.documentElement.style.setProperty('--seen-top', `${v?.offsetTop ?? 0}px`); };
  set({ touch: fingers() }); view();
  addEventListener('pointerdown', seen, true); visualViewport?.addEventListener('resize', view); visualViewport?.addEventListener('scroll', view); addEventListener('resize', view);
  return () => { removeEventListener('pointerdown', seen, true); visualViewport?.removeEventListener('resize', view); visualViewport?.removeEventListener('scroll', view); removeEventListener('resize', view); };
}

/** A button on the glass is a key: whatever a key can do, a finger can do too, and nothing has to be built twice. */
export const key = (type: 'keydown' | 'keyup', code: string): void => { dispatchEvent(new KeyboardEvent(type, { code, bubbles: true })); };
export const tap = (code: string): void => { key('keydown', code); key('keyup', code); };

/** The finger that opened a panel must not also press what appears underneath it. Listeners on the element itself still hear it after it is gone. */
export const noGhost = (el: HTMLElement | null): (() => void) | undefined => {
  if (!el) return;
  const stop = (e: Event) => { if (e.cancelable) e.preventDefault(); };
  el.addEventListener('touchstart', stop, { passive: false }); el.addEventListener('touchend', stop, { passive: false });
  return () => { setTimeout(() => { el.removeEventListener('touchstart', stop); el.removeEventListener('touchend', stop); }, 1000); };
};
/** Phones go dark when nobody touches them, also in the middle of a film together. */
export function stayAwake(): () => void {
  let lock: WakeLockSentinel | null = null, gone = false;
  const ask = () => { if (document.hidden || gone) return; void (navigator as { wakeLock?: WakeLock }).wakeLock?.request('screen').then((l) => { lock = l; if (gone) void l.release(); }, () => { /* not allowed just now */ }); };
  ask(); document.addEventListener('visibilitychange', ask);
  return () => { gone = true; document.removeEventListener('visibilitychange', ask); void lock?.release(); };
}

const FOV = (68 * Math.PI) / 180, PER_PIXEL = 0.0021, SWIPE = 2.5;
export const drag = (dx: number, dy: number): void => { input.dx += dx * SWIPE; input.dy += dy * SWIPE; };
/** Turns the head towards the place that was tapped. */
export function lookAtPoint(x: number, y: number): void {
  const half = innerHeight / 2 / Math.tan(FOV / 2), dx = Math.atan((x - innerWidth / 2) / half) / PER_PIXEL, dy = Math.atan((y - innerHeight / 2) / half) / PER_PIXEL, t0 = performance.now();
  let done = 0;
  const step = () => { const t = Math.min(1, (performance.now() - t0) / 260), k = t * t * (3 - 2 * t); input.dx += dx * (k - done); input.dy += dy * (k - done); done = k; if (t < 1) requestAnimationFrame(step); };
  step();
}

/** The whole screen, lying on its side, where the device allows it. iPhones do not, and there turning the phone is enough. */
export const canFill = (): boolean => !!document.documentElement.requestFullscreen && document.fullscreenEnabled;
export async function fillScreen(): Promise<void> {
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch { /* then it stays as it is */ }
}
