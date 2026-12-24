import { CURTAINS } from '../house/openings';
import { DOORS, OPEN_ROOMS, ROOMS, ROOM_IDS, WALL_OUT, roomCentre } from '../house/plan';
import { GAMES, GOAL, RIM, type GameId } from '../play/games';
import type { Anchor, HouseObject, Vec3, Verb, VerbId } from './types';

export const VERBS: Record<VerbId, Verb> = {
  sit: { id: 'sit', label: 'Sit', mode: 'solo' },
  lie: { id: 'lie', label: 'Lie down', mode: 'solo' },
  sleep: { id: 'sleep', label: 'Sleep side by side', mode: 'pair', pair: 'sleep' },
  cuddle: { id: 'cuddle', label: 'Cuddle here', mode: 'pair', pair: 'cuddle' },
  work: { id: 'work', label: 'Start work', mode: 'solo' },
  shop: { id: 'shop', label: 'Browse the shop', mode: 'solo' },
  wrap: { id: 'wrap', label: 'Wrap a gift', mode: 'solo' },
  cook: { id: 'cook', label: 'Cook', mode: 'either', pair: 'cook' },
  tea: { id: 'tea', label: 'Make tea', mode: 'either', pair: 'tea' },
  wash: { id: 'wash', label: 'Wash the dishes', mode: 'solo' },
  eat: { id: 'eat', label: 'Eat', mode: 'either', pair: 'eat' },
  put_down: { id: 'put_down', label: 'Put it here', mode: 'solo' },
  take: { id: 'take', label: 'Pick it up', mode: 'solo' },
  open_gift: { id: 'open_gift', label: 'Open the gift', mode: 'solo' },
  note: { id: 'note', label: 'Leave a note', mode: 'solo' },
  store: { id: 'store', label: 'Store or fetch', mode: 'solo' },
  stock: { id: 'stock', label: 'Refill the ration', mode: 'solo' },
  dress: { id: 'dress', label: 'Change clothes', mode: 'solo' },
  load: { id: 'load', label: 'Load the dishwasher', mode: 'solo' },
  ...(Object.fromEntries((Object.keys(GAMES) as GameId[]).map((id) => [id, { id, label: GAMES[id].alone ?? GAMES[id].name, mode: GAMES[id].alone ? 'either' : 'pair', pair: id } satisfies Verb])) as Record<GameId, Verb>),
};

const HALF = Math.PI / 2;
const seat = (id: string, x: number, y: number, z: number, yaw = 0): Anchor => ({ id, at: [x, y, z], yaw, pose: 'sit' });
const stand = (id: string, x: number, z: number, yaw = Math.PI): Anchor => ({ id, at: [x, 0, z], yaw, pose: 'stand' });
const SOFA_SEATS = [seat('left', -0.72, 0.43, 0.08), seat('middle', 0, 0.43, 0.08), seat('right', 0.72, 0.43, 0.08)];
const BED_SIDES: Anchor[] = [{ id: 'left', at: [-0.44, 0.56, 0.05], yaw: 0, pose: 'lie' }, { id: 'right', at: [0.44, 0.56, 0.05], yaw: 0, pose: 'lie' }];

const sofa = (id: string, name: string, x: number, z: number, yaw: number, colour: string): HouseObject =>
  ({ id, name, room: 'living_room', model: { kind: 'sofa', size: [2.5, 0.82, 0.88], colour }, at: [x, 0, z], yaw, anchors: SOFA_SEATS, verbs: ['sit', 'cuddle'], doings: ['watch'] });
const diningChair = (i: number, x: number, z: number, yaw: number): HouseObject =>
  ({ id: `dining_chair_${i}`, name: 'Dining chair', room: 'living_room', model: { kind: 'chair', size: [0.46, 0.88, 0.5], colour: '#b56a4a', wood: 'walnut' }, at: [x, 0, z], yaw, anchors: [seat('seat', 0, 0.47, 0)], verbs: ['sit'] });
const desk = (n: 1 | 2, x: number, z: number): HouseObject =>
  ({ id: `desk_${n}`, name: 'Desk', room: `working_room_${n}`, model: { kind: 'desk', size: [1.6, 0.74, 0.72], wood: n === 1 ? 'oak' : 'walnut' }, at: [x, 0, z], yaw: HALF, anchors: [], verbs: ['work', 'note'], surface: 0.74 });
const deskChair = (n: 1 | 2, x: number, z: number, colour: string): HouseObject =>
  ({ id: `desk_chair_${n}`, name: 'Desk chair', room: `working_room_${n}`, model: { kind: 'chair', size: [0.52, 0.94, 0.52], colour }, at: [x, 0, z], yaw: -HALF, anchors: [seat('seat', 0, 0.47, 0)], verbs: ['work', 'sit'], doings: ['meeting'] });

const LIGHT = { on: 'Turn the lamp on', off: 'Turn the lamp off', start: true };
/** Shorthand for dressing rooms: something against a wall, facing into the room. */
type More = Partial<Omit<HouseObject, 'model'>> & { colour?: string; wood?: 'oak' | 'walnut'; /** Height it stands at. */ lift?: number };
const put = (id: string, name: string, room: HouseObject['room'], kind: HouseObject['model']['kind'], size: Vec3, x: number, z: number, yaw: number, { colour, wood, lift = 0, ...more }: More = {}): HouseObject =>
  ({ id, name, room, model: { kind, size, colour, wood }, at: [x, lift, z], yaw, anchors: [], verbs: [], ...more });
const basin = (id: string, room: HouseObject['room'], w: number, x: number, z: number, yaw: number): HouseObject =>
  put(id, 'Basin', room, 'basin', [w, 0.86, 0.5], x, z, yaw, { colour: '#7d8f86', doings: w > 1.4 ? ['brush_teeth', 'wash_hands', 'freshen_up'] : ['wash_hands', 'brush_teeth', 'freshen_up'], anchors: w > 1.4 ? [stand('a', -0.42, 0.62), stand('b', 0.42, 0.62)] : [stand('a', 0, 0.62)] });
