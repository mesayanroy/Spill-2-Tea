import { skyAt } from '@s2t/shared';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { QUALITY } from '../quality';
import { useStore } from '../store';
import { live, serverNow } from '../world';
import { raining, rainTime } from './materials';
import { makeRain, soak } from './rain';
import { AHEAD, LOOKS, RAIN_SKY, RAIN_SUN, colours, dome, hourNow, sky } from './skies';

const mix = THREE.MathUtils.lerp, tint = new THREE.Color();
/** The sky, the sun, and how both follow the clock and the weather. */
export function Sky() {
  const quality = useStore((s) => s.quality), { sunMap: shadow, shadowEvery } = QUALITY[quality];
  const { scene } = useThree();
  const sun = useRef<THREE.DirectionalLight>(null), around = useRef<THREE.HemisphereLight>(null), frame = useRef(0), begun = useRef(false);
  const mat = useMemo(dome, []), ball = useMemo(() => new THREE.SphereGeometry(1, 48, 24), []), dir = useRef([0.3, 0.8, 0.4] as [number, number, number]);
  const rainfall = useMemo(() => makeRain(quality === 'low' ? 2200 : 5200, quality === 'low' ? 250 : 700), [quality]);
  useEffect(() => () => { rainfall.dispose(); }, [rainfall]);
  useEffect(() => () => { mat.dispose(); ball.dispose(); scene.environment = null; }, [mat, ball, scene]);
  useFrame(({ camera }, dt) => {
    const hour = hourNow(), now = skyAt(hour), A = LOOKS[now.from], B = LOOKS[now.to], a = colours[now.from], b = colours[now.to], { k } = now, s = live.sky;
    const wanted = live.forced.rain ?? (live.rain ? 1 : 0), jump = live.forced.rain !== null || !begun.current, ease = (v: number, to: number, seconds: number) => (jump ? to : v + THREE.MathUtils.clamp(to - v, -dt / seconds, dt / seconds));
    if (live.tz !== 'UTC' || live.frames > 30) begun.current = true; // whoever comes home in the rain finds it raining
    s.hour = hour; s.rain = ease(s.rain, wanted, 25); s.wet = ease(s.wet, wanted, wanted ? 45 : 240);
    const { rain } = s;
    s.dusk = Math.min(1, mix(A.lamps, B.lamps, k) + 0.3 * rain);

    const first = sky(now.from), second = k > 0 ? sky(now.to) : null, near = k < 0.5 || !second ? first : second;
    const next = skyAt(hour + AHEAD); if (next.to !== now.from) sky(next.to);
    // Turn each picture of a sky until its sun stands where the light comes from.
    const at = Math.atan2(now.dir[2], now.dir[0]) / (Math.PI * 2) + 0.5, u = mat.uniforms;
    if (first) { u.a!.value = first.map; (u.turn!.value as THREE.Vector2).set(first.sun - at, (second ?? first).sun - at); u.b!.value = (second ?? first).map; }
    u.k!.value = second ? k : 0; u.power!.value = mix(A.back, B.back, k); u.rain!.value = rain; u.time!.value = (serverNow() / 1000) % 10_000; (u.cloud!.value as THREE.Color).copy(a.cloud).lerp(b.cloud, k);
    s.ready = !!first && (k === 0 || !!second);
    if (near && scene.environment !== near.map) scene.environment = near.map;
    scene.environmentIntensity = mix(A.env, B.env, k) * (1 - 0.4 * rain);
    if (near) scene.environmentRotation.y = (near.sun - at) * Math.PI * 2;

    const h = around.current, l = sun.current;
    if (h) {
      const day = tint.copy(a.sky).lerp(b.sky, k), light = Math.max(day.r, day.g, day.b);
      h.color.copy(day).lerp(RAIN_SKY, 0.8 * rain).multiplyScalar(mix(1, light, 0.5 * rain)); h.groundColor.copy(a.ground).lerp(b.ground, k); h.intensity = mix(A.fill, B.fill, k) * (1 - 0.15 * rain);
    }
    soak(s.wet); raining.value = rain; rainTime.value = u.time!.value as number;
    rainfall.group.visible = rain > 0.005;
    if (h && rainfall.group.visible) rainfall.tick(u.time!.value as number, camera.position, tint.copy(h.color).multiplyScalar(0.35 + h.intensity * 0.75));
    if (!l) return;
    // Between sun and moon the light goes out for a moment, because it comes from the other side afterwards.
    const swap = (now.from === 'night') !== (now.to === 'night') ? Math.abs(1 - 2 * k) : 1;
    l.color.copy(a.sun).lerp(b.sun, k).lerp(RAIN_SUN, 0.7 * rain); l.intensity = mix(A.power, B.power, k) * swap * (1 - 0.9 * rain);
    l.shadow.autoUpdate = false;
    if (frame.current++ % shadowEvery) return; // keep last frame's map and the light it was drawn from
    l.shadow.needsUpdate = true;
    dir.current = now.dir;
    // Follow the player in whole shadow texels, so shadow edges do not crawl.
    const step = 30 / shadow, snap = (v: number) => Math.round(v / step) * step;
    const [x, z] = [snap(camera.position.x), snap(camera.position.z)];
    l.target.position.set(x, 0, z);
    l.position.set(x + dir.current[0] * 40, dir.current[1] * 40, z + dir.current[2] * 40);
    l.target.updateMatrixWorld();
  });
  return (
    <>
      <mesh name="sky" geometry={ball} material={mat} frustumCulled={false} renderOrder={-10} />
      <directionalLight key={shadow} ref={sun} castShadow shadow-mapSize={[shadow, shadow]} shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-15} shadow-camera-right={15} shadow-camera-top={15} shadow-camera-bottom={-15} shadow-camera-near={1} shadow-camera-far={90} />
      <hemisphereLight ref={around} />
      <primitive object={rainfall.group} />
    </>
  );
}
