import { SETS, stationOf, type Picture } from '@s2t/shared';
import * as THREE from 'three';
import { live } from '../world';

/** What the stations show. Each is a small moving drawing, 256 by 144, worked out from the house clock alone. */
type G = CanvasRenderingContext2D;
const W = 256, H = 144;
const disc = (g: G, x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const oval = (g: G, x: number, y: number, a: number, b: number, c: string, turn = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, 7); g.fill(); };
const box = (g: G, x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const shape = (g: G, c: string, ...p: [number, number][]) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => { if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); g.fill(); };
const line = (g: G, c: string, w: number, ...p: [number, number][]) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.forEach(([x, y], i) => { if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); };
const sky = (g: G, h: number, ...c: string[]) => { const s = g.createLinearGradient(0, 0, 0, h); c.forEach((x, i) => { s.addColorStop(i / (c.length - 1), x); }); g.fillStyle = s; g.fillRect(0, 0, W, h); };
const wrap = (v: number, n: number) => ((v % n) + n) % n, sin = Math.sin, cos = Math.cos;

const PICTURES: Record<Picture, (g: G, t: number) => void> = {
  sea(g, t) {
    const sun = 74 + 6 * sin(t / 40);
    sky(g, 88, '#3b3a6b', '#d0694a', '#f7c46c'); disc(g, 150, sun, 17, '#fff0c2');
    for (let i = 0; i < 4; i++) oval(g, wrap(t * (3 + i) + i * 80, 330) - 40, 22 + i * 12, 30, 3.5, 'rgba(255,214,170,.35)');
    box(g, 0, 88, W, 56, '#2d2f58');
    for (let i = 0; i < 90; i++) { const y = 89 + ((i * 37) % 55), near = 1 - Math.abs(((i * 53) % 90) / 45 - 1); box(g, 150 + sin(i * 12.9 + t * (0.7 + (i % 5) * 0.15)) * (20 + (y - 88) * 1.4), y, 5 + (y - 88) * 0.16, 1.2, `rgba(255,${170 + ((i * 7) % 60)},110,${0.2 + 0.5 * near})`); }
    const bx = 60 + wrap(t * 2, 90); shape(g, '#1d1c33', [bx - 13, 90], [bx + 13, 90], [bx + 9, 95], [bx - 9, 95]); shape(g, '#1d1c33', [bx, 88], [bx, 62], [bx + 13, 86]);
  },
  songs(g, t) { // two dancers on a terrace, under a string of lights
    sky(g, 112, '#1c1b3c', '#43325f', '#8a4f6b'); disc(g, 206, 30, 13, '#fbeecb'); disc(g, 201, 27, 11.5, 'rgba(58,46,88,.55)');
    for (let i = 0; i < 26; i++) disc(g, (i * 67) % W, (i * 29) % 58, 0.7, `rgba(255,255,255,${0.3 + 0.5 * Math.abs(sin(t * 0.8 + i * 2.1))})`);
    box(g, 0, 108, W, 36, '#3a2434'); for (let i = 0; i < 9; i++) line(g, '#4b3042', 1, [128 + (i - 4) * 22, 108], [128 + (i - 4) * 62, H]);
    for (let i = 0; i < 14; i++) box(g, i * 20 - 4, 92, 3, 16, '#54364a'); box(g, 0, 90, W, 3, '#64415a');
    for (let i = 0; i < 17; i++) { const x = i * 16, y = 20 + 16 * sin((i / 16) * Math.PI); if (i) line(g, '#2a1c30', 1, [x - 16, 20 + 16 * sin(((i - 1) / 16) * Math.PI)], [x, y]); disc(g, x, y + 3, 6, 'rgba(255,205,120,.16)'); disc(g, x, y + 3, 2, i % 2 ? '#ffd88a' : '#ffb36b'); }
    const s = sin(t * 1.47), turn = sin(t * 0.36), x = 128 + 13 * s; oval(g, x, 128, 26, 4, 'rgba(0,0,0,.3)');
    const a = x - 7 * turn, b = x + 8 * turn; // they turn slowly, so now the one, now the other is in front
    const she = () => { shape(g, '#c4455a', [b - 5, 84], [b + 5, 84], [b + 15 + 3 * s, 124], [b - 15 + 3 * s, 124]); box(g, b - 4, 68, 8, 18, '#c4455a'); disc(g, b, 62, 6, '#c98e6c'); oval(g, b + 2 * turn, 61, 7, 7.5, '#2a1712', 0.2); disc(g, b - 3 * turn, 63, 4.6, '#c98e6c'); };
    const he = () => { box(g, a - 7, 66, 14, 30, '#20283f'); box(g, a - 6, 94, 5, 31, '#171d30'); box(g, a + 1, 94, 5, 31, '#171d30'); disc(g, a, 58, 6.2, '#b87f5c'); oval(g, a, 54.5, 6.6, 4.4, '#1a1210'); };
    if (cos(t * 0.36) > 0) { he(); she(); } else { she(); he(); }
    line(g, '#20283f', 4, [a, 72], [(a + b) / 2, 80], [b, 78]); line(g, '#c98e6c', 2.6, [b, 72], [x + 20, 70 + 2 * s], [x + 27, 63 + 2 * s]);
  },
  match(g, t) { // seen from high up on the stand
    for (let i = 0; i < 8; i++) box(g, i * 32, 14, 32, 130, i % 2 ? '#3f8d4a' : '#469a52');
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.2; g.strokeRect(10, 24, 236, 110); line(g, 'rgba(255,255,255,.75)', 1.2, [128, 24], [128, 134]); g.beginPath(); g.arc(128, 79, 17, 0, 7); g.stroke(); g.strokeRect(10, 54, 28, 50); g.strokeRect(218, 54, 28, 50);
    const n = Math.floor(t / 1.6), u = t / 1.6 - n, spot = (k: number): [number, number] => [40 + 176 * Math.abs(sin(k * 2.17 + 0.4)), 36 + 86 * Math.abs(sin(k * 1.31 + 1))], [p, q] = [spot(n), spot(n + 1)], e = u * u * (3 - 2 * u), bx = p[0] + (q[0] - p[0]) * e, by = p[1] + (q[1] - p[1]) * e, high = 9 * sin(Math.PI * u) * (Math.hypot(q[0] - p[0], q[1] - p[1]) > 70 ? 1 : 0.2);
    for (let i = 0; i < 20; i++) { const red = i % 2, hx = red ? 40 + (i * 17) % 150 : 70 + (i * 23) % 150, hy = 34 + (i * 31) % 92, pull = 26 / (26 + Math.hypot(hx - bx, hy - by)), x = hx + (bx - hx) * pull + 5 * sin(t * 1.3 + i * 2), y = hy + (by - hy) * pull + 4 * cos(t * 1.1 + i * 3); oval(g, x + 2, y + 4, 4, 1.8, 'rgba(0,0,0,.25)'); disc(g, x, y, 3.4, red ? '#d8443c' : '#3f6fc4'); disc(g, x, y - 2.6, 1.7, i % 3 ? '#8d5a3c' : '#e0b08a'); }
    disc(g, 17, 79 + 8 * sin(t), 3.4, '#f2c84b'); disc(g, 239, 79 + 8 * cos(t), 3.4, '#f2c84b');
    oval(g, bx + 1, by + 2, 2, 1, 'rgba(0,0,0,.35)'); disc(g, bx, by - high, 1.9, '#fff');
    const min = Math.floor(wrap(t / 4, 90)), goals = Math.floor(min / 24); box(g, 0, 0, W, 16, '#14202e'); g.font = '700 10px sans-serif'; g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(`${min}'`, 8, 8.5); g.textAlign = 'center'; g.fillText(`REDS ${goals}  :  ${Math.floor((min + 14) / 40)} BLUES`, 128, 8.5);
  },
  cartoon(g, t) { // Mimi stalks, jumps, and never gets it
    sky(g, 100, '#8fd3e8', '#d7f0e4'); disc(g, 222, 26, 13, '#ffd95c');
    for (let i = 0; i < 3; i++) { const x = wrap(i * 110 - t * 5, 340) - 40; for (const [d, r] of [[-12, 8], [0, 12], [13, 9]] as const) disc(g, x + d, 28 + i * 11, r, '#fff'); }
    for (let i = 0; i < 5; i++) disc(g, wrap(i * 80 - t * 9, 400) - 60, 118, 46, '#8cc873'); box(g, 0, 104, W, 40, '#6fb95c');
    for (let i = 0; i < 12; i++) { const x = wrap(i * 29 - t * 24, 330) - 30, y = 112 + ((i * 17) % 26); line(g, '#4a9448', 1.4, [x, y + 6], [x, y]); for (let k = 0; k < 5; k++) disc(g, x + 2.4 * cos(k * 1.257), y + 2.4 * sin(k * 1.257), 1.7, ['#ff8fa8', '#fff', '#ffc94d'][i % 3]!); disc(g, x, y, 1.4, '#f2a12e'); }
    const c = wrap(t, 5.6), jump = c > 3.8 && c < 4.7 ? sin(((c - 3.8) / 0.9) * Math.PI) : 0, low = c > 3 && c < 3.8 ? 4 : 0, x = 92 + (c > 3 ? (c - 3) * 8 : 0) - (c > 4.7 ? (c - 4.7) * 24 : 0), y = 106 - 34 * jump + low, run = c < 3 || c > 4.7 ? sin(t * 13) : 0;
    const fx = 150 + 15 * sin(t * 1.3) + 18 * jump, fy = 62 + 9 * sin(t * 2.7) - 20 * jump, flap = Math.abs(sin(t * 15)); oval(g, x + 4, 124, 26 - 9 * jump, 3.4, 'rgba(0,0,0,.18)');
    line(g, '#e8833a', 5, [x - 20, y - 2], [x - 32, y - 12 - 4 * sin(t * 3)], [x - 28, y - 25 + 4 * sin(t * 3 + 1)]);
    for (const [k, d] of [[-14, 1], [-7, -1], [12, 1], [18, -1]] as const) line(g, '#d8742f', 5, [x + k, y + 5], [x + k + 6 * run * d + 7 * jump, y + 16 - 4 * jump]);
    oval(g, x, y, 23, 11.5, '#f09245'); for (const k of [-10, -2, 6]) line(g, '#c9651f', 2.4, [x + k, y - 10], [x + k + 2, y - 3]);
    const hx = x + 24, hy = y - 11; shape(g, '#f09245', [hx - 11, hy - 5], [hx - 9, hy - 18], [hx - 1, hy - 10]); shape(g, '#f09245', [hx + 11, hy - 5], [hx + 9, hy - 18], [hx + 1, hy - 10]); disc(g, hx, hy, 12, '#f09245'); oval(g, hx + 1, hy + 5, 6, 4.4, '#fff0dc');
    for (const k of [-4.6, 5.4]) { oval(g, hx + k, hy - 2, 3.4, wrap(t, 3.7) < 0.12 ? 0.6 : 4.2, '#fff'); disc(g, hx + k + 1.3, hy - 2 - 1.2 * jump, 1.9, '#21303a'); } disc(g, hx + 1.4, hy + 3, 1.5, '#b3463f'); for (const k of [-1, 1]) line(g, '#fff', 0.7, [hx + 5 * k, hy + 5], [hx + 15 * k, hy + 3]);
    for (const k of [-1, 1]) { oval(g, fx + 5 * k * (0.35 + flap * 0.65), fy - 3, 5.4 * (0.35 + flap * 0.65), 5.4, '#a45cc9', k * 0.4); oval(g, fx + 4 * k * (0.35 + flap * 0.65), fy + 4, 3.8 * (0.35 + flap * 0.65), 3.8, '#d99be8', -k * 0.4); } line(g, '#38243f', 1.6, [fx, fy - 5], [fx, fy + 6]);
  },
  kitchen(g, t) { // a pan from the side, things flying up and coming down again
    box(g, 0, 0, W, 98, '#f0dcb6'); for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) box(g, i * 30 + 1, j * 24 + 1, 28, 22, (i + j) % 2 ? '#f7ead0' : '#f3e2c2'); box(g, 0, 98, W, 46, '#8a5b3c'); box(g, 0, 98, W, 4, '#6d452c');
    line(g, '#6d452c', 2, [16, 16], [92, 16]); for (const [x, c] of [[26, '#5f7466'], [46, '#b56a4a'], [66, '#5f7466'], [84, '#c79a4b']] as const) { line(g, '#55402f', 1.4, [x, 16], [x, 30]); oval(g, x, 37, 5, 8, c); }
    box(g, 196, 66, 44, 32, '#c4703f'); oval(g, 218, 66, 22, 4, '#a5573c'); for (let i = 0; i < 6; i++) oval(g, 203 + i * 6, 56 - (i % 3) * 4, 3, 11, i % 2 ? '#4f9150' : '#66a85c', (i - 2.5) * 0.24);
    for (let i = 0; i < 7; i++) { const x = 84 + i * 14; shape(g, i % 2 ? '#3f8ee0' : '#69b0f0', [x - 5, 98], [x + 5, 98], [x + sin(t * 9 + i), 88 - 3 * Math.abs(sin(t * 7 + i * 2))]); }
    const c = wrap(t, 3.4), toss = c > 2.2 ? sin(((c - 2.2) / 1.2) * Math.PI) : 0, tilt = c > 2 && c < 2.35 ? -0.1 : 0;
    g.save(); g.translate(126, 84); g.rotate(tilt); shape(g, '#2d2f36', [-50, -9], [50, -9], [38, 5], [-38, 5]); line(g, '#23252b', 7, [48, -7], [92, -15]); oval(g, 0, -9, 50, 7, '#3b3e47'); oval(g, 0, -8.4, 43, 5, '#c98a3a'); g.restore();
    const food = ['#d8443c', '#5fa04e', '#f2b93b', '#e8dcc0', '#d8443c', '#5fa04e', '#f2b93b', '#a8573a', '#e8dcc0', '#d8443c'];
    for (const [i, col] of food.entries()) { const up = toss * (30 + ((i * 13) % 26)); g.save(); g.translate(94 + i * 7 + 2.4 * sin(t * 5 + i), 74 - up); g.rotate(toss * 7 + i + t * 0.4); g.fillStyle = col; g.fillRect(-3.4, -2.2, 6.8, 4.4); g.restore(); }
    for (let i = 0; i < 9; i++) { const u = wrap(t * 0.32 + i / 9, 1); oval(g, 126 + 34 * sin(i * 2.4) + 9 * sin(t + i + u * 4), 66 - u * 58, 5 + 12 * u, 4 + 9 * u, `rgba(255,255,255,${0.3 * (1 - u) * Math.min(1, u * 6)})`); }
  },
  train(g, t) { // a window at night, drops running over it
    sky(g, 100, '#0d1428', '#1c2745', '#33405f'); disc(g, 62, 28, 10, '#e9e4cf');
    for (const [speed, base, tall, c] of [[7, 84, 20, '#202b47'], [16, 92, 13, '#172038']] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 8) { const u = x + t * speed; g.lineTo(x, base - tall * (0.5 + 0.5 * sin(u * 0.021) * cos(u * 0.0083 + 1))); } g.lineTo(W, H); g.fill(); }
    box(g, 0, 100, W, 44, '#0f1628');
    for (let i = 0; i < 9; i++) { const x = wrap(i * 47 - t * 30, 420) - 60, y = 92 + (i % 3) * 5; box(g, x, y, 14, 9, '#0b101e'); shape(g, '#0b101e', [x - 2, y], [x + 16, y], [x + 7, y - 7]); box(g, x + 3, y + 3, 3, 3, '#ffcf7a'); if (i % 2) box(g, x + 9, y + 3, 3, 3, '#ffb95c'); }
    for (let i = 0; i < 4; i++) { const x = wrap(i * 130 - t * 150, 520) - 60; box(g, x, 40, 2.4, 104, '#070b16'); line(g, '#070b16', 1, [x, 46], [x + 65, 52], [x + 130, 46]); disc(g, x + 1, 44, 13, 'rgba(255,196,110,.13)'); disc(g, x + 1, 44, 2.6, '#ffd694'); }
    for (let i = 0; i < 26; i++) { const life = 3 + (i % 5), u = wrap(t / life + i * 0.37, 1), x = 14 + ((i * 61) % 228) + 6 * sin(u * 9 + i) - u * 10, y = 8 + u * u * 122; line(g, 'rgba(190,212,240,.24)', 1, [x + 3, y - 13], [x, y]); oval(g, x, y, 1.5, 2.2, 'rgba(220,234,252,.72)'); }
    g.strokeStyle = '#3c2a22'; g.lineWidth = 15; g.strokeRect(3, 3, W - 6, H - 6); g.strokeStyle = '#5a4032'; g.lineWidth = 2; g.strokeRect(10.5, 10.5, W - 21, H - 21);
    box(g, 172, 122, 60, 5, '#6b4a37'); box(g, 192, 109, 15, 13, '#e9e0cf'); g.strokeStyle = '#e9e0cf'; g.lineWidth = 2; g.beginPath(); g.arc(209, 115, 4, -1.4, 1.4); g.stroke(); for (let i = 0; i < 3; i++) { const u = wrap(t * 0.4 + i / 3, 1); disc(g, 199 + 3 * sin(u * 6 + i), 106 - 15 * u, 1.6 + 2 * u, `rgba(255,255,255,${0.28 * (1 - u)})`); }
  },
};