const shower = (id: string, room: HouseObject['room'], x: number, z: number, yaw: number): HouseObject =>
  put(id, 'Shower', room, 'shower', [1, 2.1, 0.95], x, z, yaw, { doings: ['shower'], anchors: [{ id: 'in', at: [0, 0.05, 0], yaw: 0, pose: 'stand', inside: true }] });
const plant = (id: string, room: HouseObject['room'], x: number, z: number, h = 1.3): HouseObject => put(id, 'Plant', room, 'plant', [0.46, h, 0.46], x, z, x * 7, { colour: '#c8714d' });
const picture = (id: string, room: HouseObject['room'], x: number, z: number, yaw: number, w: number, h: number, colour: string): HouseObject => put(id, 'Painting', room, 'picture', [w, h, 0.04], x, z, yaw, { colour, soft: true });

const rug = (id: string, room: HouseObject['room'], x: number, z: number, w: number, d: number, colour: string): HouseObject => put(id, 'Rug', room, 'rug', [w, 0.012, d], x, z, 0, { colour, soft: true });
const towels = (id: string, room: HouseObject['room'], x: number, z: number, yaw: number, colour: string): HouseObject => put(id, 'Towels', room, 'towel_rail', [0.75, 0.72, 0.1], x, z, yaw, { colour, soft: true, lift: 0.75 });
const cupboard = (id: string, room: HouseObject['room'], x: number, z: number, yaw: number, w: number, colour: string): HouseObject => put(id, 'Cupboard', room, 'cabinet', [w, 1.8, 0.34], x, z, yaw, { colour, wood: 'oak' });

