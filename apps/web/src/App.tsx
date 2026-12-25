import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { Suspense, useEffect } from 'react';
import { Partner } from './avatar/Partner';
import { Pet } from './pet/Pet';
import { Stage } from './avatar/Stage';
import { House } from './house/House';
import { ThingColliders, Things } from './house/Things';
import { GymMoves } from './house/GymMoves';
import { Moving } from './house/Moving';
import { Games } from './play/Games';
import { Sky } from './house/Sky';
import { arrive } from './net/session';
import { watchTouch } from './player/touch';
import { Colliders, Player } from './player/Player';
import { sharpness } from './quality';
import { AutoQuality } from './scene/AutoQuality';
import { Effects } from './scene/Effects';
import { Warmup } from './scene/Warmup';
import { Arrows } from './scene/Arrows';
import { Sounds } from './sound/Sounds';
import { watchSound } from './sound/out';
import { useStore } from './store';
import { Hud } from './ui/Hud';
import { Notice, SignIn, Start } from './ui/Start';

/** Tests of rules and networking run several houses at once on one graphics chip, so they ask for a plain picture. */
const lite = new URLSearchParams(location.search).get('debug') === 'lite';

export function App() {
  const phase = useStore((s) => s.phase), quality = useStore((s) => s.quality);
  useEffect(() => { void arrive(); const quiet = watchSound(), still = watchTouch(); return () => { quiet(); still(); }; }, []);
  return (
    <>
      {phase === 'home' && (
        <>
          <Canvas shadows={lite ? false : 'percentage'} dpr={lite ? 0.4 : Math.min(devicePixelRatio, sharpness(quality))} gl={{ antialias: false, powerPreference: 'high-performance' }}
            camera={{ fov: 68, near: 0.06, far: 220, position: [41.6, 1.6, 20.3] }}>
            <Suspense fallback={null}>
              <Physics gravity={[0, -9.81, 0]}>
                <Colliders />
                <ThingColliders />
                <Player />
              </Physics>
              <Partner effects={!lite} />
              <Pet effects={!lite} />
              <Stage />
              <Things />
              <Moving />
              <GymMoves />
              <Games />
              <Arrows />
              <Sounds />
              <House />
              <Sky />
              <Warmup effects={!lite} />
              {!lite && <Effects />}
              {!lite && <AutoQuality />}
            </Suspense>
          </Canvas>
          <Hud />
        </>
      )}
      {(phase === 'sign_in' || phase === 'link_sent') && <SignIn />}
      {phase === 'start' && <Start />}
      {['checking', 'entering', 'asking', 'replaced', 'lost', 'left'].includes(phase) && <Notice />}
    </>
  );
}
