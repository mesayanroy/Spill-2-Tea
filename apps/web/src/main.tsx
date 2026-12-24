import '@fontsource/young-serif/400.css';
import '@fontsource-variable/figtree/wght.css';
import './ui/style.css';
import { ROOM_IDS, findPath, walkRoute, type RoomId } from '@s2t/shared';
import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { useStore } from './store';
import { live, renderInfo } from './world';

const Shot = lazy(() => import('./dev/Shot')), PoseLab = lazy(() => import('./dev/PoseLab')), PetLab = lazy(async () => ({ default: (await import('./dev/PetLab')).PetLab }));

// Test hooks: they only read state and walk your own player.
if (new URLSearchParams(location.search).has('debug')) {
  Object.assign(window, {
    s2t: {
      live, store: useStore, info: () => renderInfo.current, rooms: ROOM_IDS,
      goTo: (to: RoomId) => { live.route = walkRoute(live.room ?? 'entry', to); return live.route.length; },
      walkTo: (x: number, z: number) => { live.route = findPath(live.me, { x, z }); return live.route.length; },
      face: (x: number, z: number, y = 1.4) => { live.me.look = Math.atan2(x - live.me.x, z - live.me.z); live.me.pitch = Math.atan2(y - 1.6, Math.hypot(x - live.me.x, z - live.me.z)); },
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <Suspense fallback={null}>{location.pathname.startsWith('/dev/shot') ? <Shot /> : location.pathname.startsWith('/dev/pose') ? <PoseLab /> : location.pathname.startsWith('/dev/pet') ? <PetLab /> : <App />}</Suspense>,
);
