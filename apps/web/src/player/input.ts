import { get, set } from '../store';

const keys = new Set<string>();
export const input = { dx: 0, dy: 0 };
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '');

export const axis = (): { x: number; z: number; hurry: boolean } => ({
  x: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
  z: (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0),
  hurry: keys.has('ShiftLeft') || keys.has('ShiftRight'),
});

export function bindInput(canvas: HTMLElement, onMute: () => void): () => void {
  const down = (e: KeyboardEvent) => {
    if (typing()) return;
    keys.add(e.code);
    if (e.code === 'KeyT') { e.preventDefault(); keys.clear(); document.exitPointerLock(); set({ chatOpen: true, unread: 0 }); }
    if (e.code === 'KeyV' && !e.repeat) onMute();
    if (e.code === 'KeyH' && !e.repeat) set({ help: !get().help });
  };
  const up = (e: KeyboardEvent) => keys.delete(e.code);
  const blur = () => keys.clear();
  const move = (e: MouseEvent) => { if (document.pointerLockElement === canvas) { input.dx += e.movementX; input.dy += e.movementY; } };
  const lock = () => set({ locked: document.pointerLockElement === canvas });
  const click = () => { if (!document.pointerLockElement) void Promise.resolve(canvas.requestPointerLock()).catch(() => {}); };
  addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', blur);
  document.addEventListener('mousemove', move); document.addEventListener('pointerlockchange', lock);
  canvas.addEventListener('click', click);
  return () => {
    removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', blur);
    document.removeEventListener('mousemove', move); document.removeEventListener('pointerlockchange', lock);
    canvas.removeEventListener('click', click); keys.clear();
  };
}
