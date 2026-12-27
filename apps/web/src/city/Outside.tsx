import { useEffect, useRef, useState } from 'react';
import { voiceKey } from '../net/voice';
import { bindInput, input } from '../player/input';
import { finder } from '../player/focus';
import { get, set, unlock, useStore } from '../store';
import { live } from '../world';
import { CityHud } from './CityHud';
import { lookOut, partnerOut } from './focus';
import { shoot, shutter } from './camera';
import { CitySound } from './sound';
import { wish } from '../net/session';
import { nextView } from './view';
import { World } from './world';

const lite = new URLSearchParams(location.search).get('debug') === 'lite';
/** The city, from the moment one goes out of the door until one comes home. It has a canvas and a clock of its own, and the house waits meanwhile. */
export default function Outside() {
  const ref = useRef<HTMLDivElement>(null), [turn, setTurn] = useState(0), [broken, setBroken] = useState(false), [world, setWorld] = useState<World | null>(null), quality = useStore((s) => s.quality);
  const { avatar, looks, partner } = useStore();
  useEffect(() => {
    // Each world gets a canvas of its own, because one that has lost its picture cannot be used again.
    const canvas = document.createElement('canvas'), born = performance.now(); canvas.dataset.testid = 'city'; ref.current!.append(canvas); setBroken(false);
    let w: World; try { w = new World(canvas, quality, lite); } catch (e) { console.error('the city cannot be drawn here:', e); setBroken(true); return () => { canvas.remove(); }; }
    const fail = () => { setBroken(true); }, again = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', again); setTurn((n) => n + 1); };
    // Phones take the picture away from pages in the background. It is drawn anew when one comes back, unless it breaks again at once.
    const lost = (e: Event) => { e.preventDefault(); if (performance.now() - born < 20_000) { fail(); return; } document.addEventListener('visibilitychange', again); again(); };
    canvas.addEventListener('webglcontextlost', lost); w.onFail = fail;
    const sound = new CitySound(w), free = bindInput(canvas, voiceKey); setWorld(w); (window as { city?: World }).city = w;
    finder.look = () => lookOut(w); finder.partner = partnerOut;
    finder.key = (code) => {
      const s = get(), phone = s.view === 'camera' || s.view === 'selfie';
      if (phone) { if (code === 'Space' || code === 'Enter' || code === 'KeyE') { shoot(w); return true; } if (code === 'KeyF') { set({ view: s.view === 'camera' ? 'selfie' : 'camera' }); return true; } }
      if ((phone || s.view === 'sky') && (code === 'KeyX' || code === 'Escape')) { set({ view: 'eyes' }); return !s.moment || code === 'Escape'; } // X also ends what two people do, at once, from every view
      if (code === 'KeyP') { if (phone) set({ view: 'eyes' }); unlock(); set({ panel: 'phone' }); return true; }
      if (code === 'KeyG') { set({ view: nextView(s.view, !!live.ride.me) }); return true; }
      return s.view === 'sky' && code === 'Space' && !live.ride.me.startsWith('own:');
    };
    const wheel = (e: WheelEvent) => { const v = get().view; if (v === 'behind') w.trail.far = Math.min(9, Math.max(1.4, w.trail.far * Math.exp(e.deltaY * 0.001))); else if (v === 'sky') w.sky.high = Math.min(1200, Math.max(3, w.sky.high * Math.exp(e.deltaY * 0.0012))); else if (v === 'camera' || v === 'selfie') w.phone.zoom = Math.min(v === 'camera' ? 6 : 1.8, Math.max(v === 'camera' ? 0.7 : 0.8, w.phone.zoom * Math.exp(-e.deltaY * 0.001))); };
    const press = (e: MouseEvent) => { const v = get().view; if ((v === 'camera' || v === 'selfie') && !e.button && document.pointerLockElement === canvas) shoot(w); };
    canvas.addEventListener('wheel', wheel, { passive: true }); canvas.addEventListener('mousedown', press); w.onVeil = (cloud, veil, night) => { const c = document.getElementById('cloud'), v = document.getElementById('blink'); if (c) { c.style.opacity = String(cloud); c.style.filter = `brightness(${1 - 0.86 * night})`; } if (v) v.style.opacity = String(veil); };
    return () => { canvas.removeEventListener('webglcontextlost', lost); document.removeEventListener('visibilitychange', again); free(); sound.stop(); finder.look = finder.partner = finder.key = null; canvas.removeEventListener('wheel', wheel); canvas.removeEventListener('mousedown', press); w.dispose(); canvas.remove(); setWorld(null); delete (window as { city?: World }).city; shutter.now = null; input.stick = null; live.route = []; set({ view: 'eyes', cityReady: false }); };
  }, [quality, turn]);
  const ready = useStore((s) => s.cityReady); useEffect(() => { if (ready) setBroken(false); }, [ready]); // one late piece does not matter once the city stands
  useEffect(() => { world?.dress('me', avatar, looks.me); }, [world, avatar, looks.me]);
  useEffect(() => { world?.dress('partner', partner?.avatar, looks.partner); }, [world, partner?.avatar, looks.partner]);
  return <div className="outside"><div ref={ref} className="view" />{world && <CityHud world={world} />}<Stuck broken={broken} again={() => { setTurn((n) => n + 1); }} /></div>;
}
/** Nobody is left standing before a closed curtain: when the city does not come, there is a way to try again and a way home. */
function Stuck({ broken, again }: { broken: boolean; again: () => void }) {
  const ready = useStore((s) => s.cityReady), [late, setLate] = useState(false);
  useEffect(() => { setLate(false); if (ready) return; const t = setTimeout(() => { setLate(true); }, 25_000); return () => { clearTimeout(t); }; }, [ready]);
  if (!broken && (ready || !late)) return null;
  return <div className="stuck" role="alert"><p>{broken ? 'The city could not be drawn on this device just now.' : 'The city is taking its time.'}</p><div className="choices"><button className="primary" onClick={again}>Try again</button><button onClick={() => { wish('go_in', { far: true }); }}>Go home</button></div></div>;
}
