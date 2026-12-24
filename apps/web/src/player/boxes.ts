import { DOOR_HEIGHT, HOUSE_SIZE, WALLS, solidSpans } from '@s2t/shared';

/** Depth of the garden strip around the house. */
export const GARDEN = 4;
type Box = { p: [number, number, number]; s: [number, number, number] };

/** Walls, railings and the garden wall as solid boxes: centre and half size. */
export function colliderBoxes(): Box[] {
  const out: Box[] = [];
  for (const w of WALLS) for (const [a, b] of solidSpans(w)) {
    const h = w.kind === 'railing' ? 0.6 : DOOR_HEIGHT, t = w.thickness / 2, c = (a + b) / 2, l = (b - a) / 2;
    out.push(w.axis === 'x' ? { p: [w.at, h, c], s: [t, h, l] } : { p: [c, h, w.at], s: [l, h, t] });
  }
  const cx = HOUSE_SIZE.x / 2, cz = HOUSE_SIZE.z / 2, hx = cx + GARDEN, hz = cz + GARDEN;
  out.push({ p: [cx, 1, -GARDEN - 0.5], s: [hx + 1, 1, 0.5] }, { p: [cx, 1, cz + hz + 0.5], s: [hx + 1, 1, 0.5] },
    { p: [-GARDEN - 0.5, 1, cz], s: [0.5, 1, hz + 1] }, { p: [cx + hx + 0.5, 1, cz], s: [0.5, 1, hz + 1] });
  return out;
}
