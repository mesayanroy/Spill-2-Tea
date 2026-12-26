import { GLOW, type Look } from './shape';

/** What vehicles are made of. */
/** Paint takes the colour of the one vehicle. A livery keeps its own, but has the same lines between its panels. */
export const PAINT: Look = { c: '#ffffff', paint: 1, rough: 0.2 };
export const painted = (c: string, rough = 0.2): Look => ({ c, rough, paint: 0.5 });
export const CHROME: Look = { c: '#d3d6d8', rough: 0.16, metal: 1 };
export const ALLOY: Look = { c: '#a9adb2', rough: 0.3, metal: 0.9 };
export const STEEL: Look = { c: '#74787d', rough: 0.45, metal: 0.8 };
export const TYRE: Look = { c: '#1b1b1d', rough: 0.92 };
export const RUBBER: Look = { c: '#121314', rough: 0.7 };
export const PLASTIC: Look = { c: '#24262a', rough: 0.62 };
export const GLOSS: Look = { c: '#0c0d10', rough: 0.12 };
export const DARK: Look = { c: '#0b0b0c', rough: 0.95 };
export const LINING: Look = { c: '#3a3835', rough: 0.95 };
export const CEILING: Look = { c: '#8f8a82', rough: 0.95 };
export const SEAT: Look = { c: '#3c3a3b', rough: 0.88 };
export const PANE: Look = { c: '#0f1513', rough: 0.04 };
export const GLASS: Look = { c: '#131b1a', rough: 0.03, glass: true };
export const LENS: Look = { c: '#aeb6ba', rough: 0.1, metal: 0.55 };
export const HEAD: Look = { c: '#cfd6da', rough: 0.08, metal: 0.35, glow: GLOW.head };
export const TAIL: Look = { c: '#8c0f12', rough: 0.14, glow: GLOW.tail };
export const LEFT: Look = { c: '#c76a14', rough: 0.2, glow: GLOW.left };
export const RIGHT: Look = { c: '#c76a14', rough: 0.2, glow: GLOW.right };
export const REVERSE: Look = { c: '#e6e6e2', rough: 0.2 };
export const WORDING: Look = { c: '#f2f2ee', rough: 0.4 };
export const SKIN: Look = { c: '#5b3d2b', rough: 0.8 };
export const SHIRT: Look = { c: '#3e4a5c', rough: 0.95 };
