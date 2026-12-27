import '@fontsource/young-serif/400.css';
import '@fontsource-variable/figtree/wght.css';
import './ui/style.css';
import './city/city.css';
import { ROOM_IDS, findPath, walkRoute, type RoomId } from '@s2t/shared';
import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { useStore } from './store';
import { live, renderInfo } from './world';
import { door } from './scene/Warmup';
import { bands, gameBand, steps } from './sound/Sounds';
import { audio } from './sound/out';
import { way } from './net/voice';
import { debugRoom, wish } from './net/session';
import { guide } from './player/guide';

const Shot = lazy(() => import('./dev/Shot')), PoseLab = lazy(() => import('./dev/PoseLab')), PetLab = lazy(async () => ({ default: (await import('./dev/PetLab')).PetLab }));
const CityLab = lazy(async () => ({ default: (await import('./dev/CityLab')).CityLab }));
const LifeLab = lazy(async () => ({ default: (await import('./dev/LifeLab')).LifeLab }));

// Test hooks: they only read state and walk your own player.
if (new URLSearchParams(location.search).has('debug')) {
  Object.assign(window, {
    s2t: {
      live, store: useStore, sound: { steps, bands, gameBand, state: () => audio()?.state ?? 'none' }, way, guide, wish, seen: () => { const p = [...(debugRoom()?.state.players.values() ?? [])]; return p.map((q) => ({ x: q.cx, y: q.cy, z: q.cz, zone: q.zone, ride: q.ride })); }, info: () => renderInfo.current, rooms: ROOM_IDS, stage: () => door.stage,
      /** An hour of the day and rain from 0 to 1, on this screen only. Null gives them back to the house. */
      sky: (hour: number | null, rain: number | null = null) => { Object.assign(live.forced, { hour, rain }); },
      goTo: (to: RoomId) => { live.route = walkRoute(live.room ?? 'entry', to); return live.route.length; },
      walkTo: (x: number, z: number) => { live.route = findPath(live.me, { x, z }); return live.route.length; },
      face: (x: number, z: number, y = 1.4) => { live.me.look = Math.atan2(x - live.me.x, z - live.me.z); live.me.pitch = Math.atan2(y - 1.6, Math.hypot(x - live.me.x, z - live.me.z)); },
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <Suspense fallback={null}>{location.pathname.startsWith('/dev/shot') ? <Shot /> : location.pathname.startsWith('/dev/pose') ? <PoseLab /> : location.pathname.startsWith('/dev/pet') ? <PetLab /> : location.pathname.startsWith('/dev/life') ? <LifeLab /> : location.pathname.startsWith('/dev/city') ? <CityLab /> : <App />}</Suspense>,
);
