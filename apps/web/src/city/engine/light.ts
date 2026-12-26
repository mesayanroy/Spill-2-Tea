import { skyAt, type Tod } from '@s2t/shared';
import * as THREE from 'three';
import { AHEAD, LOOKS, RAIN_SKY, RAIN_SUN, colours, dome, sky } from '../../house/skies';
import { U } from './shade';

/** How far above the horizon a picture of the sky becomes nothing but sky, in parts of its height. */
const FLOOR: Record<Tod, number> = { dawn: 0, day: 0, golden: 0, night: 0.15 };
const lerp = THREE.MathUtils.lerp, STRIP = 96;
/** Under the open sky more light comes from all around than in a room, and the sun at noon is only one part of it. */
const OPEN = { env: 1.35, fill: 0.75, power: 1.02 } as const;

/** Sky, sun and haze of the city, by the same clock and the same pictures of the sky as at home. */
export class Light {
  readonly group = new THREE.Group();
  readonly sun = new THREE.DirectionalLight('#fff', 3);
  private around = new THREE.HemisphereLight('#fff', '#888', 0.5);
  private mat = dome();
  private strip = new THREE.DataTexture(new Float32Array(STRIP * 4), STRIP, 1, THREE.RGBAFormat, THREE.FloatType);
  private rows = new Map<THREE.Texture, Float32Array>();
  private floors = { value: new THREE.Vector2() };
  private made = ''; private frame = 0;
  readonly now = { ready: false, night: 0, dir: new THREE.Vector3(0, 1, 0), colour: new THREE.Color() };
  constructor(private scene: THREE.Scene, private reach: number, private map: number, private every: number) {
    this.strip.wrapS = THREE.RepeatWrapping; this.strip.magFilter = this.strip.minFilter = THREE.NearestFilter; U.horizon.value = this.strip;
    // The dome fades into the same colours the haze has, so the edge of the world is never a line.
    this.mat.uniforms.horizon = U.horizon;
    this.mat.fragmentShader = this.mat.fragmentShader.replace('uniform sampler2D a, b;', 'uniform sampler2D a, b, horizon;').replace('gl_FragColor = vec4(min(c, vec3(60.0)), 1.0);', `float x = fract(u) * ${STRIP}.0 - 0.5, i = floor(x); vec3 h = mix(texture2D(horizon, vec2((i + 0.5) / ${STRIP}.0, 0.5)).rgb, texture2D(horizon, vec2((i + 1.5) / ${STRIP}.0, 0.5)).rgb, x - i);
  gl_FragColor = vec4(min(mix(h, c, smoothstep(-0.005, 0.12, d.y)), vec3(60.0)), 1.0);`);
    // The picture of the night has trees along its rim: there the sky begins above them.
    this.mat.uniforms.floors = this.floors; this.mat.fragmentShader = this.mat.fragmentShader.replace('uniform sampler2D a, b, horizon;', 'uniform sampler2D a, b, horizon; uniform vec2 floors; float above(float v, float f) { return 0.5 + f + max(v - 0.5, 0.0) * (1.0 - 2.0 * f); }').replace('texture2D(a, vec2(u + turn.x, v))', 'texture2D(a, vec2(u + turn.x, above(v, floors.x)))').replace('texture2D(b, vec2(u + turn.y, v))', 'texture2D(b, vec2(u + turn.y, above(v, floors.y)))');
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), this.mat); ball.frustumCulled = false; ball.renderOrder = 10; // last of the solid things: most of it is hidden by then
    const l = this.sun, c = l.shadow.camera; l.castShadow = map > 0; l.shadow.mapSize.set(map, map); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.05; c.left = c.bottom = -reach; c.right = c.top = reach; c.near = 1; c.far = 900;
    this.group.add(ball, l, l.target, this.around); scene.add(this.group);
  }
  /** Mean colour of a sky just above the horizon, all the way round. */
  private row(t: THREE.DataTexture, floor: number): Float32Array {
    let r = this.rows.get(t); if (r) return r;
    const { data, width: w, height: h } = t.image as unknown as { data: Uint16Array; width: number; height: number }, up = t.flipY ? -1 : 1, mid = h / 2; r = new Float32Array(STRIP * 3);
    for (let k = 0; k < STRIP; k++) { let n = 0; for (let dy = 2 + Math.round(floor * h); dy < 26 + floor * h; dy += 3) for (let dx = 0; dx < w / STRIP; dx += 2) { const q = ((Math.floor(mid + up * dy) * w + ((Math.floor((k * w) / STRIP) + dx) % w)) * 4); for (let c = 0; c < 3; c++) r[k * 3 + c]! += Math.min(6, THREE.DataUtils.fromHalfFloat(data[q + c]!)); n++; } for (let c = 0; c < 3; c++) r[k * 3 + c]! /= n; }
    // Smooth it, so that no cloud shows as a pillar in the haze.
    const s = r.slice(); for (let k = 0; k < STRIP; k++) for (let c = 0; c < 3; c++) { let v = 0; for (let o = -4; o <= 4; o++) v += s[((k + o + STRIP) % STRIP) * 3 + c]!; r[k * 3 + c] = v / 9; }
    this.rows.set(t, r); return r;
  }
  update(camera: THREE.Camera, hour: number, rain: number, time: number): void {
    const now = skyAt(hour), A = LOOKS[now.from], B = LOOKS[now.to], a = colours[now.from], b = colours[now.to], { k } = now, u = this.mat.uniforms, { scene } = this;
    const first = sky(now.from), second = k > 0 ? sky(now.to) : null, near = k < 0.5 || !second ? first : second, next = skyAt(hour + AHEAD); if (next.to !== now.from) sky(next.to);
    const at = Math.atan2(now.dir[2], now.dir[0]) / (Math.PI * 2) + 0.5, turn = u.turn!.value as THREE.Vector2, cloud = (u.cloud!.value as THREE.Color).copy(a.cloud).lerp(b.cloud, k), power = lerp(A.back, B.back, k);
    if (first) { u.a!.value = first.map; turn.set(first.sun - at, (second ?? first).sun - at); u.b!.value = (second ?? first).map; this.floors.value.set(FLOOR[now.from], FLOOR[second ? now.to : now.from]); }
    u.k!.value = second ? k : 0; u.power!.value = power; u.rain!.value = rain; u.time!.value = time;
    this.now.ready = !!first && (k === 0 || !!second);
    if (near) { if (scene.environment !== near.map) scene.environment = near.map; scene.environmentRotation.y = (near.sun - at) * Math.PI * 2; }
    scene.environmentIntensity = lerp(A.env, B.env, k) * OPEN.env * (1 - 0.25 * rain);
    const key = `${now.from}${now.to}${k.toFixed(2)}${rain.toFixed(2)}${at.toFixed(3)}${!!first}${!!second}`;
    if (first && key !== this.made) {
      this.made = key; const p = this.row(first.map, this.floors.value.x), q = this.row((second ?? first).map, this.floors.value.y), out = this.strip.image.data as Float32Array, kk = second ? k : 0, wet = THREE.MathUtils.smoothstep(rain, 0, 0.7);
      const take = (r: Float32Array, v: number, c: number) => { const x = (((v % 1) + 1) % 1) * STRIP, i = Math.floor(x), f = x - i; return r[(i % STRIP) * 3 + c]! * (1 - f) + r[((i + 1) % STRIP) * 3 + c]! * f; };
      for (let n = 0; n < STRIP; n++) { const v = (n + 0.5) / STRIP; for (let c = 0; c < 3; c++) { const dry = (take(p, v + turn.x, c) * (1 - kk) + take(q, v + turn.y, c) * kk) * power; out[n * 4 + c] = lerp(dry, cloud.toArray()[c]! * 1.12, wet); } out[n * 4 + 3] = 1; }
      this.strip.needsUpdate = true;
    }
    this.now.night = Math.max(0, Math.min(1, now.from === 'night' && now.to === 'night' ? 1 : now.from === 'night' ? 1 - k * 1.4 : now.to === 'night' ? k * 1.5 - 0.2 : 0));
    this.around.color.copy(a.sky).lerp(b.sky, k).lerp(RAIN_SKY, 0.8 * rain); this.around.groundColor.copy(a.ground).lerp(b.ground, k); this.around.intensity = lerp(A.fill, B.fill, k) * OPEN.fill * (1 + 2.4 * this.now.night);
    const l = this.sun, swap = (now.from === 'night') !== (now.to === 'night') ? Math.abs(1 - 2 * k) : 1;
    l.color.copy(a.sun).lerp(b.sun, k).lerp(RAIN_SUN, 0.7 * rain); l.intensity = lerp(A.power, B.power, k) * OPEN.power * swap * (1 - 0.9 * rain); this.now.colour.copy(l.color);
    this.now.dir.fromArray(now.dir); U.sun.value.copy(this.now.dir); U.night.value = this.now.night; U.time.value = time;
    l.shadow.autoUpdate = false;
    if (this.frame++ % this.every) return;
    l.shadow.needsUpdate = true;
    // Whole steps of the shadow picture, seen along the light, so that no edge crawls while walking.
    const step = (this.reach * 2) / this.map || 1, { dir } = this.now, x = Math.round(camera.position.x / step) * step, z = Math.round(camera.position.z / step) * step;
    l.target.position.set(x, 0, z); l.position.copy(dir).multiplyScalar(420).add(l.target.position); l.target.updateMatrixWorld(); U.near.value.set(x, 0, z, this.reach);
  }
  dispose(): void { this.scene.remove(this.group); this.scene.environment = null; this.mat.dispose(); this.strip.dispose(); this.sun.dispose(); this.around.dispose(); }
}

