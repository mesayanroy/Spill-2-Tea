import * as THREE from 'three';
import type { Glyphs } from './build';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,’&-!?/:₹→é', PX = 64, W = 1024, H = 1024, ROW = Math.round(PX * 1.24);
/** Every letter that stands on a sign, once, in the two typefaces of the game. */
export async function letters(): Promise<{ glyphs: Glyphs; texture: THREE.Texture }> {
  const faces = { serif: '400 64px "Young Serif", Georgia, serif', sans: '700 64px "Figtree Variable", "Segoe UI", system-ui, sans-serif' };
  await Promise.all(Object.values(faces).map((f) => document.fonts.load(f, 'Aa').catch(() => []))).catch(() => []);
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = W; c.height = H; g.fillStyle = '#fff'; g.textBaseline = 'middle';
  const glyphs: Glyphs = { faces: {} }; let x = 2, y = 0;
  for (const [name, font] of Object.entries(faces)) { g.font = font; const set: Glyphs['faces'][string] = (glyphs.faces[name] = {}); for (const ch of LETTERS) { const adv = g.measureText(ch).width, w = Math.ceil(adv + 10); if (x + w > W) { x = 2; y += ROW + 2; } g.fillText(ch, x + 5, y + ROW * 0.53); set[ch] = [x / W, y / H, w / W, ROW / H, w / PX, adv / PX]; x += w + 2; } }
  const texture = new THREE.CanvasTexture(c); texture.flipY = false; texture.anisotropy = 8; return { glyphs, texture };
}
