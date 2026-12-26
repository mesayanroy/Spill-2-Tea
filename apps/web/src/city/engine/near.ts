import * as THREE from 'three';
import type { Baked } from './build';
import { cityMaterial, shadowMaterial, type Patch } from './shade';

/** Everything built close up shares two materials: one for solid things, one for glass and writing. Colour and finish come with each corner. */
export const clock = { value: 0 };
const HEAD = `attribute vec4 surf; varying vec4 vSurf; varying vec4 vTone; varying vec2 vCode;`;
const PLACE = `vSurf = surf; vTone = tone; vCode = code;`;
const SOLID: Patch = {
  key: 'near', head: `attribute vec4 tone; attribute vec2 code; ${HEAD}`, place: PLACE, fragHead: `varying vec4 vSurf, vTone; varying vec2 vCode; uniform float clock;`,
  paint: `{ vec4 g = texture2D(grain, vCity.xz * 0.37 + vCity.y * 0.29); float room = vTone.a; vec3 c = vTone.rgb * (0.86 + 0.28 * g.r) * (0.96 + 0.08 * g.g); diffuseColor.rgb = c; roughnessFactor = mix(vSurf.x, vSurf.x * 0.55, wetness * 0.5 * (1.0 - room)); metalnessFactor = vSurf.y;
  gSun *= 1.0 - step(0.05, room); gSky *= mix(1.0, 0.3, room); gLight += c * room * vec3(1.0, 0.86, 0.66) * mix(0.62, 0.8, night); gLight += vTone.rgb * (vSurf.z * night * lampsOn * 5.0 + vSurf.w * 2.4);
  if (vCode.x > 5.0) { float k = floor(vCode.x - 10.0 + 0.5), axis = k > 2.5 ? 1.0 : 0.0, light = k - axis * 3.0, into = mod(clock + (axis > 0.5 ? 0.0 : 15.0), 30.0), on = into < 12.0 ? 2.0 : into < 14.0 ? 1.0 : 0.0; if (abs(on - light) < 0.5) gLight += vTone.rgb * 4.0; else diffuseColor.rgb *= 0.16; } }`,
};
const CLEAR: Patch = {
  key: 'clear', head: `attribute vec4 tone; attribute vec2 code; ${HEAD}`, place: PLACE, fragHead: `varying vec4 vSurf, vTone; varying vec2 vCode; uniform sampler2D letters;`,
  paint: `{ diffuseColor.rgb = vTone.rgb; roughnessFactor = vSurf.x; metalnessFactor = 0.0; if (vCode.x >= 0.0) { float a = texture2D(letters, vCode).a, w = fwidth(a) * 0.75 + 0.02; a = smoothstep(0.5 - w, 0.5 + w, a); if (a < 0.02) discard; diffuseColor.a = a * vTone.a; gLight += vTone.rgb * (0.12 + vSurf.z * night * lampsOn * 1.5); } else { vec3 e = normalize(cameraPosition - vCity), n = normalize(cross(dFdx(vCity), dFdy(vCity))); diffuseColor.a = mix(vTone.a, 0.85, pow(1.0 - abs(dot(e, n)), 4.0)); diffuseColor.rgb *= 0.4; } }`,
};
export class NearPainter {
  readonly solid: THREE.MeshStandardMaterial; readonly clear: THREE.MeshStandardMaterial; private deep: THREE.MeshDepthMaterial; readonly letters = { value: null as THREE.Texture | null };
  constructor() {
    this.solid = cityMaterial(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), { ...SOLID, uniforms: { clock } }); this.solid.shadowSide = THREE.DoubleSide;
    this.clear = cityMaterial(new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), { ...CLEAR, uniforms: { letters: this.letters } }); this.deep = shadowMaterial({ key: 'near' }, { side: THREE.DoubleSide });
  }
  private shape(b: Baked): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(b.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.normal, 4, true)); g.setAttribute('tone', new THREE.BufferAttribute(b.colour, 4, true)); g.setAttribute('surf', new THREE.BufferAttribute(b.surf, 4, true)); g.setAttribute('code', new THREE.BufferAttribute(b.uv, 2)); g.setIndex(new THREE.BufferAttribute(b.index, 1)); g.computeBoundingSphere(); return g; }
  meshes(l: { solid: Baked; clear: Baked }): THREE.Mesh[] {
    const out: THREE.Mesh[] = []; if (l.solid.index.length) { const m = new THREE.Mesh(this.shape(l.solid), this.solid); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = this.deep; out.push(m); } if (l.clear.index.length) { const m = new THREE.Mesh(this.shape(l.clear), this.clear); m.receiveShadow = false; m.renderOrder = 20; out.push(m); } for (const m of out) m.matrixAutoUpdate = false; return out;
  }
  /** The same shape for the long shadows. */
  twin(m: THREE.Mesh): THREE.Mesh { const t = new THREE.Mesh(m.geometry, this.deep); t.matrixAutoUpdate = false; return t; }
  dispose(): void { this.solid.dispose(); this.clear.dispose(); this.deep.dispose(); this.letters.value?.dispose(); }
}