const DRESSED: readonly HouseObject[] = [
  // Living room: three sofas around a low table, looking at the television on the south wall.
  { id: 'living_rug', name: 'Rug', room: 'living_room', model: { kind: 'rug', size: [4.4, 0.012, 3.0], colour: '#a5573c' }, at: [21, 0, 9.2], yaw: 0, soft: true, anchors: [], verbs: [] },
  sofa('sofa_main', 'Big sofa', 21, 7.35, 0, '#6f7f66'),
  sofa('sofa_west', 'West sofa', 18.15, 9.3, HALF, '#c9a27a'),
  sofa('sofa_east', 'East sofa', 23.85, 9.3, -HALF, '#c9a27a'),
  { id: 'coffee_table', name: 'Coffee table', room: 'living_room', model: { kind: 'table', size: [1.3, 0.4, 0.7], wood: 'walnut' }, at: [21, 0, 9.3], yaw: 0, anchors: [], verbs: ['put_down'], surface: 0.4 },
  { id: 'tv', name: 'Television', room: 'living_room', model: { kind: 'tv', size: [1.9, 1.75, 0.42], wood: 'walnut' }, at: [21, 0, 11.18], yaw: Math.PI, anchors: [], verbs: [], power: { on: 'Turn the TV on', off: 'Turn the TV off', start: false } },
  { id: 'living_lamp', name: 'Lamp', room: 'living_room', model: { kind: 'lamp', size: [0.42, 1.55, 0.42], colour: '#e8c48a' }, at: [19.35, 0, 7.1], yaw: 0, anchors: [], verbs: [], power: LIGHT },
  // Dining, at the east end.
  { id: 'dining_table', name: 'Dining table', room: 'living_room', model: { kind: 'table', size: [2.0, 0.75, 0.95], wood: 'walnut' }, at: [27.9, 0, 7.8], yaw: 0, anchors: [], verbs: ['eat', 'put_down', 'note'], surface: 0.75, power: { on: 'Set the table', off: 'Clear the table', start: false } },
  put('table_set', 'Table for two', 'living_room', 'table_set', [1.8, 0.02, 0.9], 27.9, 7.8, 0, { soft: true, lift: 0.75 }),
  put('candles', 'Candles', 'living_room', 'candles', [0.3, 0.3, 0.12], 27.25, 7.8, 0, { soft: true, lift: 0.75, power: { on: 'Light the candles', off: 'Blow out the candles', start: false } }),
  ...[27.25, 27.9, 28.55].flatMap((x, i) => [diningChair(i + 1, x, 7.13, 0), diningChair(i + 4, x, 8.47, Math.PI)]),
  // Bedrooms.
  { id: 'main_bed', name: 'Our bed', room: 'main_bedroom', model: { kind: 'bed', size: [1.9, 1.05, 2.16], colour: '#c7b9a4', wood: 'walnut' }, at: [6.84, 0, 8.6], yaw: -HALF, anchors: BED_SIDES, verbs: ['lie', 'sleep', 'note'], surface: 0.56 },
  { id: 'nightstand_1', name: 'Nightstand', room: 'main_bedroom', model: { kind: 'nightstand', size: [0.46, 0.52, 0.4], wood: 'walnut' }, at: [7.7, 0, 7.36], yaw: -HALF, anchors: [], verbs: ['put_down'], surface: 0.52, power: LIGHT },
  { id: 'nightstand_2', name: 'Nightstand', room: 'main_bedroom', model: { kind: 'nightstand', size: [0.46, 0.52, 0.4], wood: 'walnut' }, at: [7.7, 0, 9.84], yaw: -HALF, anchors: [], verbs: ['put_down'], surface: 0.52, power: LIGHT },
  { id: 'guest_bed', name: 'Guest bed', room: 'bedroom_2', model: { kind: 'bed', size: [1.7, 0.98, 2.1], colour: '#8fa3a8', wood: 'oak' }, at: [18.8, 0, 1.3], yaw: -HALF, anchors: BED_SIDES, verbs: ['lie', 'sleep'], surface: 0.56 },
  // Work.
  desk(1, 8.46, 6.75), deskChair(1, 9.16, 6.75, '#4d6a73'),
  desk(2, 8.46, 12.2), deskChair(2, 9.16, 12.2, '#8a5a44'),
  // Main kitchen: a run along the south wall and an island.
  { id: 'fridge', name: 'Fridge', room: 'main_kitchen', model: { kind: 'fridge', size: [0.72, 1.82, 0.68], colour: '#e9e4da' }, at: [31.73, 0, 17.08], yaw: Math.PI, anchors: [], verbs: ['note'], pin: [0.05, 1.35, 0.345], power: { on: 'Open the fridge', off: 'Close the fridge', start: false } },
  { id: 'counter_left', name: 'Dishwasher', room: 'main_kitchen', model: { kind: 'dishwasher', size: [0.8, 0.9, 0.62], colour: '#5f7466' }, at: [32.5, 0, 17.11], yaw: Math.PI, anchors: [stand('load', 0, 1.15)], verbs: ['load', 'put_down'], surface: 0.9 },
  { id: 'stove', name: 'Stove', room: 'main_kitchen', model: { kind: 'stove', size: [0.9, 0.9, 0.62], colour: '#5f7466' }, at: [33.35, 0, 17.11], yaw: Math.PI, anchors: [stand('stir', 0, 0.62), stand('chop', -0.95, 0.62), stand('bake', 0, 1.05)], verbs: ['cook'], doings: ['bake'] },
  { id: 'counter_mid', name: 'Counter', room: 'main_kitchen', model: { kind: 'counter', size: [1.1, 0.9, 0.62], colour: '#5f7466' }, at: [34.35, 0, 17.11], yaw: Math.PI, anchors: [], verbs: ['cook', 'put_down'], surface: 0.9 },
  { id: 'sink', name: 'Sink', room: 'main_kitchen', model: { kind: 'sink', size: [1.0, 0.9, 0.62], colour: '#5f7466' }, at: [35.4, 0, 17.11], yaw: Math.PI, anchors: [stand('wash', 0, 0.62)], verbs: ['wash'] },
  { id: 'island', name: 'Kitchen island', room: 'main_kitchen', model: { kind: 'counter', size: [2.0, 0.9, 0.9], colour: '#7b5a44' }, at: [34.6, 0, 14.3], yaw: 0, anchors: [], verbs: ['put_down'], surface: 0.9 },
  // Small kitchen: tea.
  { id: 'tea_counter', name: 'Kettle', room: 'kitchen_small', model: { kind: 'tea_counter', size: [2.2, 0.9, 0.62], colour: '#a8623f' }, at: [13.8, 0, 4.39], yaw: 0, anchors: [stand('a', -0.36, 0.62), stand('b', 0.36, 0.62)], verbs: ['tea', 'put_down'], surface: 0.9 },
  // Shop and wrapping.
  { id: 'shop_terminal', name: 'Shop', room: 'inventory', model: { kind: 'terminal', size: [1.2, 0.95, 0.5], wood: 'oak' }, at: [38.7, 0, 0.42], yaw: 0, anchors: [], verbs: ['shop'] },
  { id: 'wrapping_table', name: 'Gift-wrapping table', room: 'inventory', model: { kind: 'table', size: [1.5, 0.9, 0.7], wood: 'oak' }, at: [43.4, 0, 1.6], yaw: -HALF, anchors: [], verbs: ['wrap', 'put_down'], surface: 0.9 },
  { id: 'inventory_shelf', name: 'Shelves', room: 'inventory', model: { kind: 'shelf', size: [2.2, 1.9, 0.38], wood: 'oak' }, at: [38.4, 0, 3.72], yaw: Math.PI, anchors: [], verbs: ['store'] },
  // Bathrooms. Glass is frosted, and the bath is all foam.
  put('bathtub', 'Bathtub', 'main_bathroom', 'tub', [1.9, 0.62, 1.0], 21.5, 12.12, 0, { doings: ['bath'], anchors: [{ id: 'left', at: [-0.46, 0.0, 0], yaw: HALF, pose: 'sit', inside: true }, { id: 'right', at: [0.46, 0.0, 0], yaw: -HALF, pose: 'sit', inside: true }] }),
  basin('double_basin', 'main_bathroom', 1.7, 18.6, 15.14, Math.PI), shower('shower_main', 'main_bathroom', 24.6, 12.1, 0),
  put('toilet_main', 'Toilet', 'main_bathroom', 'toilet', [0.4, 0.78, 0.66], 25.9, 15.05, Math.PI), plant('plant_bath', 'main_bathroom', 16.8, 12.05),
  put('bath_rug', 'Bath mat', 'main_bathroom', 'rug', [1.6, 0.012, 0.9], 21.5, 13.25, 0, { colour: '#7d8f86', soft: true }),
  basin('basin_1', 'bathroom_1', 0.9, 10.2, 3.64, Math.PI), shower('shower_1', 'bathroom_1', 8.6, 0.6, 0), put('toilet_1', 'Toilet', 'bathroom_1', 'toilet', [0.4, 0.78, 0.66], 10.9, 0.48, 0),
  basin('basin_2', 'bathroom_2', 0.9, 7.64, 19, -HALF), shower('shower_2', 'bathroom_2', 7.35, 20.9, Math.PI), put('toilet_2', 'Toilet', 'bathroom_2', 'toilet', [0.4, 0.78, 0.66], 3.72, 20.6, HALF),
  // Laundry.
  put('washer', 'Washing machine', 'laundry', 'washer', [0.62, 0.86, 0.62], 15.84, 8.6, -HALF, { colour: '#eee9df', power: { on: 'Start a wash', off: 'Stop the wash', start: false } }),
  put('dryer', 'Dryer', 'laundry', 'washer', [0.62, 0.86, 0.62], 15.84, 9.25, -HALF, { colour: '#d9d3c6', power: { on: 'Start the dryer', off: 'Stop the dryer', start: false } }),
  put('fold_table', 'Folding table', 'laundry', 'fold_table', [1.4, 0.9, 0.62], 15.84, 10.62, -HALF, { colour: '#a8623f', doings: ['fold'], anchors: [stand('a', -0.36, 0.68), stand('b', 0.36, 0.68)] }),
  put('ironing_board', 'Ironing board', 'laundry', 'ironing_board', [1.2, 0.9, 0.36], 12.4, 11.32, Math.PI, { colour: '#c9a27a', doings: ['iron'], anchors: [stand('a', 0, 0.5)] }),
  put('laundry_basket', 'Laundry basket', 'laundry', 'basket', [0.46, 0.58, 0.46], 12.0, 8.5, 0),
  // Closet and bedrooms.
  put('closet_wardrobe', 'Wardrobe', 'walk_in_closet', 'wardrobe', [2.2, 2.2, 0.6], 11.9, 13.6, HALF, { wood: 'walnut', verbs: ['dress'] }),
  put('shoe_wall', 'Shoe wall', 'walk_in_closet', 'shoe_rack', [1.6, 1.7, 0.34], 13.5, 15.25, Math.PI, { wood: 'oak', verbs: ['dress'] }),
  put('closet_mirror', 'Mirror', 'walk_in_closet', 'mirror', [0.9, 1.9, 0.06], 15.1, 15.38, Math.PI, { wood: 'oak', verbs: ['dress'] }),
  put('vanity', 'Vanity', 'walk_in_closet', 'dresser', [1.1, 0.78, 0.45], 15.92, 12.6, -HALF, { wood: 'oak', verbs: ['dress'], doings: ['freshen_up'], anchors: [stand('a', 0, 0.64)] }),
  put('bedroom_wardrobe', 'Wardrobe', 'main_bedroom', 'wardrobe', [1.8, 2.2, 0.6], 7.58, 11.2, -HALF, { wood: 'walnut', verbs: ['dress'] }),
  put('bedroom_dresser', 'Dresser', 'main_bedroom', 'dresser', [1.2, 0.78, 0.45], 4.2, 11.93, Math.PI, { wood: 'walnut', doings: ['freshen_up'], anchors: [stand('a', 0, 0.64)], verbs: ['put_down'], surface: 0.78 }),
  put('bedroom_mirror', 'Mirror', 'main_bedroom', 'mirror', [0.8, 1.9, 0.06], 3.4, 6.2, HALF, { wood: 'walnut', verbs: ['note'], pin: [0.2, 1.62, 0.05] }),
  put('bedroom_rug', 'Rug', 'main_bedroom', 'rug', [1.7, 0.012, 2.6], 4.8, 8.6, 0, { colour: '#7d2f45', soft: true }),
  put('guest_chair', 'Reading chair', 'bedroom_2', 'armchair', [0.82, 0.9, 0.82], 13.6, 0.72, 0, { colour: '#5e7a5a', doings: ['read'], verbs: ['sit'], anchors: [seat('seat', 0, 0.44, 0.06)] }),
  put('guest_mirror', 'Mirror', 'bedroom_2', 'mirror', [0.8, 1.9, 0.06], 14.4, 3.86, Math.PI, { wood: 'oak' }), plant('plant_guest', 'bedroom_2', 12.0, 0.5, 1.0),
  // Living room corner for reading, and things on the walls.
  put('bookshelf', 'Bookshelf', 'living_room', 'shelf', [1.8, 1.9, 0.34], 20.2, 4.3, 0, { wood: 'walnut' }),
  put('reading_chair', 'Reading chair', 'living_room', 'armchair', [0.82, 0.9, 0.82], 22.1, 4.75, 0, { colour: '#b56a4a', doings: ['read'], verbs: ['sit'], anchors: [seat('seat', 0, 0.44, 0.06)] }),
  plant('plant_living_1', 'living_room', 30.7, 4.6, 1.6), plant('plant_living_2', 'living_room', 16.8, 10.9, 1.5),
  picture('painting_1', 'living_room', 23.9, 4.1, 0, 1.0, 0.7, '#c4703f'), picture('painting_2', 'living_room', 28.6, 4.1, 0, 0.8, 1.0, '#34507a'), picture('painting_3', 'living_room', 24.6, 11.4, Math.PI, 1.2, 0.8, '#5e7a5a'),
  picture('painting_4', 'corridor_w', 7.1, 16.9, Math.PI, 0.7, 0.7, '#a5573c'), picture('painting_5', 'entry', 34.5, 21.355, Math.PI, 1.3, 0.8, '#7d2f45'), picture('painting_6', 'ball_room', 13.0, 15.6, 0, 1.0, 1.2, '#c79a4b'),
  // Temple.
  put('mandir', 'Mandir', 'temple', 'mandir', [1.3, 1.9, 0.6], 7.58, 13.87, -HALF, { wood: 'walnut', doings: ['ring_bell'], anchors: [stand('a', 0, 0.66)], power: { on: 'Light the diya', off: 'Let the diya rest', start: false } }),
  put('temple_seat', 'Low seat', 'temple', 'bench', [1.2, 0.42, 0.5], 4.4, 13.87, HALF, { colour: '#c4703f', wood: 'walnut', doings: ['sit_quietly'], verbs: ['sit'], anchors: [seat('left', -0.32, 0.42, 0), seat('right', 0.32, 0.42, 0)] }),
  // Working rooms.
  put('whiteboard_1', 'Whiteboard', 'working_room_1', 'whiteboard', [1.3, 1.9, 0.06], 11.38, 7.3, -HALF, { doings: ['plan'], anchors: [stand('a', 0, 0.52)] }), put('shelf_work_1', 'Bookshelf', 'working_room_1', 'shelf', [1.1, 1.9, 0.34], 10.6, 4.3, 0, { wood: 'oak' }),
  put('whiteboard_2', 'Whiteboard', 'working_room_2', 'whiteboard', [1.6, 1.9, 0.06], 11.38, 12.2, -HALF, { doings: ['plan'], anchors: [stand('a', 0, 0.52)] }), put('shelf_work_2', 'Bookshelf', 'working_room_2', 'shelf', [1.4, 1.9, 0.34], 8.3, 14.2, HALF, { wood: 'walnut' }), plant('plant_work', 'working_room_2', 8.5, 9.3, 1.2),
  // Entry.
  put('shoe_rack', 'Shoe rack', 'entry', 'shoe_rack', [1.1, 0.9, 0.34], 42.9, 21.24, Math.PI, { wood: 'oak', doings: ['shoes'], anchors: [stand('a', 0, 0.62)], verbs: ['note', 'put_down'], surface: 0.9 }), put('entry_mirror', 'Mirror', 'entry', 'mirror', [0.8, 1.9, 0.06], 35.6, 17.64, 0, { wood: 'oak' }),
  put('entry_bench', 'Bench', 'entry', 'bench', [1.5, 0.42, 0.5], 33.4, 17.86, 0, { colour: '#5e7a5a', wood: 'oak', verbs: ['sit'], anchors: [seat('left', -0.38, 0.42, 0), seat('right', 0.38, 0.42, 0)] }),
  put('entry_rug', 'Doormat', 'entry', 'rug', [2.4, 0.012, 1.3], 41, 20.4, 0, { colour: '#34507a', soft: true }), plant('plant_entry', 'entry', 31.8, 20.95, 1.6), plant('plant_passage', 'passage_s', 22.6, 20.9, 1.6),
  // Studio.
  put('piano', 'Piano', 'studio', 'piano', [1.45, 1.15, 1.15], 37.15, 9.42, 0, { wood: 'walnut', doings: ['play_piano'], anchors: [{ id: 'stool', at: [0, 0.48, 0.36], yaw: Math.PI, pose: 'sit' }] }),
  put('easel', 'Easel', 'studio', 'easel', [0.7, 1.6, 0.56], 32.6, 9.12, 0, { wood: 'oak', doings: ['paint_picture'], anchors: [stand('a', 0, 0.6)] }),
  put('yoga_mats', 'Mats', 'ball_room', 'mats', [1.7, 0.012, 1.8], 13.0, 20.3, 0, { soft: true, doings: ['stretch'], anchors: [stand('a', -0.45, 0, 0), stand('b', 0.45, 0, 0)] }),
  put('mirror_wall', 'Mirror wall', 'ball_room', 'mirror', [5, 2.4, 0.06], 17.4, 15.64, 0, { wood: 'oak' }), plant('plant_ball', 'ball_room', 21.5, 21.0, 1.6),
  put('party_lights', 'Light show', 'ball_room', 'party_lights', [0.5, 1.2, 0.3], 21.56, 16.05, -HALF, { wood: 'walnut', power: { on: 'Start the light show', off: 'Stop the light show', start: false } }),
  // Games: a football pitch in the west half, a basketball key in the east half.
  put('turf', 'Football', 'indoor_games', 'turf', [3.8, 0.006, 8.4], 24.36, 2, HALF, { soft: true, verbs: ['penalties'] }),
  put('court', 'Basketball', 'indoor_games', 'court', [3.8, 0.006, 7.8], 32.7, 2, HALF, { soft: true, verbs: ['one_on_one', 'free_throws', 'three_points'] }),
  put('goal', 'Goal', 'indoor_games', 'goal', [GOAL.z1 - GOAL.z0 + 0.1, GOAL.h + 0.05, 0.6], GOAL.x - 0.28, 2, HALF),
  put('hoop', 'Hoop', 'indoor_games', 'hoop', [1.1, 0.75, 0.4], RIM.board - 0.09, 2, -HALF, { soft: true, lift: RIM.y - 0.12 }),
  put('board_football', 'Scoreboard', 'indoor_games', 'scoreboard', [1.3, 0.56, 0.05], 22.9, 3.86, Math.PI, { soft: true, lift: 2.05, wood: 'walnut' }),
  put('board_basketball', 'Scoreboard', 'indoor_games', 'scoreboard', [1.3, 0.56, 0.05], 32.4, 3.86, Math.PI, { soft: true, lift: 2.05, wood: 'walnut' }),
  // The big screen comes down between the two doors of the living room, in front of the dining table.
  put('film_screen', 'Projector screen', 'living_room', 'film_screen', [2.3, 1.62, 0.1], 28.45, 4.16, 0, { soft: true, lift: 1.0, power: { on: 'Bring the screen down', off: 'Roll the screen up', start: false } }),
  put('projector', 'Projector', 'living_room', 'projector', [0.3, 0.26, 0.26], 28.45, 7.0, Math.PI, { soft: true, lift: 2.72 }),
  // What makes a room lived in.
  picture('painting_7', 'passage_nw', 4.2, 2.85, 0, 1.0, 0.7, '#5e7a5a'), picture('painting_8', 'passage_nw', 0.145, 3.7, HALF, 0.9, 1.1, '#c4703f'), rug('rug_nw', 'passage_nw', 5.0, 4.0, 3.6, 0.95, '#34507a'),
  put('console_nw', 'Side table', 'passage_nw', 'table', [1.1, 0.78, 0.34], 3.9, 5.0, Math.PI, { wood: 'oak', verbs: ['put_down', 'note'], surface: 0.78 }),
  rug('rug_guest', 'bedroom_2', 15.7, 2.15, 2.4, 1.6, '#4d7a86'), put('guest_desk', 'Writing table', 'bedroom_2', 'table', [1.3, 0.75, 0.58], 15.6, 0.42, 0, { wood: 'oak', verbs: ['put_down', 'note'], surface: 0.75 }), picture('painting_9', 'bedroom_2', 12.8, 3.9, Math.PI, 0.8, 0.8, '#7a8f6a'),
  put('nightstand_guest', 'Nightstand', 'bedroom_2', 'nightstand', [0.46, 0.5, 0.4], 19.68, 2.5, -HALF, { wood: 'oak', power: LIGHT }),
  rug('mat_1', 'bathroom_1', 10.2, 2.95, 1.0, 0.6, '#c4703f'), towels('towels_1', 'bathroom_1', 8.13, 2.1, HALF, '#c4703f'), cupboard('cupboard_1', 'bathroom_1', 11.25, 3.2, -HALF, 0.6, '#7d8f86'),
  rug('mat_2', 'bathroom_2', 6.85, 19, 0.6, 1.0, '#4d7a86'), towels('towels_2', 'bathroom_2', 3.425, 18.9, HALF, '#4d7a86'), cupboard('cupboard_2', 'bathroom_2', 3.52, 17.7, HALF, 0.6, '#7d8f86'),
  towels('towels_main', 'main_bathroom', 20.6, 15.37, Math.PI, '#5f7466'), cupboard('cupboard_main', 'main_bathroom', 22.2, 15.24, Math.PI, 1.1, '#5f7466'),
  rug('rug_corridor', 'corridor_w', 5.6, 16.25, 3.6, 0.8, '#7d2f45'), picture('painting_10', 'stairs_w', 8.1, 19.4, HALF, 1.1, 0.8, '#34507a'), picture('painting_11', 'stairs_e', 31.15, 14.4, -HALF, 0.8, 1.0, '#c4703f'),
  rug('rug_passage', 'passage_s', 25, 18.6, 3.2, 2.1, '#5e7a5a'), put('passage_bench', 'Bench', 'passage_s', 'bench', [1.5, 0.42, 0.5], 24.2, 15.88, 0, { colour: '#a5573c', wood: 'walnut', verbs: ['sit'], anchors: [seat('left', -0.38, 0.42, 0), seat('right', 0.38, 0.42, 0)] }),
  picture('painting_12', 'passage_s', 24.2, 15.6, 0, 1.4, 0.8, '#34507a'), picture('painting_13', 'passage_s', 27.9, 20.4, -HALF, 0.9, 0.9, '#a8323a'), plant('plant_passage_2', 'passage_s', 27.4, 20.9, 1.2),
  put('cushion_1', 'Floor cushion', 'temple', 'cushion', [0.52, 0.13, 0.52], 5.95, 13.35, 0, { colour: '#c4455a', soft: true }), put('cushion_2', 'Floor cushion', 'temple', 'cushion', [0.52, 0.13, 0.52], 5.95, 14.45, 0, { colour: '#e39a2d', soft: true }),
  put('small_fridge', 'Small fridge', 'kitchen_small', 'small_fridge', [0.56, 0.86, 0.58], 15.45, 4.42, 0, { colour: '#e8d9b8' }), picture('painting_14', 'kitchen_small', 15.3, 7.9, Math.PI, 0.7, 0.7, '#e39a5d'),
  put('drying_rack', 'Drying rack', 'laundry', 'drying_rack', [0.95, 1.0, 0.56], 12.85, 8.45, 0), rug('rug_closet', 'walk_in_closet', 13.9, 13.7, 2.0, 1.5, '#7d2f45'),
  put('speaker_1', 'Speaker', 'living_room', 'speaker', [0.26, 0.95, 0.3], 19.7, 11.2, Math.PI, { wood: 'walnut' }), put('speaker_2', 'Speaker', 'living_room', 'speaker', [0.26, 0.95, 0.3], 22.3, 11.2, Math.PI, { wood: 'walnut' }), rug('rug_dining', 'living_room', 27.9, 7.8, 3.3, 2.5, '#34507a'),
  picture('painting_15', 'pet_room', 33, 8.65, Math.PI, 0.9, 0.7, '#e2a13f'), put('camera_corner', 'Camera', 'studio', 'tripod', [0.44, 1.5, 0.44], 37.0, 10.85, -HALF - 0.5, {}), rug('rug_studio', 'studio', 34.6, 10.0, 2.6, 1.3, '#a5573c'),
  put('utensils', 'Utensils', 'main_kitchen', 'utensils', [1.15, 0.38, 0.08], 34.35, 17.4, Math.PI, { soft: true, lift: 1.38 }), rug('mat_kitchen', 'main_kitchen', 34.3, 15.95, 2.2, 0.7, '#5f7466'), picture('painting_16', 'main_kitchen', 31.35, 15.0, HALF, 0.9, 1.1, '#c4703f'),
  put('coat_hooks', 'Coat hooks', 'entry', 'hooks', [1.2, 0.8, 0.16], 41.4, 17.68, 0, { wood: 'oak', soft: true, lift: 0.95 }), picture('painting_17', 'entry', 38, 21.355, Math.PI, 1.0, 0.8, '#5e7a5a'), rug('rug_entry', 'entry', 35.6, 19.6, 5.2, 1.5, '#a5573c'),
  put('safe', 'Safe', 'inventory', 'safe', [0.6, 0.8, 0.5], 43.55, 3.35, -HALF), rug('rug_shop', 'inventory', 40.4, 2.0, 2.6, 1.7, '#7d2f45'), plant('plant_gym_2', 'gym', 24.4, 60.9, 1.4),
  // Waiting for a pet.
  put('pet_house', 'Pet house', 'pet_room', 'pet_house', [0.9, 0.85, 0.9], 32.0, 4.75, 0, { wood: 'oak', colour: '#a5573c' }), put('pet_bowls', 'Bowls', 'pet_room', 'bowls', [0.6, 0.08, 0.3], 33.4, 4.4, 0, { soft: true, doings: ['feed_pet'], anchors: [stand('a', -0.32, 0.6), stand('b', 0.32, 0.6)] }),
  put('grooming_table', 'Grooming table', 'pet_room', 'table', [1.1, 0.85, 0.6], 36.4, 4.45, 0, { wood: 'oak', verbs: ['put_down'], surface: 0.85, doings: ['groom_pet'], anchors: [stand('a', -0.36, 0.68), stand('b', 0.36, 0.68)] }), put('toy_basket', 'Toy basket', 'pet_room', 'basket', [0.5, 0.42, 0.5], 38.7, 8.2, 0, { doings: ['play_pet'], anchors: [{ id: 'a', at: [-0.72, 0, 0], yaw: HALF, pose: 'stand' }, { id: 'b', at: [0, 0, -0.72], yaw: 0, pose: 'stand' }] }), put('pet_rug', 'Rug', 'pet_room', 'rug', [3, 0.012, 2.2], 35.2, 6.6, 0, { colour: '#5e7a5a', soft: true }),
  put('toaster', 'Toaster', 'kitchen_small', 'toaster', [1.0, 0.9, 0.62], 12.45, 7.58, Math.PI, { colour: '#a8623f', doings: ['snack'], anchors: [stand('a', 0, 0.68)], verbs: ['put_down'], surface: 0.9 }),
  // Balconies.
  put('jhula', 'Swing', 'balcony_e', 'swing', [1.7, 2.0, 0.9], 41.6, 12.95, Math.PI, { wood: 'walnut', colour: '#c4455a', doings: ['swing'], verbs: ['sit'], anchors: [seat('left', -0.38, 0.5, 0), seat('right', 0.38, 0.5, 0)] }),
  put('telescope', 'Telescope', 'balcony_e', 'telescope', [0.6, 1.5, 0.6], 43.1, 11.0, HALF, { doings: ['stargaze'], anchors: [stand('a', -0.3, -0.62, 0), stand('b', 0.4, -0.62, 0)] }),
  put('planter_e', 'Planter', 'balcony_e', 'planter', [1.6, 0.85, 0.38], 43.68, 6.2, -HALF, { colour: '#c8714d', doings: ['water_plants'], anchors: [stand('a', 0, 0.52)] }),
  put('planter_w', 'Planter', 'balcony_w', 'planter', [1.6, 0.85, 0.38], 0.36, 11, HALF, { colour: '#5f7466', doings: ['water_plants'], anchors: [stand('a', 0, 0.52)] }),
  put('sunset_bench', 'Bench', 'balcony_w', 'bench', [1.5, 0.42, 0.5], 2.82, 12.6, -HALF, { colour: '#e2c88f', wood: 'oak', doings: ['sit_quietly'], verbs: ['sit'], anchors: [seat('left', -0.38, 0.42, 0), seat('right', 0.38, 0.42, 0)] }), plant('plant_balcony_w', 'balcony_w', 2.8, 14.3, 1.4),
  // The gym, at the foot of the stairs.
  put('light_gym', 'Light switch', 'gym', 'switch', [0.09, 1.24, 0.024], 11.637, 59.1, HALF, { soft: true, power: { on: 'Lights on', off: 'Lights off', start: true } }),
  put('gym_mirror', 'Mirror wall', 'gym', 'mirror', [7, 2.4, 0.06], 18.6, 51.67, 0, { wood: 'oak' }),
  put('treadmills', 'Treadmills', 'gym', 'treadmill', [1.9, 1.35, 1.8], 14.6, 53.6, Math.PI, { doings: ['run'], anchors: [{ id: 'a', at: [-0.475, 0.15, -0.1], yaw: 0, pose: 'stand', inside: true }, { id: 'b', at: [0.475, 0.15, -0.1], yaw: 0, pose: 'stand', inside: true }] }),
  put('squat_rack', 'Squat rack', 'gym', 'squat_rack', [1.5, 2.2, 1.2], 18.6, 53.5, Math.PI, { doings: ['squat'], anchors: [{ id: 'lift', at: [0, 0.02, 0.1], yaw: 0, pose: 'stand', inside: true }, { id: 'spot', at: [0, 0, -1.0], yaw: 0, pose: 'stand' }] }),
  put('bench_press', 'Bench', 'gym', 'bench_press', [1.3, 1.05, 1.9], 22.6, 54.1, 0, { doings: ['bench'], anchors: [{ id: 'lift', at: [0, 0.47, 0.22], yaw: 0, pose: 'lie', inside: true }, { id: 'spot', at: [0, 0, -1.32], yaw: 0, pose: 'stand' }] }),
  put('dumbbells', 'Dumbbells', 'gym', 'dumbbells', [1.9, 0.95, 0.5], 26.35, 54.6, -HALF, { doings: ['curl'], anchors: [stand('a', -0.55, 0.95, 0), stand('b', 0.55, 0.95, 0)] }),
  put('cable', 'Cable machine', 'gym', 'cable', [1.2, 2.2, 0.9], 26.15, 58.2, -HALF, { doings: ['pull_down'], anchors: [stand('a', 0, 0.78)] }),
  put('leg_press', 'Leg press', 'gym', 'leg_press', [1.0, 1.4, 1.7], 15.2, 60.4, Math.PI, { doings: ['leg_press'], anchors: [{ id: 'seat', at: [0, 0.46, -0.3], yaw: 0, pose: 'sit' }] }),
  put('chest_press', 'Chest press', 'gym', 'chest_press', [1.1, 1.6, 1.2], 17.6, 60.7, Math.PI, { doings: ['chest_press'], anchors: [{ id: 'seat', at: [0, 0.47, -0.05], yaw: 0, pose: 'sit' }] }),
  put('gym_mats', 'Mats', 'gym', 'mats', [1.7, 0.012, 1.8], 18.6, 57.2, 0, { soft: true, doings: ['stretch'], anchors: [stand('a', -0.45, 0, 0), stand('b', 0.45, 0, 0)] }), plant('plant_gym', 'gym', 26.3, 60.9, 1.6),
  // Store rooms.
  put('rack_1', 'Shelves', 'store_room_1', 'rack', [1.9, 1.9, 0.45], 3.7, 0.36, 0, { wood: 'oak', verbs: ['store'] }), put('rack_2', 'Shelves', 'store_room_2', 'rack', [2.4, 1.9, 0.45], 30.92, 18.5, -HALF, { wood: 'oak', verbs: ['stock', 'store'] }), put('rack_3', 'Shelves', 'store_room_3', 'rack', [2.6, 1.9, 0.45], 41.6, 14.08, 0, { wood: 'oak', verbs: ['store'] }),
];

