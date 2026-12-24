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
};

const HALF = Math.PI / 2;
const seat = (id: string, x: number, y: number, z: number, yaw = 0): Anchor => ({ id, at: [x, y, z], yaw, pose: 'sit' });
const stand = (id: string, x: number, z: number, yaw = Math.PI): Anchor => ({ id, at: [x, 0, z], yaw, pose: 'stand' });
const SOFA_SEATS = [seat('left', -0.72, 0.43, 0.08), seat('middle', 0, 0.43, 0.08), seat('right', 0.72, 0.43, 0.08)];
const BED_SIDES: Anchor[] = [{ id: 'left', at: [-0.44, 0.56, 0.05], yaw: 0, pose: 'lie' }, { id: 'right', at: [0.44, 0.56, 0.05], yaw: 0, pose: 'lie' }];

const sofa = (id: string, name: string, x: number, z: number, yaw: number, colour: string): HouseObject =>
  ({ id, name, room: 'living_room', model: { kind: 'sofa', size: [2.5, 0.82, 0.88], colour }, at: [x, 0, z], yaw, anchors: SOFA_SEATS, verbs: ['sit', 'cuddle'] });
const diningChair = (i: number, x: number, z: number, yaw: number): HouseObject =>
  ({ id: `dining_chair_${i}`, name: 'Dining chair', room: 'living_room', model: { kind: 'chair', size: [0.46, 0.88, 0.5], colour: '#b56a4a', wood: 'walnut' }, at: [x, 0, z], yaw, anchors: [seat('seat', 0, 0.47, 0)], verbs: ['sit'] });
const desk = (n: 1 | 2, x: number, z: number): HouseObject =>
  ({ id: `desk_${n}`, name: 'Desk', room: `working_room_${n}`, model: { kind: 'desk', size: [1.6, 0.74, 0.72], wood: n === 1 ? 'oak' : 'walnut' }, at: [x, 0, z], yaw: HALF, anchors: [], verbs: ['work'], surface: 0.74 });
const deskChair = (n: 1 | 2, x: number, z: number, colour: string): HouseObject =>
  ({ id: `desk_chair_${n}`, name: 'Desk chair', room: `working_room_${n}`, model: { kind: 'chair', size: [0.52, 0.94, 0.52], colour }, at: [x, 0, z], yaw: -HALF, anchors: [seat('seat', 0, 0.47, 0)], verbs: ['sit', 'work'] });

