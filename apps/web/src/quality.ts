export type Quality = 'low' | 'medium' | 'high';
export type Settings = {
  dpr: number; msaa: number; ao: 'off' | 'half' | 'full'; aoSamples: number; bloom: boolean;
  sunMap: number; lampShadows: number;
  /** Shadow maps are redrawn once every this many frames. */
  shadowEvery: number;
};
export const QUALITY: Record<Quality, Settings> = {
  low: { dpr: 0.8, msaa: 0, ao: 'off', aoSamples: 0, bloom: false, sunMap: 1024, lampShadows: 0, shadowEvery: 3 },
  medium: { dpr: 1, msaa: 0, ao: 'half', aoSamples: 6, bloom: true, sunMap: 2048, lampShadows: 1, shadowEvery: 2 },
  high: { dpr: 1.5, msaa: 4, ao: 'full', aoSamples: 16, bloom: true, sunMap: 4096, lampShadows: 2, shadowEvery: 1 },
};
const KEY = 's2t.quality';
const known = (v: string | null): Quality | null => (v === 'low' || v === 'medium' || v === 'high' ? v : null);

/** Phones and tablets: many small dots and a chip that shares its warmth with your hands. */
export const handheld = (): boolean => matchMedia('(pointer: coarse)').matches;
/** Pixels per point. A small screen gets more of them, so that about as many are drawn on every handheld. */
export const sharpness = (q: Quality): number => (handheld() ? Math.min(q === 'low' ? 1.6 : 2, Math.max(1, Math.sqrt((q === 'low' ? 8e5 : 1.3e6) / (innerWidth * innerHeight)))) : QUALITY[q].dpr);
/** An explicit choice, from the address (for tests) or remembered from the menu. */
export const chosenQuality = (): Quality | null =>
  known(new URLSearchParams(location.search).get('quality')) ?? known(localStorage.getItem(KEY));
/** What this machine managed last time, so it is not tried out again on every visit. */
const AUTO = 's2t.quality.auto';
export const autoQuality = (): Quality | null => known(localStorage.getItem(AUTO)) ?? (handheld() ? 'low' : null);
export const rememberAuto = (q: Quality): void => { localStorage.setItem(AUTO, q); };
export const rememberQuality = (q: Quality): void => { localStorage.setItem(KEY, q); };

// For measuring: ?debug&set=msaa:0,ao:off changes single settings at every level.
const q = new URLSearchParams(location.search);
if (q.has('debug')) for (const pair of q.get('set')?.split(',') ?? []) {
  const [k, v] = pair.split(':');
  for (const s of Object.values(QUALITY)) Object.assign(s, { [k!]: v === 'true' ? true : v === 'false' ? false : Number.isNaN(Number(v)) ? v : Number(v) });
}
