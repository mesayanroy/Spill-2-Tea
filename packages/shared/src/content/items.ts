export type ItemKind = 'flowers' | 'clothes' | 'jewellery' | 'watch' | 'furniture' | 'art' | 'electronics' | 'kitchen' | 'pet' | 'treat';
export type Item = { id: string; name: string; kind: ItemKind; price: number; line: string; colour: string };
const i = (id: string, name: string, kind: ItemKind, price: number, colour: string, line: string): Item => ({ id, name, kind, price, line, colour });

/** The shop. Prices are read from here by the server only. */
export const ITEMS: readonly Item[] = [
  i('marigolds', 'Marigolds', 'flowers', 30, '#e39a2d', 'A paper cone, still damp'),
  i('jasmine', 'Jasmine string', 'flowers', 30, '#f1ead4', 'Smells like the evening'),
  i('roses', 'Red roses', 'flowers', 45, '#a8323a', 'A dozen, thorns taken off'),
  i('dark_chocolate', 'Dark chocolate', 'treat', 35, '#4a2c22', 'With sea salt'),
  i('masala_chai_tin', 'Masala chai tin', 'treat', 40, '#a8623f', 'Ginger, clove, and too much cardamom'),
  i('yarn_mouse', 'Yarn mouse', 'pet', 40, '#8f9c8c', 'It will be under the sofa by Sunday'),
  i('rubber_ball', 'Rubber ball', 'pet', 40, '#c9503a', 'Bounces further than you think'),
  i('two_mugs', 'Two mugs', 'kitchen', 60, '#5f7466', 'One is always yours'),
  i('copper_pan', 'Copper pan', 'kitchen', 140, '#b8734a', 'Heavy, warm, for good'),
  i('wool_socks', 'Wool socks', 'clothes', 45, '#8a5a44', 'For cold floors'),
  i('linen_shirt', 'Linen shirt', 'clothes', 120, '#d9cbb2', 'Better when it creases'),
  i('indigo_scarf', 'Indigo scarf', 'clothes', 110, '#34507a', 'Block printed by hand'),
  i('silk_dress', 'Silk dress', 'clothes', 250, '#7d2f45', 'For the ball room'),
  i('silver_earrings', 'Silver earrings', 'jewellery', 220, '#c8ccd0', 'Small bells'),
  i('thin_ring', 'Thin gold ring', 'jewellery', 480, '#d8ac4a', 'Plain on purpose'),
  i('necklace', 'Pearl necklace', 'jewellery', 900, '#efe6da', 'One pearl a little off round'),
  i('field_watch', 'Field watch', 'watch', 600, '#59604a', 'Set it to their time'),
  i('table_lamp', 'Paper lamp', 'furniture', 150, '#f0d9a8', 'Warm light, no glare'),
  i('floor_cushion', 'Floor cushion', 'furniture', 90, '#a5573c', 'For the balcony'),
  i('armchair', 'Reading chair', 'furniture', 700, '#6f7f66', 'Sit sideways in it'),
  i('sea_print', 'Print of the sea', 'art', 160, '#4d7a86', 'The one from the trip'),
  i('small_speaker', 'Small speaker', 'electronics', 400, '#3b3b40', 'For slow songs'),
  i('film_camera', 'Film camera', 'electronics', 520, '#2f2b28', 'Thirty-six chances'),
  i('television', 'Bigger television', 'electronics', 1200, '#1f2226', 'For the good sofa'),
];
export const itemById = (id: string): Item | undefined => ITEMS.find((x) => x.id === id);
export const CARD_MAX = 200;
