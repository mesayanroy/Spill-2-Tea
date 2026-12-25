import { hourIn, skyAt, type Tod } from '@s2t/shared';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { QUALITY } from '../quality';
import { useStore } from '../store';
import { live, serverNow } from '../world';
import { raining, rainTime } from './materials';
import { makeRain, soak } from './rain';

/** `env`, `back` and `fill` are how strong the reflections, the sky itself and the light from all around are. `cloud` is the sky in the rain, `lamps` how much the house needs its own light. */
type Look = { hdr: string; sun: string; power: number; env: number; back: number; fill: number; sky: string; ground: string; cloud: string; lamps: number };
const LOOKS: Record<Tod, Look> = {
  dawn: { hdr: 'qwantani_dawn_puresky', sun: '#ffc9a0', power: 2.2, env: 0.3, back: 0.9, fill: 0.55, sky: '#f3d9cf', ground: '#b89a80', cloud: '#6f7480', lamps: 0.75 },
  day: { hdr: 'qwantani_afternoon_puresky', sun: '#fff3df', power: 4.2, env: 0.35, back: 1, fill: 0.9, sky: '#f2f4f5', ground: '#c9b294', cloud: '#a9b1b8', lamps: 0.4 },
  golden: { hdr: 'belfast_sunset_puresky', sun: '#ffb673', power: 4.6, env: 0.25, back: 1, fill: 0.6, sky: '#ffe3c4', ground: '#b98f6c', cloud: '#85807f', lamps: 0.75 },
  night: { hdr: 'dikhololo_night', sun: '#9db4e8', power: 0.35, env: 0.12, back: 0.5, fill: 0.14, sky: '#8fa0cc', ground: '#4b4038', cloud: '#141821', lamps: 1 },
};
const RAIN_SKY = new THREE.Color('#c2cad3'), RAIN_SUN = new THREE.Color('#dfe5ea');
const colours = Object.fromEntries(Object.entries(LOOKS).map(([k, l]) => [k, { sun: new THREE.Color(l.sun), sky: new THREE.Color(l.sky), ground: new THREE.Color(l.ground), cloud: new THREE.Color(l.cloud) }])) as Record<Tod, Record<'sun' | 'sky' | 'ground' | 'cloud', THREE.Color>>;
/** The next sky is fetched this many hours before it is needed. */
const AHEAD = 0.4;

/** A sky, and which way its sun stands in the picture, so that light and sun can be brought together. */
type Loaded = { map: THREE.DataTexture; sun: number };
const cache = new Map<Tod, Loaded | 'coming'>();
function sky(tod: Tod): Loaded | null {
  const hit = cache.get(tod);
  if (hit) return hit === 'coming' ? null : hit;
  cache.set(tod, 'coming');
  void new HDRLoader().loadAsync(`/skies/${LOOKS[tod].hdr}.hdr`).then((map) => {
    map.mapping = THREE.EquirectangularReflectionMapping; map.wrapS = THREE.RepeatWrapping;
    const { data, width: w, height: h } = map.image as unknown as { data: Uint16Array; width: number; height: number };
    let best = -1, sun = 0;
    for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) { const v = THREE.DataUtils.fromHalfFloat(data[(y * w + x) * 4 + 1]!); if (v > best) { best = v; sun = x / w; } }
    cache.set(tod, { map, sun });
  }).catch(() => { cache.delete(tod); });
  return null;
}

const dome = () => new THREE.ShaderMaterial({
  name: 'sky', side: THREE.BackSide, depthWrite: false, depthTest: true,
  uniforms: { a: { value: null }, b: { value: null }, turn: { value: new THREE.Vector2() }, k: { value: 0 }, power: { value: 1 }, rain: { value: 0 }, cloud: { value: new THREE.Color() }, time: { value: 0 } },
  vertexShader: `varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position.z = gl_Position.w * 0.999999; }`,
  fragmentShader: `uniform sampler2D a, b; uniform vec2 turn; uniform float k, power, rain, time; uniform vec3 cloud; varying vec3 vDir;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 d = normalize(vDir);
  float u = atan(d.z, d.x) * 0.15915494 + 0.5, v = asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5;
  vec3 c = mix(texture2D(a, vec2(u + turn.x, v)).rgb, texture2D(b, vec2(u + turn.y, v)).rgb, k) * power;
  if (rain > 0.0) {
    vec2 p = d.xz / max(d.y + 0.25, 0.12) * 1.3 + time * 0.012;
    float n = noise(p) * 0.55 + noise(p * 2.3 + 7.0) * 0.3 + noise(p * 5.1 + 3.0) * 0.15;
    c = mix(c, cloud * (0.62 + 0.62 * n) * (1.0 + 0.25 * (1.0 - clamp(d.y * 2.0, 0.0, 1.0))), smoothstep(0.0, 0.7, rain));
  }
  gl_FragColor = vec4(min(c, vec3(60.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
});

const mix = THREE.MathUtils.lerp, tint = new THREE.Color();
/** The hour on the house clock, looked up twice a second. */
const clock = { at: 0, hour: 0, tz: '' };
function hourNow(): number {
  if (live.forced.hour !== null) return live.forced.hour;
  const now = serverNow();
  if (Math.abs(now - clock.at) > 500 || clock.tz !== live.tz) { clock.at = now; clock.tz = live.tz; clock.hour = hourIn(now, live.tz); }
  return clock.hour;
}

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
