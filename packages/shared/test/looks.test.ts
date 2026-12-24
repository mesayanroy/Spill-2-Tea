import { describe, expect, it } from 'vitest';
import { ACCESSORIES, CLOTH, Choice, FACE_START, LOOK_START, WEARABLE, itemById, resolveLook, type Garment } from '../src/index';

const choice: Choice = { avatar: 'Female_Adult_08', top: 'own', bottom: 'own', shoes: 'own', face: FACE_START, worn: [] };
const shirt: Garment = { id: 'g1', name: 'Monsoon', region: 'top', base: 'teal', second: 'cream', pattern: 'block', by: 'Ben' };
describe('what somebody wears', () => {
  it('is as they came until they choose', () => { expect(resolveLook(choice, [shirt], [])).toEqual(LOOK_START); });
  it('uses a garment only where it belongs', () => {
    expect(resolveLook({ ...choice, top: 'g1' }, [shirt], []).top).toEqual({ base: 'teal', second: 'cream', pattern: 'block' });
    expect(resolveLook({ ...choice, shoes: 'g1' }, [shirt], []).shoes).toBeUndefined();
  });
  it('leaves out what is not theirs, and never two for one place', () => {
    const own = [{ id: 'a', item: 'field_watch' }, { id: 'b', item: 'dress_watch' }, { id: 'c', item: 'necklace' }, { id: 'd', item: 'linen_shirt' }];
    expect(resolveLook({ ...choice, top: 'd', worn: ['a', 'b', 'c', 'nobody', 'd'] }, [], own)).toMatchObject({ top: WEARABLE.linen_shirt!.layer, worn: ['field_watch', 'necklace'] });
  });
  it('knows every item it dresses people in', () => { for (const id of [...Object.keys(WEARABLE), ...Object.keys(ACCESSORIES)]) expect(itemById(id), id).toBeDefined(); });
  it('refuses unknown avatars, colours and long lists', () => {
    expect(Choice.safeParse({ ...choice, avatar: 'Male_Child_01' }).success).toBe(false);
    expect(Choice.safeParse({ ...choice, face: { ...FACE_START, hair: 'nope' } }).success).toBe(false);
    expect(Choice.safeParse({ ...choice, worn: Array(9).fill('a') }).success).toBe(false);
  });
  it('has no cloth that could pass for skin', () => { // clothes always read as clothes
    for (const [id, [, hex]] of Object.entries(CLOTH)) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number], max = Math.max(r, g, b), min = Math.min(r, g, b), hue = max === min ? 0 : ((max === r ? (g - b) / (max - min) : max === g ? 2 + (b - r) / (max - min) : 4 + (r - g) / (max - min)) * 60 + 360) % 360, sat = max ? (max - min) / max : 0;
      expect(hue > 12 && hue < 34 && sat > 0.2 && sat < 0.62 && max > 0.4, id).toBe(false);
    }
  });
});
