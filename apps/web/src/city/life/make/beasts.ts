import { BONE as B, RIGS, type Quad } from '../gait';
import { Clay, type Skin, type V3 } from './clay';

/** What a lump is, for whoever paints it. */
export const TAG = { hide: 0, nose: 1, foot: 2, horn: 3, ear: 4, udder: 5, brush: 6, beak: 7 } as const;
const other = (b: number) => (b === B.earL ? B.earR : b >= B.frontL && b < B.frontR ? b + 4 : b >= B.hindL && b < B.hindR ? b + 4 : b);
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const near = (p: V3, c: V3, r: V3) => 1 - step(0.55, 1, Math.hypot((Math.abs(p[0]) - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]));
/** How light, how dark, how pink and how horny the hide is somewhere: the coats say what that looks like. */
export type Paint = (p: V3, n: V3, tag: number) => readonly [number, number, number, number];
export type Beast = { skin: Skin; paint: Paint; eyes: { at: V3; r: number; look: V3 }; bone: number };

function dog(cell: number): Beast {
  const g = RIGS.dog, c = new Clay(other), F = B.frontL, H = B.hindL, T = B.tail;
  c.k = 0.045;
  c.ball(B.chest, [0, 0.392, 0.105], [0.078, 0.108, 0.15], [0.08, 0, 0]).ball(B.loin, [0, 0.428, -0.07], [0.062, 0.066, 0.15], [0.1, 0, 0]).ball(B.hips, [0, 0.44, -0.195], [0.066, 0.068, 0.095]).ball(B.chest, [0, 0.39, 0.2], [0.058, 0.08, 0.055]);
  c.limb([B.chest, B.loin, 0.5], [0, 0.468, 0.13], [0, 0.47, -0.05], 0.035, 0.03);
  c.k = 0.04; c.limb(B.neck, [0, 0.45, 0.19], [0, 0.545, 0.29], 0.07, 0.056, 0.85).limb(B.nape, [0, 0.545, 0.29], [0, 0.615, 0.352], 0.056, 0.047, 0.9);
  c.k = 0.025; c.ball(B.head, [0, 0.634, 0.38], [0.053, 0.05, 0.06], [0.2, 0, 0]).ball(B.head, [0.032, 0.617, 0.395], [0.027, 0.029, 0.036]);
  c.k = 0.02; c.limb(B.head, [0, 0.62, 0.425], [0, 0.604, 0.508], 0.035, 0.0245, 0.95);
  c.k = 0.016; c.ball(B.head, [0.0235, 0.659, 0.419], [0.013, 0.0085, 0.013]); c.k = 0.012; c.ball(B.head, [0.0125, 0.593, 0.502], [0.0135, 0.0135, 0.022]);
  c.k = 0.006; c.limb(B.jaw, [0, 0.592, 0.412], [0, 0.5765, 0.492], 0.023, 0.0135, 1);
  c.tag = TAG.nose; c.ball(B.head, [0, 0.6155, 0.5305], [0.0138, 0.0105, 0.0095]); c.k = 0.003; c.ball(B.head, [0.0066, 0.613, 0.5398], [0.0032, 0.0028, 0.004], [0, 0, 0], true);
  c.tag = TAG.ear; c.k = 0.014; c.limb(B.earL, [0.036, 0.67, 0.36], [0.0575, 0.744, 0.35], 0.0275, 0.004, 1, 0.42); c.k = 0.006; c.ball(B.earL, [0.0435, 0.697, 0.3745], [0.0135, 0.029, 0.0105], [-0.12, 0, -0.25], true);
  c.tag = TAG.hide; c.k = 0.032;
  c.ball([B.chest, F, 0.5], [0.054, 0.382, 0.165], [0.028, 0.085, 0.048], [-0.35, 0, 0]).limb(F, g.front[0] as V3, g.front[1] as V3, 0.036, 0.029);
  c.k = 0.018; c.limb(F + 1, g.front[1] as V3, g.front[2] as V3, 0.0265, 0.0158).ball(F + 1, [0.0655, 0.283, 0.112], [0.012, 0.017, 0.016]); c.k = 0.01; c.limb(F + 2, g.front[2] as V3, g.front[3] as V3, 0.0158, 0.0148);
  c.k = 0.035; c.ball([B.hips, H, 0.55], [0.052, 0.388, -0.183], [0.036, 0.1, 0.072], [-0.2, 0, 0]).limb(H, g.hind[0] as V3, g.hind[1] as V3, 0.05, 0.036);
  c.k = 0.018; c.limb(H + 1, g.hind[1] as V3, g.hind[2] as V3, 0.034, 0.0145); c.k = 0.01; c.limb(H + 2, g.hind[2] as V3, g.hind[3] as V3, 0.0152, 0.0145).ball([H + 1, H + 2, 0.5], [0.062, 0.158, -0.284], [0.0105, 0.016, 0.013]);
  c.tag = TAG.foot;
  for (const [b, x, z] of [[F + 3, 0.058, 0.176], [H + 3, 0.062, -0.232]] as const) { c.k = 0.012; c.ball(b, [x, 0.02, z], [0.0205, 0.0185, 0.03]); c.k = 0.005; for (const [dx, dz] of [[-0.013, 0.02], [-0.0045, 0.027], [0.0045, 0.027], [0.013, 0.02]] as const) c.ball(b, [x + dx, 0.0125, z + dz], [0.0062, 0.0095, 0.0115]); }
  c.tag = TAG.brush; c.k = 0.02; c.curve([T, T + 1, T + 2, T + 3], [...(g.tail as unknown as V3[]), [0, 0.742, -0.305]], [0.02, 0.0185, 0.0195, 0.0185, 0.007]);
  const eye: V3 = [0.0275, 0.6435, 0.4305];
  return { skin: c.skin(cell), bone: B.head, eyes: { at: eye, r: 0.0096, look: [0.42, 0.06, 1] }, paint: (p, n, tag) => {
    const [x, y, z] = p, ax = Math.abs(x), under = step(0.1, -0.5, n[1]);
    const light = Math.max(y < 0.5 ? under * step(0.3, 0.42, y + 0.1) : 0, step(0.075, 0.02, y) * 0.9, step(0.14, 0.25, z) * step(0.56, 0.4, y) * step(0.062, 0.015, ax), tag === TAG.brush ? step(0.68, 0.74, y) * 0.9 : 0, y > 0.55 && z > 0.4 ? step(0.61, 0.592, y) : 0, step(0.012, 0.005, ax) * step(0.41, 0.45, z) * step(0.6, 0.63, y) * 0.9);
    const dark = Math.max(tag === TAG.nose ? 1 : 0, near(p, eye, [0.016, 0.0125, 0.018]), step(0.47, 0.53, z) * step(0.58, 0.612, y) * 0.75, tag === TAG.ear ? step(0.69, 0.742, y) * 0.75 : 0, step(0.44, 0.46, z) * step(0.0045, 0.0015, Math.abs(y - (0.592 - (z - 0.43) * 0.08))));
    return [light, dark, tag === TAG.ear && n[2] > 0.25 ? step(0.25, 0.7, n[2]) * step(0.735, 0.705, y) * 0.7 : 0, 0];
  } };
}

