import { z } from 'zod';
import { isAvatar } from '../avatars';

/** Cloth colours. None is close to a skin tone on purpose: clothes always read as clothes. */
export const CLOTH = {
  white: ['White', '#eeeae2'], cream: ['Cream', '#e3d9b8'], charcoal: ['Charcoal', '#34363b'], black: ['Black', '#1b1b1e'], grey: ['Grey', '#8b8f94'],
  navy: ['Navy', '#22304f'], indigo: ['Indigo', '#34507a'], sky: ['Sky', '#7fa6c4'], teal: ['Teal', '#2f6f73'], forest: ['Forest', '#2f5a3c'], sage: ['Sage', '#8ba184'], olive: ['Olive', '#6d6f3a'],
  marigold: ['Marigold', '#dc9a24'], lemon: ['Lemon', '#e6cf5a'], rust: ['Rust', '#a9472a'], red: ['Red', '#a8232f'], wine: ['Wine', '#6a1f37'], rose: ['Rose', '#c45a78'], plum: ['Plum', '#5b3566'], lilac: ['Lilac', '#9a88bd'], chestnut: ['Chestnut', '#5a3422'],
} as const;
export type ClothId = keyof typeof CLOTH;
export const PATTERNS = { plain: 'Plain', stripes: 'Stripes', checks: 'Checks', dots: 'Dots', block: 'Block print', wave: 'Waves' } as const;
export type PatternId = keyof typeof PATTERNS;
export const REGIONS = { top: 'Top', bottom: 'Trousers', shoes: 'Shoes' } as const;
export type RegionId = keyof typeof REGIONS;
/** One region of the clothes: a colour, a second one for the pattern, and how matt or shiny the cloth is. */
export type Layer = { base: ClothId; second: ClothId; pattern: PatternId };

export const HAIR = { own: ['As it is', '#7d6a58'], black: ['Black', '#1d1a1a'], brown: ['Brown', '#4a2f1f'], chestnut: ['Chestnut', '#6e3b22'], auburn: ['Auburn', '#8a3a1e'], honey: ['Honey', '#b07f3f'], blonde: ['Blonde', '#d2b077'], silver: ['Silver', '#b4b6ba'], plum: ['Plum', '#5a2a4a'], teal: ['Teal', '#27656a'], rose: ['Rose', '#b9667f'] } as const;
export type HairId = keyof typeof HAIR;
export const LIPS = { none: ['None', '#c08f80'], nude: ['Nude', '#a9655a'], rose: ['Rose', '#b5485c'], coral: ['Coral', '#cf5a45'], red: ['Red', '#a5141f'], berry: ['Berry', '#711d3c'], brick: ['Brick', '#8a3426'] } as const;
export const LIDS = { none: ['None', '#c9a692'], bronze: ['Bronze', '#8a5632'], smoke: ['Smoke', '#3f3a40'], plum: ['Plum', '#6b3a60'], sea: ['Sea', '#2f6a78'], gold: ['Gold', '#c0923d'], rose: ['Rose', '#b06a72'] } as const;
const keys = <T extends Record<string, unknown>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
const part = z.number().min(0).max(1);
/** Free for everyone, and always one click away from nothing at all. */
export const FaceMsg = z.object({ hair: z.enum(keys(HAIR)), streaks: z.enum(keys(HAIR)), gloss: part, lips: z.enum(keys(LIPS)), lids: z.enum(keys(LIDS)), liner: part, blush: part, brows: part, beard: part });
export type Face = z.infer<typeof FaceMsg>;
export const FACE_START: Face = { hair: 'own', streaks: 'own', gloss: 0.3, lips: 'none', lids: 'none', liner: 0, blush: 0, brows: 0, beard: 0 };

const id = z.string().min(1).max(64);
/** What someone chooses to wear: "own" is what the avatar came with, anything else is a garment or a bought thing of theirs. */
export const Choice = z.object({ avatar: z.string().refine(isAvatar), top: id, bottom: id, shoes: id, face: FaceMsg, worn: z.array(id).max(8) });
export type Choice = z.infer<typeof Choice>;
export const LayerMsg = z.object({ base: z.enum(keys(CLOTH)), second: z.enum(keys(CLOTH)), pattern: z.enum(keys(PATTERNS)) });
export const Design = LayerMsg.extend({ name: z.string().trim().min(1).max(24), region: z.enum(keys(REGIONS)), partner: z.boolean() });
export type Design = z.infer<typeof Design>;
export type Garment = Layer & { id: string; name: string; region: RegionId; by: string };
export const TAILOR = { price: 40, most: 24 } as const;

/** What everyone sees, worked out by the server: no ids of things, only how they look. */
export type Look = { top?: Layer; bottom?: Layer; shoes?: Layer; face: Face; worn: string[] };
export const LOOK_START: Look = { face: FACE_START, worn: [] };

/** Clothes from the shop, as they look when worn. */
const g = (region: RegionId, base: ClothId, second: ClothId = base, pattern: PatternId = 'plain') => ({ region, layer: { base, second, pattern } });
export const WEARABLE: Readonly<Record<string, { region: RegionId; layer: Layer }>> = {
  linen_shirt: g('top', 'cream'), silk_dress: g('top', 'wine', 'plum', 'wave'), knit_jumper: g('top', 'forest', 'sage', 'stripes'), cotton_kurta: g('top', 'marigold', 'white', 'block'),
  handloom_saree: g('top', 'rust', 'marigold', 'block'), rain_coat: g('top', 'lemon'), pyjamas: g('top', 'sky', 'white', 'checks'),
  canvas_shoes: g('shoes', 'white'), house_slippers: g('shoes', 'rust'), dance_shoes: g('shoes', 'black'), walking_boots: g('shoes', 'chestnut'), jutti: g('shoes', 'red', 'marigold', 'block'),
};
/** Things that sit on the body. Two of the same place never go together. */
export type Place = 'ears' | 'neck' | 'wrist' | 'other_wrist' | 'finger' | 'eyes' | 'head' | 'shoulder' | 'hair' | 'ankle';
export const ACCESSORIES: Readonly<Record<string, Place>> = {
  silver_earrings: 'ears', necklace: 'neck', indigo_scarf: 'neck', thin_ring: 'finger', bracelet: 'other_wrist', anklet: 'ankle', hair_pin: 'hair',
  field_watch: 'wrist', dress_watch: 'wrist', two_zone_watch: 'wrist', sun_hat: 'head', round_glasses: 'eyes', sun_glasses: 'eyes', canvas_bag: 'shoulder',
};

/** Turns a choice into a look, using only what the person really has. Pure, so it can be tested and shown before saving. */
export function resolveLook(c: Choice, garments: readonly Garment[], owned: readonly { id: string; item: string }[]): Look {
  const layer = (region: RegionId): Layer | undefined => {
    const made = garments.find((q) => q.id === c[region] && q.region === region), bought = WEARABLE[owned.find((q) => q.id === c[region])?.item ?? ''];
    return made ? { base: made.base, second: made.second, pattern: made.pattern } : bought?.region === region ? bought.layer : undefined;
  };
  const taken = new Set<Place>(), worn: string[] = [];
  for (const w of c.worn) { const item = owned.find((q) => q.id === w)?.item, place = item ? ACCESSORIES[item] : undefined; if (item && place && !taken.has(place)) { taken.add(place); worn.push(item); } }
  const look: Look = { face: c.face, worn };
  for (const r of keys(REGIONS)) { const l = layer(r); if (l) look[r] = l; }
  return look;
}
