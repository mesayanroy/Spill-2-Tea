import * as THREE from 'three';
import { WORDS, WORDS_SIZE, type Word } from './words';

const SANS = '"Figtree Variable", Figtree, "Segoe UI", system-ui, sans-serif', SERIF = '"Young Serif", Georgia, serif';
/** Draws the picture with everything written on vehicles. Transparent places show the paint below. */
export function drawWords(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = WORDS_SIZE;
  const g = c.getContext('2d')!;
  const on = (w: Word, make: (x: number, y: number, wide: number, high: number) => void) => { const [x, y, wide, high] = WORDS[w]; g.save(); g.beginPath(); g.rect(x, y, wide, high); g.clip(); g.translate(x, y); make(0, 0, wide, high); g.restore(); };
  const text = (s: string, x: number, y: number, size: number, colour: string, font = SANS, weight = 700, most?: number) => { g.font = `${weight} ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = colour; g.fillText(s, x, y + size * 0.04, most); };
  const fill = (colour: string, w: number, h: number) => { g.fillStyle = colour; g.fillRect(0, 0, w, h); };
  for (const [w, back] of [['digits', '#f2f2ee'], ['digitsYellow', '#e3b21c']] as const) on(w, (_x, _y, wide, high) => { fill(back, wide, high); for (let i = 0; i < 10; i++) text(`${i}`, i * 48 + 24, high / 2, 66, '#15161a', SANS, 700); });
  for (const [w, back] of [['state', '#f2f2ee'], ['stateYellow', '#e3b21c']] as const) on(w, (_x, _y, wide, high) => { fill(back, wide, high); text('S2T', wide / 2, high / 2, 62, '#15161a', SANS, 700, wide - 14); });
  on('taxi', (_x, _y, w, h) => { fill('#fff3c4', w, h); text('TAXI', w / 2, h / 2, 56, '#1b1b1b', SANS, 800); });
  on('cab', (_x, _y, w, h) => { fill('#fdfdf6', w, h); text('CAB', w / 2, h / 2, 56, '#1f6b3a', SANS, 800); });
  on('police', (_x, _y, w, h) => { text('POLICE', w / 2, h / 2, 48, '#16254d', SANS, 800, w - 6); });
  on('call', (_x, _y, w, h) => { text('call 100', w / 2, h / 2, 40, '#16254d', SANS, 700, w - 6); });
  on('ambulance', (_x, _y, w, h) => { text('AMBULANCE', w / 2, h / 2, 74, '#b3151b', SANS, 800, w - 8); });
  on('mirrored', (_x, _y, w, h) => { g.translate(w, 0); g.scale(-1, 1); text('AMBULANCE', w / 2, h / 2, 74, '#b3151b', SANS, 800, w - 8); });
  on('route', (_x, _y, w, h) => { fill('#120d06', w, h); text('12', 52, h / 2, 60, '#ffb22e', SANS, 800); text('Lake Road · Station', w / 2 + 46, h / 2, 40, '#ffb22e', SANS, 600, w - 120); });
  on('routeSide', (_x, _y, w, h) => { fill('#120d06', w, h); text('12 Station', w / 2, h / 2, 40, '#ffb22e', SANS, 600); });
  on('coach', (_x, _y, w, h) => { fill('#120d06', w, h); text('Hill Express', w / 2, h / 2, 42, '#ffb22e', SANS, 600); });
  on('horn', (_x, _y, w, h) => { text('HORN PLEASE', w / 2, h / 2, 66, '#f6e7b0', SERIF, 400, w - 10); });
  on('licence', (_x, _y, w, h) => { fill('#f3efe2', w, h); g.fillStyle = '#1f6b3a'; g.fillRect(0, 0, w, 22); text('Your driver', w / 2, 12, 15, '#ffffff'); g.fillStyle = '#c9c2ae'; g.fillRect(12, 32, 48, 54); g.fillStyle = '#7d6a55'; g.beginPath(); g.arc(36, 52, 11, 0, 7); g.fill(); g.fillRect(20, 68, 32, 18); g.fillStyle = '#5b5a55'; for (const [y, l] of [[38, 118], [52, 96], [66, 108], [80, 70]] as const) g.fillRect(72, y, l, 5); });
  on('permit', (_x, _y, w, h) => { text('Goods Carrier', w / 2, h / 2, 44, '#f6e7b0', SERIF, 400, w - 8); });
  const petal = (x: number, y: number, r: number, n: number, colour: string, wide = 0.34) => { g.fillStyle = colour; for (let i = 0; i < n; i++) { g.save(); g.translate(x, y); g.rotate((i / n) * Math.PI * 2); g.beginPath(); g.ellipse(0, -r * 0.62, r * wide * 0.62, r * 0.4, 0, 0, 7); g.fill(); g.restore(); } };
  on('art', (_x, _y, w, h) => {
    fill('#b3261e', w, h); g.fillStyle = '#f1c232'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14); g.fillStyle = '#1b6e5a'; g.fillRect(0, 14, w, 10); g.fillRect(0, h - 24, w, 10);
    for (let i = 0; i < 4; i++) { const x = 60 + i * 120; petal(x, h / 2, 46, 10, '#f1c232'); petal(x, h / 2, 34, 10, '#e8712a'); g.fillStyle = '#fdf3d8'; g.beginPath(); g.arc(x, h / 2, 9, 0, 7); g.fill(); if (i < 3) { petal(x + 60, h / 2, 26, 6, '#2f9e7d'); g.fillStyle = '#fdf3d8'; g.beginPath(); g.arc(x + 60, h / 2, 5, 0, 7); g.fill(); } }
  });
  on('lotus', (_x, _y, w, h) => { fill('#176b7a', w, h); g.strokeStyle = '#f1c232'; g.lineWidth = 7; g.strokeRect(8, 8, w - 16, h - 16); for (const [a, r, col] of [[-0.95, 58, '#e66a86'], [0.95, 58, '#e66a86'], [-0.5, 62, '#f08fa3'], [0.5, 62, '#f08fa3'], [0, 66, '#fbd0d6']] as const) { g.save(); g.translate(w / 2, h * 0.74); g.rotate(a); g.fillStyle = col; g.beginPath(); g.ellipse(0, -r * 0.5, 15, r * 0.55, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#4aa06d'; g.beginPath(); g.ellipse(w / 2, h * 0.79, 46, 8, 0, 0, 7); g.fill(); });
  on('eye', (_x, _y, w, h) => { fill('#e39a1f', w, h); g.strokeStyle = '#7d1f16'; g.lineWidth = 7; g.strokeRect(8, 8, w - 16, h - 16); petal(w / 2, h / 2, 64, 12, '#1d5f8a', 0.3); petal(w / 2, h / 2, 46, 12, '#2f9e7d', 0.32); petal(w / 2, h / 2, 30, 8, '#f6e7b0', 0.4); g.fillStyle = '#7d1f16'; g.beginPath(); g.arc(w / 2, h / 2, 8, 0, 7); g.fill(); });
  on('fringe', (_x, _y, w, h) => { for (let i = 0; i < 12; i++) { g.fillStyle = ['#e8712a', '#f1c232', '#2f9e7d', '#c22f4b'][i % 4]!; g.beginPath(); g.moveTo((i * w) / 12, 0); g.lineTo(((i + 1) * w) / 12, 0); g.lineTo(((i + 0.5) * w) / 12, h - 6); g.fill(); } });
  const cup = (w: number, h: number, colour: string) => { g.save(); g.scale(w / 100, h / 100); g.fillStyle = g.strokeStyle = colour; g.beginPath(); g.moveTo(20, 44); g.lineTo(74, 44); g.bezierCurveTo(74, 70, 64, 82, 47, 82); g.bezierCurveTo(30, 82, 20, 70, 20, 44); g.fill(); g.lineWidth = 6; g.beginPath(); g.arc(75, 57, 10, -1.4, 1.7); g.stroke(); g.lineCap = 'round'; g.lineWidth = 5; for (const x of [36, 48, 60]) { g.beginPath(); g.moveTo(x, 36); g.bezierCurveTo(x - 7, 29, x + 7, 22, x, 13); g.stroke(); } g.fillRect(16, 87, 62, 5); g.restore(); };
  on('cup', (_x, _y, w, h) => { cup(w, h, '#a8432b'); }); on('bigCup', (_x, _y, w, h) => { cup(w, h, '#fbf1dc'); });
  on('airline', (_x, _y, w, h) => { text('Cha Air', w / 2, h / 2, 104, '#a8432b', SERIF, 400, w - 8); });
  on('belts', (_x, _y, w, h) => { fill('#1a1b1d', w, h); g.strokeStyle = g.fillStyle = '#ffd889'; g.lineWidth = 5; g.strokeRect(22, 22, 46, 16); g.strokeRect(76, 17, 22, 26); g.fillRect(98, 25, 30, 10); g.fillRect(12, 27, 10, 6); });
  on('exit', (_x, _y, w, h) => { fill('#0f7a43', w, h); text('EXIT', w / 2, h / 2, 42, '#f2fff6', SANS, 800); });
  on('card', (_x, _y, w, h) => { fill('#f3ead8', w, h); g.fillStyle = '#a8432b'; g.fillRect(0, 0, w, 26); text('Cha Air', w / 2, 13, 17, '#fbf1dc', SERIF, 400); g.strokeStyle = '#6c5b4a'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.strokeRect(10, 36 + i * 31, 36, 25); g.strokeRect(54, 36 + i * 31, 36, 25); g.beginPath(); g.arc(28, 45 + i * 31, 5, 0, 7); g.moveTo(22, 58 + i * 31); g.lineTo(34, 52 + i * 31); g.moveTo(62, 57 + i * 31); g.lineTo(82, 41 + i * 31); g.stroke(); } });
  on('dials', (_x, _y, w, h) => { fill('#0c0d10', w, h); for (const [x, r, part] of [[62, 44, 0.35], [186, 44, 0.2], [124, 24, 0.6]] as const) { g.strokeStyle = '#dfe7ea'; g.lineWidth = 3; g.beginPath(); g.arc(x, h / 2, r, 2.4, 7.0); g.stroke(); for (let i = 0; i <= 8; i++) { const a = 2.4 + (i / 8) * 4.6; g.beginPath(); g.moveTo(x + Math.cos(a) * r, h / 2 + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * (r - 7), h / 2 + Math.sin(a) * (r - 7)); g.stroke(); } g.strokeStyle = '#ff5a36'; const a = 2.4 + part * 4.6; g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x + Math.cos(a) * (r - 9), h / 2 + Math.sin(a) * (r - 9)); g.stroke(); } });
  on('screen', (_x, _y, w, h) => { fill('#dfe6e2', w, h); g.strokeStyle = '#ffffff'; g.lineWidth = 9; for (const [a, b, d, e] of [[0, 30, 220, 52], [60, 0, 78, 110], [150, 0, 140, 110], [0, 86, 220, 78]] as const) { g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.stroke(); } g.strokeStyle = '#2f7bd6'; g.lineWidth = 7; g.beginPath(); g.moveTo(72, 110); g.lineTo(66, 38); g.lineTo(145, 46); g.lineTo(149, 0); g.stroke(); g.fillStyle = '#2f7bd6'; g.beginPath(); g.arc(70, 82, 9, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.fillRect(6, 6, 58, 26); text('8 min', 35, 19, 17, '#22302c', SANS, 700); });
  on('meter', (_x, _y, w, h) => { fill('#160707', w, h); text('₹ 42.00', w / 2, h / 2, 26, '#ff4a34', SANS, 700); });
  on('keep', (_x, _y, w, h) => { fill('#f1c232', w, h); text('Hold on tight', w / 2, h / 2, 27, '#23231f', SANS, 700); });
  let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  on('cloth', (_x, _y, w, h) => { fill('#27506b', w, h); for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { g.fillStyle = ['#2d5b79', '#224861', '#356a8b', '#c98a3a'][rnd() < 0.05 ? 3 : Math.floor(rnd() * 3)]!; g.fillRect(x, y, rnd() < 0.5 ? 8 : 5, 4); } });
  on('leather', (_x, _y, w, h) => { fill('#4a3227', w, h); g.fillStyle = 'rgba(0,0,0,.28)'; for (let x = 20; x < w; x += 40) g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,220,190,.10)'; for (let x = 24; x < w; x += 40) g.fillRect(x, 0, 6, h); });
  on('weave', (_x, _y, w, h) => { fill('#8b2f2a', w, h); for (let y = 0; y < h; y += 20) for (let x = 0; x < w; x += 20) { g.fillStyle = (x + y) % 40 ? '#7a2723' : '#9a3a31'; g.fillRect(x, y, 20, 20); g.fillStyle = '#d8a24a'; g.fillRect(x + 8, y + 8, 4, 4); } });
  on('door', (_x, _y, w, h) => { text('S2T Cabs', w / 2, h * 0.36, 40, '#1f6b3a', SANS, 800); text('ride together', w / 2, h * 0.76, 24, '#4a5a50', SANS, 600); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8;
  return t;
}