/** Shadows of the whole city as one large picture, drawn again only when the sun or the eye have moved on. */
export class FarShadow {
  private target: THREE.WebGLRenderTarget; private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 6000); private last = { x: 1e9, z: 1e9, reach: 0, dir: new THREE.Vector3(), version: -1 };
  /** Twins of everything that throws a long shadow, with nothing but their depth. */
  readonly scene = new THREE.Scene();
  constructor(size: number) {
    this.scene.matrixWorldAutoUpdate = false; this.target = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true, format: THREE.RedFormat, type: THREE.UnsignedByteType }); const d = (this.target.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType)); d.minFilter = d.magFilter = THREE.NearestFilter; this.target.texture.generateMipmaps = false;
    U.farMap.value = d;
  }
  /** `version` changes when buildings have been added. */
  update(renderer: THREE.WebGLRenderer, eye: THREE.Vector3, dir: THREE.Vector3, version: number, force = false): boolean {
    const reach = Math.min(3900, 460 + Math.max(0, eye.y - 20) * 5), { last, camera } = this;
    if (!force && version === last.version && Math.hypot(eye.x - last.x, eye.z - last.z) < last.reach * 0.22 && Math.abs(reach / last.reach - 1) < 0.3 && dir.angleTo(last.dir) < 0.012) return false;
    Object.assign(last, { x: eye.x, z: eye.z, reach, version }); last.dir.copy(dir);
    camera.left = camera.bottom = -reach; camera.right = camera.top = reach; camera.position.set(eye.x + dir.x * 3000, dir.y * 3000, eye.z + dir.z * 3000); camera.up.set(0, 0, -1); camera.lookAt(eye.x, 0, eye.z); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const auto = renderer.shadowMap.autoUpdate, was = renderer.getRenderTarget(); renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target); renderer.clear(); renderer.render(this.scene, camera); renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = auto;
    const m = U.farFrom.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), bias = (reach / this.target.width) * 3.4 / 3000; m.elements[14]! -= bias; U.farOn.value = 1;
    return true;
  }
  dispose(): void { this.target.dispose(); U.farOn.value = 0; }
}
