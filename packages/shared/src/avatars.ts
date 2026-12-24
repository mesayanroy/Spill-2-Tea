export type AvatarChoice = { id: string; body: 'woman' | 'man'; label: string };

const w = (id: string, label: string): AvatarChoice => ({ id, body: 'woman', label });
const m = (id: string, label: string): AvatarChoice => ({ id, body: 'man', label });

/** Adults only, each one checked by eye. Never widen this to the library's child models. */
export const AVATARS: readonly AvatarChoice[] = [
  w('Female_Adult_01', 'Pink shirt and jeans'), w('Female_Adult_03', 'Purple top'),
  w('Female_Adult_05', 'Rose blazer'), w('Female_Adult_06', 'Hijab and long tunic'),
  w('Female_Adult_08', 'Grey tee'), w('Female_Adult_09', 'Brown blazer'),
  w('Female_Adult_17', 'Green tee'), w('Female_Party_02', 'Curls and a patterned top'),
  m('Male_Adult_02', 'Cream jumper'), m('Male_Adult_04', 'Hoodie and teal tee'),
  m('Male_Adult_06', 'Red henley'), m('Male_Adult_08', 'Blue shirt'),
  m('Male_Adult_10', 'Red track jacket'), m('Male_Adult_12', 'Denim jacket'),
  m('Male_Adult_13', 'Argyle vest'), m('Male_Adult_15', 'Kurta and cap'),
];
export const isAvatar = (id: string): boolean => AVATARS.some((a) => a.id === id);
