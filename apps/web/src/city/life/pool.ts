import * as THREE from 'three';

/**
 * Many things of many shapes in one draw call: a BatchedMesh whose instances also carry numbers of their own.
 * The shader reads those with `own(column)` once `ownNumbers` has been put into it.
 */
export class Pool extends THREE.BatchedMesh {
  readonly own: Float32Array;
  readonly ownTexture: THREE.DataTexture;
  private used = 0; private shown = 0;
  constructor(readonly most: number, corners: number, faces: number, material: THREE.Material, readonly wide: number) {
    super(most, corners, faces, material);
    this.frustumCulled = this.perObjectFrustumCulled = this.sortObjects = false; // whoever fills it has already looked
    this.boundingSphere = new THREE.Sphere(); this.boundingBox = new THREE.Box3();
    this.own = new Float32Array(most * wide * 4);
    this.ownTexture = new THREE.DataTexture(this.own, wide, most, THREE.RGBAFormat, THREE.FloatType);
    this.visible = false;
  }
  get full(): boolean { return this.used >= this.most; }
  get drawn(): number { return this.shown; }
  begin(): void { this.used = 0; }
  /** Puts one thing there. Returns where its own numbers start in `own`. */
  put(shape: number, at: THREE.Matrix4): number {
    const i = this.used++;
    if (i >= this.instanceCount) this.addInstance(shape); else { this.setGeometryIdAt(i, shape); this.setVisibleAt(i, true); }
    this.setMatrixAt(i, at);
    return i * this.wide * 4;
  }
  end(): void {
    for (let i = this.used; i < this.shown; i++) this.setVisibleAt(i, false);
    this.shown = this.used; this.visible = this.used > 0;
    if (this.used) this.ownTexture.needsUpdate = true;
  }
  override raycast(): void { /* Nobody clicks on these. */ }
  override dispose(): this { super.dispose(); this.ownTexture.dispose(); return this; }
}

/** GLSL for the vertex shader, to go after `#include <batching_pars_vertex>`. */
export const ownNumbers = 'uniform highp sampler2D ownTexture;\nvec4 own(int column) { return texelFetch(ownTexture, ivec2(column, int(getIndirectIndex(gl_DrawID))), 0); }';

/** Soft patches on the ground: the shade under a car or a person, or the light in front of a lamp. All of them in one draw call. */
export class Patches extends THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  private n = 0; private readonly most: number; private readonly m = new THREE.Matrix4();
  /** Of each: how strong, how much of it is a hard middle (0 to 1). */
  private readonly power: THREE.InstancedBufferAttribute;
  constructor(most: number, light: boolean) {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), power = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2);
    g.setAttribute('power', power);
    super(g, new THREE.ShaderMaterial({
      name: light ? 'pool of light' : 'shade', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, fog: true, blending: light ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { tint: { value: new THREE.Color(light ? '#ffe2b0' : '#000000') } }]),
      vertexShader: `attribute vec2 power; varying vec2 vAt, vPower;
#include <fog_pars_vertex>
void main() { vAt = position.xz * 2.0; vPower = power; vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `uniform vec3 tint; varying vec2 vAt, vPower;
#include <fog_pars_fragment>
void main() {
  ${light
    ? 'float w = 0.35 + 0.5 * smoothstep(-1.0, 0.6, vAt.y), a = (1.0 - smoothstep(0.0, 1.0, abs(vAt.x) / w)) * smoothstep(-1.0, -0.72, vAt.y) * (1.0 - smoothstep(-0.55, 1.0, vAt.y));'
    : 'vec2 q = max(abs(vAt) - vPower.y, 0.0) / (1.0 - vPower.y); float a = 1.0 - smoothstep(0.0, 1.0, length(q)); a *= a;'}
  gl_FragColor = vec4(tint, a * vPower.x);
  #ifdef USE_FOG
    float f = 1.0;
    #ifdef FOG_EXP2
      f = exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      f = 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    gl_FragColor.a *= f;
  #endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` }), most);
    this.most = most; this.power = power; this.frustumCulled = false; this.renderOrder = -1; this.count = 0; this.visible = false;
    this.instanceMatrix.setUsage(THREE.DynamicDrawUsage); power.setUsage(THREE.DynamicDrawUsage);
  }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, yaw: number, width: number, length: number, power: number, middle: number): void {
    if (this.n >= this.most) return;
    this.m.makeRotationY(yaw); const e = this.m.elements;
    for (let i = 0; i < 3; i++) { e[i]! *= width; e[8 + i]! *= length; }
    e[12] = x; e[13] = y + 0.012; e[14] = z;
    this.setMatrixAt(this.n, this.m); this.power.setXY(this.n, power, middle); this.n++;
  }
  end(): void { this.count = this.n; this.visible = this.n > 0; if (this.n) { this.instanceMatrix.needsUpdate = true; this.power.needsUpdate = true; } }
  override raycast(): void { /* Nobody clicks on these. */ }
  override dispose(): this { super.dispose(); this.geometry.dispose(); this.material.dispose(); return this; }
}

const CORNER = new THREE.Vector3(), BALL = new THREE.Sphere(), SEEN = new THREE.Frustum(), LOOK = new THREE.Matrix4();
/** What a camera sees, and how far away things seem to it: a long lens brings them closer. */
export class Eye {
  private zoom = 1;
  readonly at = new THREE.Vector3();
  look(camera: THREE.PerspectiveCamera): void {
    camera.updateMatrixWorld(); this.at.setFromMatrixPosition(camera.matrixWorld);
    SEEN.setFromProjectionMatrix(LOOK.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.zoom = Math.tan((camera.getEffectiveFOV() * Math.PI) / 360) / 0.675; // 1 at 68 degrees, as when walking
  }
  distance(x: number, y: number, z: number): number { return CORNER.set(x, y, z).distanceTo(this.at) * this.zoom; }
  sees(x: number, y: number, z: number, r: number): boolean { BALL.center.set(x, y, z); BALL.radius = r; return SEEN.intersectsSphere(BALL); }
}
