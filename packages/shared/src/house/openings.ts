import type { Axis, RectT, RoomId } from './plan';

export type WindowDef = {
  room: RoomId; axis: Axis; wall: number; centre: number; width: number;
  sill: number; head: number; frosted?: boolean; curtains?: boolean;
};

const w = (room: RoomId, axis: Axis, wall: number, centre: number, width: number, sill: number, head: number, extra: Partial<WindowDef> = {}): WindowDef =>
  ({ room, axis, wall, centre, width, sill, head, ...extra });

/** Windows on outer walls. The main bedroom is lit by its sliding glass door instead. */
export const WINDOWS: readonly WindowDef[] = [
  w('store_room_1', 'z', 0, 5.25, 1.0, 1.9, 2.5),
  w('bathroom_1', 'z', 0, 9.75, 1.1, 1.4, 2.4, { frosted: true }),
  w('bedroom_2', 'z', 0, 13.6, 1.8, 0.8, 2.4, { curtains: true }),
  w('bedroom_2', 'z', 0, 17.6, 1.8, 0.8, 2.4, { curtains: true }),
  w('indoor_games', 'z', 0, 22.6, 2.0, 1.1, 2.5, { curtains: true }),
  w('indoor_games', 'z', 0, 26.4, 2.0, 1.1, 2.5, { curtains: true }),
  w('indoor_games', 'z', 0, 30.2, 2.0, 1.1, 2.5, { curtains: true }),
  w('indoor_games', 'z', 0, 34.0, 2.0, 1.1, 2.5, { curtains: true }),
  w('inventory', 'z', 0, 40.4, 2.0, 0.9, 2.4, { curtains: true }),
  w('ball_room', 'z', 21.5, 13.6, 2.2, 0.35, 3.2, { curtains: true }),
  w('ball_room', 'z', 21.5, 16.75, 2.2, 0.35, 3.2, { curtains: true }),
  w('ball_room', 'z', 21.5, 19.9, 2.2, 0.35, 3.2, { curtains: true }),
  w('stairs_w', 'z', 21.5, 10.2, 1.4, 0.9, 2.5, { curtains: true }),
  w('bathroom_2', 'z', 21.5, 5.6, 1.2, 1.4, 2.4, { frosted: true }),
  w('store_room_2', 'z', 21.5, 29.6, 1.0, 1.9, 2.5),
  w('store_room_3', 'x', 44, 15.6, 1.0, 1.9, 2.5),
  w('entry', 'x', 44, 19.5, 1.6, 0.9, 2.4, { curtains: true }),
  // Borrowed light: these look onto the covered balconies.
  w('main_kitchen', 'x', 39.25, 12.5, 1.6, 1.05, 2.4),
  w('temple', 'x', 3.25, 13.9, 0.9, 1.5, 2.4),
];

/** Everything that has curtains: most windows, and the glass door of the main bedroom. The order gives each its name. */
export const CURTAINS: readonly { id: string; room: RoomId; axis: Axis; wall: number; centre: number; width: number; head: number; inward: 1 | -1 }[] = [
  ...WINDOWS.filter((x) => x.curtains), { room: 'main_bedroom' as const, axis: 'x' as const, wall: 3.25, centre: 8.5, width: 2.4, head: 2.2 },
].map((x, i) => ({ id: `curtain_${i + 1}`, room: x.room, axis: x.axis, wall: x.wall, centre: x.centre, width: x.width, head: x.head, inward: x.wall === 0 || x.wall === 3.25 ? 1 : -1 }));

/** Openings in the ceiling, for rooms with no outer wall of their own. */
export const SKYLIGHTS: Partial<Record<RoomId, readonly RectT[]>> = {
  living_room: [[18.6, 6.4, 21.4, 8.6], [26.6, 6.6, 29.8, 8.6]],
  working_room_1: [[9.1, 5.4, 10.4, 6.9]],
  working_room_2: [[9.1, 10.8, 10.4, 12.8]],
  kitchen_small: [[13.0, 5.2, 14.8, 6.6]],
  laundry: [[13.2, 9.3, 14.6, 10.5]],
  walk_in_closet: [[13.2, 13.0, 14.6, 14.3]],
  main_bathroom: [[18.4, 12.8, 20.0, 14.2], [23.0, 12.8, 24.6, 14.2]],
  temple: [[5.1, 13.3, 6.1, 14.3]],
  corridor_w: [[5.0, 15.9, 6.2, 16.6]],
  stairs_e: [[28.0, 12.5, 29.4, 13.7]],
  main_kitchen: [[34.0, 13.3, 36.6, 15.1]],
};