/** Curtains are switched, too: on means drawn. */
const curtains = CURTAINS.map((c): HouseObject => {
  const wall = c.wall + c.inward * (WALL_OUT / 2 + 0.09), yaw = c.axis === 'x' ? c.inward * HALF : c.inward === 1 ? 0 : Math.PI;
  return put(c.id, 'Curtains', c.room, 'curtain', [c.width + 0.56, c.head + 0.13, 0.08], c.axis === 'x' ? wall : c.centre, c.axis === 'x' ? c.centre : wall, yaw, { soft: true, power: { on: 'Draw the curtains', off: 'Open the curtains', start: false } });
});
/** A light switch beside a door of every room, wherever no furniture hides it. */
const switches = ROOM_IDS.filter((r) => !OPEN_ROOMS.has(r) && !DRESSED.some((o) => o.id === `light_${r}`)).flatMap((room): HouseObject[] => {
  const [cx, cz] = roomCentre(room);
  for (const d of DOORS.filter((x) => (x.a === room || x.b === room))) for (const s of [1, -1]) {
    const side = Math.sign((d.axis === 'x' ? cx : cz) - d.wall) || 1, wall = d.wall + side * (WALL_OUT / 2 + 0.012), along = d.centre + s * (d.width / 2 + 0.2);
    const [x, z] = d.axis === 'x' ? [wall, along] : [along, wall];
    const o = put(`light_${room}`, 'Light switch', room, 'switch', [0.09, 1.24, 0.024], x, z, d.axis === 'x' ? side * HALF : side === 1 ? 0 : Math.PI, { soft: true, power: { on: 'Lights on', off: 'Lights off', start: true } }), f = footprint(o);
    if (!ROOMS[room].some((r) => x > r[0] + 0.1 && x < r[2] - 0.1 && z > r[1] + 0.1 && z < r[3] - 0.1)) continue;
    if (DOORS.some((e) => e !== d && (e.a === room || e.b === room) && Math.abs((e.axis === 'x' ? x : z) - e.wall) < 0.3 && Math.abs((e.axis === 'x' ? z : x) - e.centre) < e.width / 2 + 0.1)) continue;
    if (DRESSED.some((b) => { const g = footprint(b); return g.height > 1 && f.x0 < g.x1 + 0.15 && f.x1 > g.x0 - 0.15 && f.z0 < g.z1 + 0.15 && f.z1 > g.z0 - 0.15; })) continue;
    return [o];
  }
  return [];
});
export const OBJECTS: readonly HouseObject[] = [...DRESSED, ...curtains, ...switches];
const byId = new Map(OBJECTS.map((o) => [o.id, o]));
export const objectById = (id: string): HouseObject | undefined => byId.get(id);

