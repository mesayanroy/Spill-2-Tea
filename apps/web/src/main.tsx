import '@fontsource/young-serif/400.css';
import '@fontsource-variable/figtree/wght.css';
import './ui/style.css';
import { ROOM_IDS, walkRoute, type RoomId } from '@s2t/shared';
import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { useStore } from './store';
import { live, renderInfo } from './world';

const Shot = lazy(() => import('./dev/Shot'));

// Test hooks: they only read state and walk your own player.
if (new URLSearchParams(location.search).has('debug')) {
  Object.assign(window, {
    s2t: {
      live, store: useStore, info: () => renderInfo.current, rooms: ROOM_IDS,
      goTo: (to: RoomId) => { live.route = walkRoute(live.room ?? 'entry', to); return live.route.length; },
    },
  });
}

createRoot(document.getElementById('root')!).render(
  location.pathname.startsWith('/dev/shot') ? <Suspense fallback={null}><Shot /></Suspense> : <App />,
);
