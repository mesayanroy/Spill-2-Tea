import * as THREE from 'three';

const BOX = 22, TALL = 14;
/** Rain around the eye. Under a roof, or in a car, none of it falls inside the walls. */
export class Drops {
  readonly mesh: THREE.LineSegments; private u = { time: { value: 0 }, amount: { value: 0 }, eye: { value: new THREE.Vector3() }, light: { value: 0.6 }, dry: { value: new THREE.Vector4(1e9, 1e9, 1e9, 1e9) } };
  constructor(count: number) {
    const g = new THREE.BufferGeometry(), at = new Float32Array(count * 6), end = new Float32Array(count * 2);
    for (let k = 0; k < count; k++) { const x = Math.random(), y = Math.random(), z = Math.random(); for (const e of [0, 1]) { at.set([x, y, z], (k * 2 + e) * 3); end[k * 2 + e] = e; } }
    g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('end', new THREE.BufferAttribute(end, 1));
    this.mesh = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `uniform float time, amount; uniform vec3 eye; uniform vec4 dry; attribute float end; varying float a;
void main() { vec3 p = position; float fall = 9.0 + 2.5 * fract(p.x * 91.7); p.y = fract(p.y - time * fall / ${TALL}.0); vec3 q = vec3(p.x * ${BOX}.0, p.y * ${TALL}.0, p.z * ${BOX}.0), low = eye - vec3(${BOX / 2}.0, ${TALL / 2 - 2}.0, ${BOX / 2}.0);
  q.xz = low.xz + mod(q.xz - low.xz, ${BOX}.0); q.y += floor(low.y); q += vec3(0.02, 0.34, 0.01) * end;
  a = step(fract(p.z * 57.3), amount) * (0.5 - 0.35 * end) * smoothstep(0.5, 1.6, distance(q, eye)); if (q.x > dry.x && q.x < dry.z && q.z > dry.y && q.z < dry.w) a = 0.0; if (q.y < -0.1) a = 0.0; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); }`,
      fragmentShader: 'uniform float light; varying float a; void main() { if (a < 0.01) discard; gl_FragColor = vec4(vec3(light), a * 0.55); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 20;
  }
  /** `dry` is the room or the car around the eye, if there is one. */
  update(time: number, amount: number, eye: THREE.Vector3, night: number, dry: { x0: number; z0: number; x1: number; z1: number } | null): void {
    this.mesh.visible = amount > 0.02; this.u.time.value = time % 1000; this.u.amount.value = amount; this.u.eye.value.copy(eye); this.u.light.value = 0.75 - 0.5 * night; if (dry) this.u.dry.value.set(dry.x0, dry.z0, dry.x1, dry.z1); else this.u.dry.value.setScalar(1e9);
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