function cat(cell: number): Beast {
  const g = RIGS.cat, c = new Clay(other), F = B.frontL, H = B.hindL, T = B.tail;
  c.k = 0.024;
  c.ball(B.chest, [0, 0.202, 0.065], [0.044, 0.053, 0.088]).ball(B.loin, [0, 0.202, -0.03], [0.044, 0.05, 0.1]).ball(B.hips, [0, 0.214, -0.112], [0.043, 0.047, 0.06]).ball(B.chest, [0, 0.202, 0.112], [0.034, 0.042, 0.034]);
  c.limb(B.neck, [0, 0.22, 0.115], [0, 0.262, 0.165], 0.036, 0.031).limb(B.nape, [0, 0.262, 0.165], [0, 0.288, 0.194], 0.031, 0.031);
  c.k = 0.012; c.ball(B.head, [0, 0.299, 0.211], [0.0435, 0.0385, 0.042]).ball(B.head, [0.0215, 0.284, 0.223], [0.0215, 0.021, 0.0255]);
  c.k = 0.008; c.ball(B.head, [0.0085, 0.2775, 0.2495], [0.013, 0.0108, 0.0135]).limb(B.head, [0, 0.303, 0.245], [0, 0.287, 0.2605], 0.0105, 0.0074);
  c.k = 0.003; c.ball(B.jaw, [0, 0.2655, 0.2465], [0.0125, 0.0078, 0.012]);
  c.tag = TAG.nose; c.k = 0.0015; c.ball(B.head, [0, 0.2865, 0.267], [0.0052, 0.0036, 0.003]);
  c.tag = TAG.ear; c.k = 0.006; c.limb(B.earL, [0.0255, 0.32, 0.206], [0.0375, 0.361, 0.202], 0.0185, 0.0014, 1, 0.42); c.k = 0.003; c.ball(B.earL, [0.0295, 0.335, 0.2148], [0.0095, 0.0185, 0.006], [-0.1, 0, -0.28], true);
  c.tag = TAG.hide; c.k = 0.018;
  c.ball([B.chest, F, 0.5], [0.03, 0.19, 0.095], [0.0155, 0.043, 0.027], [-0.3, 0, 0]).limb(F, g.front[0] as V3, g.front[1] as V3, 0.0185, 0.015);
  c.k = 0.01; c.limb(F + 1, g.front[1] as V3, g.front[2] as V3, 0.0138, 0.0098).limb(F + 2, g.front[2] as V3, g.front[3] as V3, 0.0098, 0.0092);
  c.k = 0.018; c.ball([B.hips, H, 0.55], [0.031, 0.188, -0.112], [0.0185, 0.05, 0.041], [-0.2, 0, 0]).limb(H, g.hind[0] as V3, g.hind[1] as V3, 0.0255, 0.0185);
  c.k = 0.01; c.limb(H + 1, g.hind[1] as V3, g.hind[2] as V3, 0.017, 0.0088).limb(H + 2, g.hind[2] as V3, g.hind[3] as V3, 0.0092, 0.009);
  c.tag = TAG.foot;
  for (const [b, x, z] of [[F + 3, 0.031, 0.1], [H + 3, 0.034, -0.131]] as const) { c.k = 0.006; c.ball(b, [x, 0.011, z], [0.0122, 0.0108, 0.0165]); c.k = 0.0025; for (const [dx, dz] of [[-0.0072, 0.0105], [0, 0.0145], [0.0072, 0.0105]] as const) c.ball(b, [x + dx, 0.007, z + dz], [0.0042, 0.0058, 0.0062]); }
  c.tag = TAG.brush; c.k = 0.01; c.curve([T, T + 1, T + 2, T + 3], [...(g.tail as unknown as V3[]), [0, 0.462, -0.21]], [0.0135, 0.012, 0.0115, 0.0112, 0.0075]);
  const eye: V3 = [0.0195, 0.2995, 0.2435];
  return { skin: c.skin(cell), bone: B.head, eyes: { at: eye, r: 0.0094, look: [0.34, 0.02, 1] }, paint: (p, n, tag) => {
    const [x, y, z] = p, ax = Math.abs(x), under = step(0.1, -0.5, n[1]);
    const light = Math.max(y < 0.25 && y > 0.08 ? under * 0.9 : 0, step(0.045, 0.012, y), step(0.09, 0.13, z) * step(0.255, 0.2, y) * step(0.03, 0.008, ax), z > 0.225 && y > 0.25 ? step(0.29, 0.279, y) : 0, near(p, [eye[0], eye[1] + 0.001, eye[2]], [0.0145, 0.013, 0.016]) * 0.55);
    const dark = Math.max(near(p, eye, [0.0125, 0.0102, 0.0135]), tag === TAG.brush ? step(0.43, 0.455, y) : 0, tag === TAG.ear ? step(0.346, 0.359, y) * 0.7 : 0, step(0.0018, 0.0006, Math.abs(y - 0.2735)) * step(0.246, 0.252, z) * 0.7);
    return [light, dark, tag === TAG.nose ? 1 : tag === TAG.ear && n[2] > 0.25 ? step(0.25, 0.7, n[2]) * step(0.357, 0.342, y) * 0.8 : 0, 0];
  } };
}

