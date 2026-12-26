import { STYLES, type Style } from '@s2t/shared/city';

/** Windows of each style in metres: how far apart, how wide, how high, and how high above the floor. The shader and the balconies built near by both read it. */
export const WINDOW: Record<Style, readonly [pitch: number, wide: number, high: number, sill: number]> = {
  plaster: [3.3, 1.4, 1.35, 0.95], old: [2.7, 1.05, 2.15, 0.55], glass: [1.6, 1.5, 2.7, 0.8], strip: [1.8, 1.72, 1.55, 1], brick: [3.1, 1.3, 1.6, 0.9], house: [3.6, 1.7, 1.4, 0.9],
  concrete: [3.4, 2.5, 1.85, 0.85], podium: [4.6, 4.2, 2.75, 0.15], white: [2.4, 2.1, 1.6, 0.95], shed: [4, 3.4, 0.7, 3.4], stone: [1.6, 0.5, 1.1, 0.9], plain: [6, 0, 0, 0],
};
export const TABLE = `const vec4 WINDOWS[${STYLES.length}] = vec4[${STYLES.length}](${STYLES.map((s) => `vec4(${WINDOW[s].map((v) => v.toFixed(3)).join(', ')})`).join(', ')});`;
export const columns = (style: Style, wide: number): number => Math.max(1, Math.floor(wide / WINDOW[style][0] + 0.5));
/** Which columns of a front have a balcony. The shader asks the same question of the same bits. */
export const balcony = (seed: number, column: number): boolean => ((seed >> (column % 11)) & 1) === 1;
export const BALCONIES: ReadonlySet<Style> = new Set<Style>(['plaster', 'old', 'house']);
