import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { Suspense, useEffect } from 'react';
import { Partner } from './avatar/Partner';
import { House } from './house/House';
import { Sky } from './house/Sky';
import { enter, savedToken } from './net/session';
import { Colliders, Player } from './player/Player';
import { QUALITY } from './quality';
import { AutoQuality } from './scene/AutoQuality';
import { Effects } from './scene/Effects';
import { useStore } from './store';
import { Hud } from './ui/Hud';
import { Notice, Start } from './ui/Start';

/** Tests of rules and networking run several houses at once on one graphics chip, so they ask for a plain picture. */
const lite = new URLSearchParams(location.search).get('debug') === 'lite';

export function App() {
  const phase = useStore((s) => s.phase), quality = useStore((s) => s.quality);
  useEffect(() => { if (savedToken()) void enter(); }, []);
  return (
    <>
      {phase === 'home' && (
        <>
          <Canvas shadows={lite ? false : 'percentage'} dpr={lite ? 0.4 : Math.min(devicePixelRatio, QUALITY[quality].dpr)} gl={{ antialias: false, powerPreference: 'high-performance' }}
            camera={{ fov: 68, near: 0.06, far: 220, position: [41.6, 1.6, 20.3] }}>
            <Suspense fallback={null}>
              <Physics gravity={[0, -9.81, 0]}>
                <Colliders />
                <Player />
              </Physics>
              <Partner />
              <House />
              <Sky />
              {!lite && <Effects />}
              {!lite && <AutoQuality />}
            </Suspense>
          </Canvas>
          <Hud />
        </>
      )}
      {phase === 'start' && <Start />}
      {(phase === 'entering' || phase === 'replaced' || phase === 'lost') && <Notice />}
    </>
  );
}
