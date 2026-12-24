export const ITEM_KINDS = { flowers: 'Flowers', treat: 'Treats', clothes: 'Clothes', shoes: 'Shoes', jewellery: 'Jewellery', watch: 'Watches', furniture: 'Furniture', art: 'Art', electronics: 'Electronics', kitchen: 'Kitchen', pet: 'Pet', ration: 'Ration', big: 'Big things' } as const;
export type ItemKind = keyof typeof ITEM_KINDS;
/** How it is built when it stands in the house. */
export type Shape = 'bouquet' | 'tin' | 'box' | 'mug' | 'pan' | 'folded' | 'shoes' | 'jewel' | 'watch' | 'table_lamp' | 'cushion' | 'armchair' | 'sofa' | 'frame' | 'speaker' | 'camera' | 'tv' | 'plush' | 'ball' | 'teapot' | 'candle'
  | 'books' | 'vase' | 'guitar' | 'side_table' | 'floor_lamp' | 'plant' | 'rug' | 'gramophone' | 'bag' | 'bottle' | 'clock' | 'hat' | 'projector' | 'car';
/** `top`: small enough for a table. `floor` and `wall` say how much room it takes: wide, high, deep. */
export type Item = { id: string; name: string; kind: ItemKind; price: number; line: string; colour: string; shape: Shape; stands: 'top' | 'floor' | 'wall' | 'drive'; size: readonly [number, number, number] };

const top = (shape: Shape) => ({ shape, stands: 'top' as const, size: [0.24, 0.24, 0.24] as const });
const floor = (shape: Shape, w: number, h: number, d: number) => ({ shape, stands: 'floor' as const, size: [w, h, d] as const });
const wall = (w: number, h: number, shape: Shape = 'frame') => ({ shape, stands: 'wall' as const, size: [w, h, 0.05] as const });
type Row = readonly [id: string, name: string, price: number, colour: string, line: string, how: Pick<Item, 'shape' | 'stands' | 'size'>];
const of = (kind: ItemKind, rows: readonly Row[]): Item[] => rows.map(([id, name, price, colour, line, how]) => ({ id, name, kind, price, colour, line, ...how }));