const FINE = 1.5;
/** The picture on the television and on the big screen. Drawn a few times a second. */
export class Film {
  readonly texture: THREE.CanvasTexture;
  private g: G;
  private last = 0;
  constructor() {
    const c = document.createElement('canvas'); c.width = W * FINE; c.height = H * FINE;
    this.g = c.getContext('2d')!; this.g.scale(FINE, FINE);
    this.texture = new THREE.CanvasTexture(c); this.texture.colorSpace = THREE.SRGBColorSpace; this.draw(0);
  }
  tick(now: number) { if (now - this.last > 95 || now < this.last) { this.last = now; this.draw(now); } }
  private draw(now: number) {
    const g = this.g, s = stationOf('tv', live.tuned.get('tv')), since = now - (live.tunedAt.get('tv') ?? -1e9);
    g.save(); g.clearRect(0, 0, W, H); PICTURES[s.picture ?? 'sea'](g, (now % 7.2e6) / 1000);
    if (since < 260) for (let i = 0; i < 420; i++) { const v = Math.random() * 255; box(g, Math.random() * W, Math.random() * H, 9, 2.6, `rgb(${v},${v},${v})`); } // between two stations
    else if (since < 4200) { // the name of the station, for a moment
      const text = `${SETS.tv.stations.indexOf(s) + 1}  ${s.name}`; g.globalAlpha = Math.min(1, (4200 - since) / 500); g.font = '600 11px sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
      box(g, 14, 20, g.measureText(text).width + 16, 20, 'rgba(14,18,28,.78)'); g.fillStyle = '#fff'; g.fillText(text, 22, 30.5);
    }
    g.restore(); this.texture.needsUpdate = true;
  }
}