/** A cow of the Indian kind: a hump, a fold of skin under the neck, long hanging ears, horns like a lyre. */
function cow(cell: number): Beast {
  const g = RIGS.cow, c = new Clay(other), F = B.frontL, H = B.hindL, T = B.tail;
  c.k = 0.14;
  c.ball(B.chest, [0, 0.92, 0.28], [0.235, 0.31, 0.42]).ball(B.loin, [0, 0.89, -0.16], [0.27, 0.29, 0.48]).ball(B.hips, [0, 0.98, -0.52], [0.22, 0.23, 0.28]).ball(B.chest, [0, 0.86, 0.55], [0.15, 0.22, 0.16]);
  c.k = 0.08; c.limb([B.loin, B.hips, 0.5], [0, 1.165, 0.12], [0, 1.175, -0.6], 0.045, 0.045).ball(B.hips, [0.165, 1.12, -0.46], [0.045, 0.045, 0.07]).ball(B.hips, [0.095, 1.06, -0.755], [0.045, 0.05, 0.045]);
  c.k = 0.07; c.ball(B.chest, [0, 1.27, 0.37], [0.085, 0.13, 0.155], [-0.25, 0, 0]);
  c.k = 0.1; c.limb(B.neck, [0, 1.06, 0.52], [0, 1.25, 0.82], 0.2, 0.145, 0.62).limb(B.nape, [0, 1.25, 0.82], [0, 1.37, 1.0], 0.145, 0.105, 0.68);
  c.k = 0.05; c.limb([B.chest, B.neck, 0.6], [0, 0.72, 0.6], [0, 0.98, 0.86], 0.1, 0.085, 0.24).limb([B.neck, B.nape, 0.6], [0, 0.98, 0.86], [0, 1.2, 1.02], 0.085, 0.05, 0.28);
  // The head
  c.k = 0.045; c.ball(B.head, [0, 1.395, 1.055], [0.088, 0.085, 0.1], [0.75, 0, 0]).limb(B.head, [0, 1.36, 1.1], [0, 1.195, 1.3], 0.08, 0.058, 0.95).ball(B.head, [0.052, 1.3, 1.075], [0.042, 0.08, 0.068], [0.6, 0, 0]);
  c.k = 0.025; c.ball(B.head, [0.076, 1.378, 1.112], [0.027, 0.02, 0.034], [0.7, 0, 0]).ball(B.head, [0, 1.462, 1.02], [0.066, 0.03, 0.04]);
  c.k = 0.014; c.limb(B.jaw, [0, 1.255, 1.1], [0, 1.123, 1.268], 0.052, 0.036, 1);
  c.tag = TAG.nose; c.k = 0.022; c.ball(B.head, [0, 1.165, 1.322], [0.063, 0.045, 0.042], [0.7, 0, 0]); c.k = 0.008; c.ball(B.head, [0.034, 1.178, 1.362], [0.0105, 0.016, 0.017], [0.4, 0.5, 0.5], true);
  c.tag = TAG.ear; c.k = 0.02; c.limb(B.earL, [0.085, 1.415, 1.005], [0.175, 1.37, 0.985], 0.024, 0.042, 1, 0.38).limb(B.earL, [0.175, 1.37, 0.985], [0.24, 1.275, 0.98], 0.042, 0.013, 1, 0.38); c.k = 0.01; c.ball(B.earL, [0.178, 1.362, 1.007], [0.062, 0.023, 0.012], [0, 0, -0.75], true);
  c.tag = TAG.horn; c.k = 0.012; c.curve(B.head, [[0.048, 1.46, 1.02], [0.118, 1.535, 0.995], [0.142, 1.64, 1.01], [0.112, 1.735, 1.05]], [0.025, 0.0215, 0.015, 0.004], 5);
  // Legs
  c.tag = TAG.hide; c.k = 0.1;
  c.ball([B.chest, F, 0.45], [0.15, 0.92, 0.42], [0.075, 0.25, 0.15], [-0.3, 0, 0]).limb(F, g.front[0] as V3, g.front[1] as V3, 0.1, 0.08);
  c.k = 0.05; c.limb(F + 1, g.front[1] as V3, g.front[2] as V3, 0.072, 0.044); c.k = 0.03; c.ball([F + 1, F + 2, 0.5], [0.155, 0.415, 0.43], [0.044, 0.055, 0.046]).limb(F + 2, g.front[2] as V3, g.front[3] as V3, 0.034, 0.033).ball([F + 2, F + 3, 0.5], [0.15, 0.13, 0.4], [0.04, 0.042, 0.044]);
  c.k = 0.1; c.ball([B.hips, H, 0.5], [0.14, 0.9, -0.53], [0.095, 0.29, 0.19], [-0.25, 0, 0]).limb(H, g.hind[0] as V3, g.hind[1] as V3, 0.13, 0.1);
  c.k = 0.05; c.limb(H + 1, g.hind[1] as V3, g.hind[2] as V3, 0.088, 0.042); c.k = 0.03; c.ball([H + 1, H + 2, 0.5], [0.165, 0.515, -0.695], [0.034, 0.055, 0.045]).limb(H + 2, g.hind[2] as V3, g.hind[3] as V3, 0.039, 0.034).ball([H + 2, H + 3, 0.5], [0.16, 0.13, -0.622], [0.04, 0.042, 0.044]);
  for (const [b, x, z] of [[F + 3, 0.15, 0.4], [H + 3, 0.16, -0.622]] as const) { c.tag = TAG.hide; c.k = 0.025; c.limb(b, [x, 0.12, z], [x, 0.075, z + 0.035], 0.036, 0.042); c.tag = TAG.foot; c.k = 0.008; for (const dx of [-0.021, 0.021]) c.limb(b, [x + dx, 0.07, z + 0.035], [x + dx * 1.1, 0.012, z + 0.068], 0.027, 0.034, 0.72); }
  c.tag = TAG.udder; c.k = 0.05; c.ball(B.loin, [0, 0.625, -0.36], [0.085, 0.075, 0.11]); c.k = 0.015; for (const z of [-0.32, -0.4]) c.limb(B.loin, [0.045, 0.58, z], [0.05, 0.53, z], 0.014, 0.01);
  c.tag = TAG.hide; c.k = 0.035; c.curve([T, T + 1, T + 2], g.tail as unknown as V3[], [0.034, 0.02, 0.0155, 0.014], 3); c.tag = TAG.brush; c.k = 0.02; c.limb(T + 3, [0, 0.47, -0.865], [0, 0.35, -0.86], 0.02, 0.034).limb(T + 3, [0, 0.35, -0.86], [0, 0.2, -0.85], 0.034, 0.008);
  const eye: V3 = [0.0795, 1.345, 1.122];
  return { skin: c.skin(cell), bone: B.head, eyes: { at: eye, r: 0.0235, look: [0.86, 0.12, 0.6] }, paint: (p, n, tag) => {
    const [x, y, z] = p, ax = Math.abs(x), under = step(0.2, -0.6, n[1]);
    const light = Math.max(y < 1 ? under * 0.7 : 0, step(1.17, 1.21, y) * step(1.33, 1.25, y) * step(1.18, 1.28, z) * 0.9, step(0.55, 0.3, y) * 0.35);
    const dark = Math.max(tag === TAG.nose ? 0.95 : 0, tag === TAG.brush ? 1 : 0, near(p, eye, [0.045, 0.034, 0.05]) * 0.9, 0.5 * step(1.16, 1.34, y) * step(0.62, 0.4, z) * step(0.1, 0.3, z), 0.3 * step(0.5, 0.75, z) * step(1.2, 0.95, y) * step(1.1, 0.9, z), step(0.2, 0.09, y) * 0.35, tag === TAG.ear ? step(0.19, 0.25, ax) * 0.7 : 0);
    return [light, dark, tag === TAG.udder ? 0.8 : tag === TAG.ear && n[2] > 0.2 ? step(0.2, 0.6, n[2]) * step(0.25, 0.2, ax) * 0.7 : 0, tag === TAG.horn || tag === TAG.foot ? 1 : 0];
  } };
}
export const BEASTS: Record<Quad, { make: (cell: number) => Beast; cell: number }> = { dog: { make: dog, cell: 0.0042 }, cat: { make: cat, cell: 0.0024 }, cow: { make: cow, cell: 0.0115 } };