export const OBJECTS: readonly HouseObject[] = [
  // Living room: three sofas around a low table, looking at the television on the south wall.
  { id: 'living_rug', name: 'Rug', room: 'living_room', model: { kind: 'rug', size: [4.4, 0.012, 3.0], colour: '#a5573c' }, at: [21, 0, 9.2], yaw: 0, soft: true, anchors: [], verbs: [] },
  sofa('sofa_main', 'Big sofa', 21, 7.35, 0, '#6f7f66'),
  sofa('sofa_west', 'West sofa', 18.15, 9.3, HALF, '#c9a27a'),
  sofa('sofa_east', 'East sofa', 23.85, 9.3, -HALF, '#c9a27a'),
  { id: 'coffee_table', name: 'Coffee table', room: 'living_room', model: { kind: 'table', size: [1.3, 0.4, 0.7], wood: 'walnut' }, at: [21, 0, 9.3], yaw: 0, anchors: [], verbs: ['put_down'], surface: 0.4 },
  { id: 'tv', name: 'Television', room: 'living_room', model: { kind: 'tv', size: [1.9, 1.75, 0.42], wood: 'walnut' }, at: [21, 0, 11.18], yaw: Math.PI, anchors: [], verbs: [] },
  { id: 'living_lamp', name: 'Lamp', room: 'living_room', model: { kind: 'lamp', size: [0.42, 1.55, 0.42], colour: '#e8c48a' }, at: [19.35, 0, 7.1], yaw: 0, anchors: [], verbs: [] },
  // Dining, at the east end.
  { id: 'dining_table', name: 'Dining table', room: 'living_room', model: { kind: 'table', size: [2.0, 0.75, 0.95], wood: 'walnut' }, at: [27.9, 0, 7.8], yaw: 0, anchors: [], verbs: ['eat', 'put_down'], surface: 0.75 },
  ...[27.25, 27.9, 28.55].flatMap((x, i) => [diningChair(i + 1, x, 7.13, 0), diningChair(i + 4, x, 8.47, Math.PI)]),
  // Bedrooms.
  { id: 'main_bed', name: 'Our bed', room: 'main_bedroom', model: { kind: 'bed', size: [1.9, 1.05, 2.16], colour: '#c7b9a4', wood: 'walnut' }, at: [6.84, 0, 8.6], yaw: -HALF, anchors: BED_SIDES, verbs: ['lie', 'sleep'], surface: 0.56 },
  { id: 'nightstand_1', name: 'Nightstand', room: 'main_bedroom', model: { kind: 'nightstand', size: [0.46, 0.52, 0.4], wood: 'walnut' }, at: [7.7, 0, 7.36], yaw: -HALF, anchors: [], verbs: ['put_down'], surface: 0.52 },
  { id: 'nightstand_2', name: 'Nightstand', room: 'main_bedroom', model: { kind: 'nightstand', size: [0.46, 0.52, 0.4], wood: 'walnut' }, at: [7.7, 0, 9.84], yaw: -HALF, anchors: [], verbs: ['put_down'], surface: 0.52 },
  { id: 'guest_bed', name: 'Guest bed', room: 'bedroom_2', model: { kind: 'bed', size: [1.7, 0.98, 2.1], colour: '#8fa3a8', wood: 'oak' }, at: [18.8, 0, 1.3], yaw: -HALF, anchors: BED_SIDES, verbs: ['lie', 'sleep'], surface: 0.56 },
  // Work.
  desk(1, 8.46, 6.75), deskChair(1, 9.16, 6.75, '#4d6a73'),
  desk(2, 8.46, 12.2), deskChair(2, 9.16, 12.2, '#8a5a44'),
  // Main kitchen: a run along the south wall and an island.
  { id: 'fridge', name: 'Fridge', room: 'main_kitchen', model: { kind: 'fridge', size: [0.72, 1.82, 0.68], colour: '#e9e4da' }, at: [31.73, 0, 17.08], yaw: Math.PI, anchors: [], verbs: [] },
  { id: 'counter_left', name: 'Counter', room: 'main_kitchen', model: { kind: 'counter', size: [0.8, 0.9, 0.62], colour: '#5f7466' }, at: [32.5, 0, 17.11], yaw: Math.PI, anchors: [], verbs: ['put_down'], surface: 0.9 },
  { id: 'stove', name: 'Stove', room: 'main_kitchen', model: { kind: 'stove', size: [0.9, 0.9, 0.62], colour: '#5f7466' }, at: [33.35, 0, 17.11], yaw: Math.PI, anchors: [stand('stir', 0, 0.62), stand('chop', -0.95, 0.62)], verbs: ['cook'] },
  { id: 'counter_mid', name: 'Counter', room: 'main_kitchen', model: { kind: 'counter', size: [1.1, 0.9, 0.62], colour: '#5f7466' }, at: [34.35, 0, 17.11], yaw: Math.PI, anchors: [], verbs: ['cook', 'put_down'], surface: 0.9 },
  { id: 'sink', name: 'Sink', room: 'main_kitchen', model: { kind: 'sink', size: [1.0, 0.9, 0.62], colour: '#5f7466' }, at: [35.4, 0, 17.11], yaw: Math.PI, anchors: [stand('wash', 0, 0.62)], verbs: ['wash'] },
  { id: 'island', name: 'Kitchen island', room: 'main_kitchen', model: { kind: 'counter', size: [2.0, 0.9, 0.9], colour: '#7b5a44' }, at: [34.6, 0, 14.3], yaw: 0, anchors: [], verbs: ['put_down'], surface: 0.9 },
  // Small kitchen: tea.
  { id: 'tea_counter', name: 'Kettle', room: 'kitchen_small', model: { kind: 'tea_counter', size: [2.2, 0.9, 0.62], colour: '#a8623f' }, at: [13.8, 0, 4.39], yaw: 0, anchors: [stand('a', -0.36, 0.62), stand('b', 0.36, 0.62)], verbs: ['tea', 'put_down'], surface: 0.9 },
  // Shop and wrapping.
  { id: 'shop_terminal', name: 'Shop', room: 'inventory', model: { kind: 'terminal', size: [1.2, 0.95, 0.5], wood: 'oak' }, at: [38.7, 0, 0.42], yaw: 0, anchors: [], verbs: ['shop'] },
  { id: 'wrapping_table', name: 'Gift-wrapping table', room: 'inventory', model: { kind: 'table', size: [1.5, 0.9, 0.7], wood: 'oak' }, at: [43.4, 0, 1.6], yaw: -HALF, anchors: [], verbs: ['wrap', 'put_down'], surface: 0.9 },
  { id: 'inventory_shelf', name: 'Shelves', room: 'inventory', model: { kind: 'shelf', size: [2.2, 1.9, 0.38], wood: 'oak' }, at: [38.4, 0, 3.72], yaw: Math.PI, anchors: [], verbs: [] },
];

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
