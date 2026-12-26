import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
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
import { set, useStore } from './store';
import { Hud } from './ui/Hud';
import { Notice, SignIn, Start } from './ui/Start';

const Outside = lazy(() => import('./city/Outside')), Landing = lazy(() => import('./landing/Landing'));
/** Whoever follows an invitation, or only reloads the page in the middle of a game, has no need of the first page. */
const PLAYING = 's2t.playing', here = new URLSearchParams(location.search), straightIn = here.has('code') || here.has('debug') || here.has('error') || location.hash.includes('access_token') || sessionStorage.getItem(PLAYING) === '1';
/** Tests of rules and networking run several houses at once on one graphics chip, so they ask for a plain picture. */
const lite = new URLSearchParams(location.search).get('debug') === 'lite';

export function App() {
  const phase = useStore((s) => s.phase), quality = useStore((s) => s.quality), out = useStore((s) => !!s.zone);
  // While I am in the city the house stands still behind it. Small devices have no memory for both, and open the house again when I come home.
  const been = useRef(false); if (phase !== 'home') been.current = false; else if (!out) been.current = true; const house = !out || (been.current && quality !== 'low');
  useEffect(() => { if (!house) { been.current = false; set({ ready: false }); } }, [house]);
  const [playing, play] = useState(straightIn);
  useEffect(() => { if (playing) void arrive(); }, [playing]);
  useEffect(() => { if (phase === 'home') sessionStorage.setItem(PLAYING, '1'); else if (phase === 'left' || phase === 'start') sessionStorage.removeItem(PLAYING); }, [phase]);
  useEffect(() => { const quiet = watchSound(), still = watchTouch(); return () => { quiet(); still(); }; }, []);
  return (
    <>
      {phase === 'home' && (
        <>
          {house && <Canvas frameloop={out ? 'never' : 'always'} style={out ? { visibility: 'hidden' } : undefined} shadows={lite ? false : 'percentage'} dpr={lite ? 0.4 : Math.min(devicePixelRatio, sharpness(quality))} gl={{ antialias: false, powerPreference: 'high-performance' }}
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
          </Canvas>}
          {out ? <Suspense fallback={<div className="hud"><div className="veil"><p>Out of the door</p></div></div>}><Outside /></Suspense> : <Hud />}
        </>
      )}
      {!straightIn && phase !== 'home' && phase !== 'left' && <Suspense fallback={null}><Landing open={playing} onPlay={() => { play(true); }} /></Suspense>}
      {playing && <>
      {(phase === 'sign_in' || phase === 'link_sent') && <SignIn />}
      {phase === 'start' && <Start />}
      {['checking', 'entering', 'asking', 'replaced', 'lost', 'left'].includes(phase) && <Notice />}
      </>}
    </>
  );
}