/** The shop. Prices are read from here by the server only. */
export const ITEMS: readonly Item[] = [
  ...of('flowers', [
    ['marigolds', 'Marigolds', 30, '#e39a2d', 'A paper cone, still damp', top('bouquet')], ['jasmine', 'Jasmine string', 30, '#f1ead4', 'Smells like the evening', top('bouquet')],
    ['roses', 'Red roses', 45, '#a8323a', 'A dozen, thorns taken off', top('bouquet')], ['sunflowers', 'Sunflowers', 35, '#e8b52f', 'They turn towards you', top('bouquet')],
    ['tulips', 'Tulips', 40, '#d9778a', 'Better on the third day', top('bouquet')], ['wild_flowers', 'Wild flowers', 30, '#8a7bb5', 'Picked, not arranged', top('bouquet')],
  ]),
  ...of('treat', [
    ['dark_chocolate', 'Dark chocolate', 35, '#4a2c22', 'With sea salt', top('box')], ['masala_chai_tin', 'Masala chai tin', 40, '#a8623f', 'Ginger, clove, and too much cardamom', top('tin')],
    ['kaju_katli', 'Kaju katli', 45, '#e6dcc6', 'Silver on top, gone by night', top('box')], ['honey_jar', 'Honey', 35, '#d8962f', 'From somebody’s uncle', top('tin')],
    ['mango_pickle', 'Mango pickle', 35, '#c9742a', 'Grandmother strength', top('tin')], ['macarons', 'Macarons', 50, '#c98fa0', 'Six colours, one argument', top('box')],
  ]),
  ...of('clothes', [
    ['wool_socks', 'Wool socks', 45, '#8a5a44', 'For cold floors', top('folded')], ['linen_shirt', 'Linen shirt', 120, '#d9cbb2', 'Better when it creases', top('folded')],
    ['indigo_scarf', 'Indigo scarf', 110, '#34507a', 'Block printed by hand', top('folded')], ['silk_dress', 'Silk dress', 250, '#7d2f45', 'For the ball room', top('folded')],
    ['knit_jumper', 'Knitted jumper', 160, '#5e7a5a', 'Sleeves a little long', top('folded')], ['cotton_kurta', 'Cotton kurta', 140, '#e2c88f', 'Cool on the balcony', top('folded')],
    ['handloom_saree', 'Handloom saree', 320, '#c4703f', 'Six yards and a story', top('folded')], ['rain_coat', 'Rain coat', 180, '#d8b45a', 'Yellow, so I can find you', top('folded')],
    ['pyjamas', 'Matching pyjamas', 130, '#8fa3a8', 'Two sets, no excuses', top('folded')], ['canvas_bag', 'Canvas bag', 100, '#34507a', 'Room for a book and an apple', top('bag')], ['round_glasses', 'Round glasses', 90, '#c79a4b', 'For reading, mostly', top('box')], ['sun_glasses', 'Sun glasses', 110, '#2a2320', 'For the balcony', top('box')], ['sun_hat', 'Sun hat', 90, '#e6d5b0', 'For the garden you will plant', top('hat')],
  ]),
  ...of('shoes', [
    ['canvas_shoes', 'Canvas shoes', 110, '#efe8db', 'White for one week', top('shoes')], ['house_slippers', 'House slippers', 50, '#a5573c', 'By the door, both pairs', top('shoes')],
    ['dance_shoes', 'Dance shoes', 220, '#2a2320', 'Soft soles', top('shoes')], ['walking_boots', 'Walking boots', 240, '#6b4630', 'Not only for walking', top('shoes')], ['jutti', 'Embroidered jutti', 150, '#c4455a', 'Left and right are the same, at first', top('shoes')],
  ]),
  ...of('jewellery', [
    ['silver_earrings', 'Silver earrings', 220, '#c8ccd0', 'Small bells', top('jewel')], ['thin_ring', 'Thin gold ring', 480, '#d8ac4a', 'Plain on purpose', top('jewel')], ['necklace', 'Pearl necklace', 900, '#efe6da', 'One pearl a little off round', top('jewel')],
    ['bracelet', 'Braided bracelet', 180, '#b08d57', 'Two strands', top('jewel')], ['anklet', 'Anklet', 200, '#c8ccd0', 'I hear you coming', top('jewel')], ['hair_pin', 'Hair pin', 120, '#4d7a86', 'Shaped like a leaf', top('jewel')],
  ]),
  ...of('watch', [
    ['field_watch', 'Field watch', 600, '#59604a', 'Set it to their time', top('watch')], ['dress_watch', 'Dress watch', 680, '#d8ac4a', 'Thin as a coin', top('watch')], ['two_zone_watch', 'Watch with two times', 750, '#34507a', 'Yours, and mine', top('watch')],
  ]),
  ...of('furniture', [
    ['table_lamp', 'Paper lamp', 150, '#f0d9a8', 'Warm light, no glare', top('table_lamp')], ['floor_cushion', 'Floor cushion', 90, '#a5573c', 'For the balcony', floor('cushion', 0.6, 0.2, 0.6)],
    ['armchair', 'Reading chair', 700, '#6f7f66', 'Sit sideways in it', floor('armchair', 0.85, 0.92, 0.85)], ['velvet_sofa', 'Velvet sofa', 1500, '#4d3a63', 'Room for two and a dog', floor('sofa', 2.0, 0.82, 0.88)],
    ['side_table', 'Side table', 160, '#7d4f33', 'For exactly two cups', floor('side_table', 0.45, 0.5, 0.45)], ['floor_lamp', 'Tall lamp', 240, '#e8c48a', 'Leans over your book', floor('floor_lamp', 0.42, 1.55, 0.42)],
    ['small_rug', 'Woven rug', 260, '#7d2f45', 'Warm under bare feet', floor('rug', 1.8, 0.012, 1.2)], ['fig_tree', 'Fig tree', 140, '#5f7466', 'Hates being moved', floor('plant', 0.5, 1.6, 0.5)], ['potted_fern', 'Fern', 70, '#c8714d', 'Talk to it', floor('plant', 0.4, 0.7, 0.4)],
  ]),
  ...of('art', [
    ['sea_print', 'Print of the sea', 160, '#4d7a86', 'The one from the trip', wall(1, 0.7)], ['mountain_print', 'Print of the hills', 160, '#7a8f6a', 'Before the rain', wall(1, 0.7)], ['two_birds', 'Two birds', 220, '#c4703f', 'Facing the same way', wall(0.7, 0.7)],
    ['city_night', 'City at night', 280, '#34507a', 'One window is lit', wall(1.2, 0.8)], ['abstract_red', 'Something red', 240, '#a8323a', 'You see a fish, I see a boat', wall(0.8, 1)], ['clay_vase', 'Clay vase', 80, '#c8714d', 'A little crooked', top('vase')], ['wall_clock', 'Wall clock', 130, '#efe7d9', 'Ticks quietly', wall(0.4, 0.4, 'clock')],
  ]),
  ...of('electronics', [
    ['small_speaker', 'Small speaker', 400, '#3b3b40', 'For slow songs', top('speaker')], ['film_camera', 'Film camera', 520, '#2f2b28', 'Thirty-six chances', top('camera')], ['television', 'Bigger television', 1200, '#1f2226', 'For the good sofa', floor('tv', 1.7, 1.55, 0.4)],
    ['projector', 'Projector', 1800, '#e6dcc6', 'A whole wall of film', top('projector')], ['gramophone', 'Record player', 650, '#7d4f33', 'It crackles', top('gramophone')], ['guitar', 'Guitar', 480, '#c08a4d', 'Three chords are enough', floor('guitar', 0.45, 1.1, 0.4)],
  ]),
  ...of('kitchen', [
    ['two_mugs', 'Two mugs', 60, '#5f7466', 'One is always yours', top('mug')], ['copper_pan', 'Copper pan', 140, '#b8734a', 'Heavy, warm, for good', top('pan')], ['teapot', 'Clay teapot', 110, '#a8623f', 'Pours without dripping', top('teapot')],
    ['spice_box', 'Spice box', 95, '#b9bcbd', 'Seven small bowls', top('tin')], ['beeswax_candles', 'Beeswax candles', 45, '#e8c98a', 'For no occasion', top('candle')], ['wooden_spoons', 'Wooden spoons', 40, '#b08d57', 'One for tasting', top('box')], ['cook_book', 'Cook book', 85, '#a5573c', 'Notes in the margin', top('books')],
  ]),
  ...of('pet', [
    ['yarn_mouse', 'Yarn mouse', 40, '#8f9c8c', 'It will be under the sofa by Sunday', top('plush')], ['rubber_ball', 'Rubber ball', 40, '#c9503a', 'Bounces further than you think', top('ball')],
    ['plush_bone', 'Plush bone', 40, '#e2c88f', 'Squeaks at four in the morning', top('plush')], ['pet_bed', 'Pet bed', 120, '#8a5a44', 'Will be ignored for your bed', floor('cushion', 0.8, 0.22, 0.8)], ['pet_scarf', 'Little scarf', 60, '#c4455a', 'Somebody looks very smart', top('folded')], ['tuna_feast', 'Tuna feast', 45, '#4d7a86', 'Bribery, plainly', top('tin')], ['fish_treats', 'Fish treats', 35, '#7d8f86', 'Smelly. Loved', top('tin')],
  ]),
  ...of('ration', [
    ['rice_sack', 'Rice', 15, '#e6dcc6', 'Long grain', top('bag')], ['lentils', 'Lentils', 15, '#c4703f', 'Three colours', top('bag')], ['vegetable_basket', 'Vegetables', 15, '#6f9c4a', 'What the market had', top('bag')], ['olive_oil', 'Good oil', 25, '#8f9c3a', 'For finishing', top('bottle')], ['coffee_beans', 'Coffee beans', 25, '#3a2417', 'For the other kind of morning', top('bag')],
  ]),
  ...of('big', [
    ['old_books', 'Shelf of old books', 380, '#7d2f45', 'All read once, some twice', top('books')], ['grand_rug', 'Large carpet', 900, '#34507a', 'Older than both of you', floor('rug', 3, 0.012, 2)],
    ['teddy', 'Very large bear', 350, '#b08d57', 'Takes a whole armchair', floor('plush', 0.8, 1, 0.8)], ['small_car', 'Small red car', 9000, '#b03a35', 'It waits in the drive', { shape: 'car', stands: 'drive', size: [1.7, 1.45, 3.8] }],
  ]),
];
/** Not for sale: what somebody painted at the easel. Each one is a different picture. */
export const PAINTINGS: readonly Item[] = ([['The hills at six', '#e39a5d', 1, 0.7], ['Our street, late', '#22324f', 0.9, 0.9], ['Two circles', '#efe0bd', 0.7, 0.9], ['The bay', '#8fb3bb', 1.1, 0.7], ['Rain on a window', '#5e6f86', 0.7, 1], ['A table for two', '#c4703f', 0.9, 0.7]] as const)
  .map(([name, colour, w, h], i) => ({ id: `painting_${i + 1}`, name, kind: 'art', price: 0, line: 'Painted at home', colour, ...wall(w, h) }));
export const itemById = (id: string): Item | undefined => ITEMS.find((x) => x.id === id) ?? PAINTINGS.find((x) => x.id === id);
export const CARD_MAX = 200;