/** A point given in the object's own space, in the house. */
export function toHouse(o: Pick<HouseObject, 'at' | 'yaw'>, p: Vec3): [number, number, number] {
  const c = Math.cos(o.yaw), s = Math.sin(o.yaw);
  return [o.at[0] + p[0] * c + p[2] * s, o.at[1] + p[1], o.at[2] - p[0] * s + p[2] * c];
}
export type Spot = { object: HouseObject; anchor: Anchor; at: [number, number, number]; yaw: number };
/** `seat` is "object/anchor". */
export function spotOf(seat: string): Spot | null {
  const [oid, aid] = seat.split('/'), object = byId.get(oid ?? ''), anchor = object?.anchors.find((a) => a.id === aid);
  return object && anchor ? { object, anchor, at: toHouse(object, anchor.at), yaw: object.yaw + anchor.yaw } : null;
}

export type Footprint = { x0: number; z0: number; x1: number; z1: number; height: number };
/** Every object stands square to the walls, so its footprint is a plain rectangle. */
export function footprint(o: HouseObject): Footprint {
  const turned = Math.abs(Math.sin(o.yaw)) > 0.5, [w, height, d] = o.model.size;
  const hx = (turned ? d : w) / 2, hz = (turned ? w : d) / 2;
  return { x0: o.at[0] - hx, z0: o.at[2] - hz, x1: o.at[0] + hx, z1: o.at[2] + hz, height };
}
export const SOLID_OBJECTS: readonly HouseObject[] = OBJECTS.filter((o) => !o.soft);
/** Distance over the floor from a point to the edge of an object. */
export function reach(o: HouseObject, x: number, z: number): number {
  const f = footprint(o);
  return Math.hypot(Math.max(f.x0 - x, 0, x - f.x1), Math.max(f.z0 - z, 0, z - f.z1));
}
export const REACH = 2;
