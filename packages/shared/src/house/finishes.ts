import type { RoomId } from './plan';

export type FloorTex =
  | 'herringbone_parquet' | 'laminate_floor_02' | 'wood_floor' | 'marble_01'
  /** Generated in code: pale stone chips. */
  | 'terrazzo'
  | 'painted_plaster_wall';

export type RoomInfo = {
  name: string;
  /** Lime-wash tint over the plaster texture. */
  wall: string;
  floor: FloorTex;
  /** Metres covered by one repeat of the floor texture. */
  floorScale: number;
  floorTint?: string;
};

const r = (name: string, wall: string, floor: FloorTex, floorScale: number, floorTint?: string): RoomInfo =>
  ({ name, wall, floor, floorScale, floorTint });

export const ROOM_INFO: Record<RoomId, RoomInfo> = {
  entry: r('Entry', '#ead9c0', 'marble_01', 2.4, '#f3e7d6'),
  living_room: r('Living room', '#efe2cd', 'herringbone_parquet', 2.2),
  main_kitchen: r('Main kitchen', '#dfe3d3', 'terrazzo', 1.6),
  kitchen_small: r('Small kitchen', '#f0dcbc', 'terrazzo', 1.6),
  main_bedroom: r('Main bedroom', '#e6cdb8', 'laminate_floor_02', 2),
  bedroom_2: r('Bedroom 2', '#cfd8d6', 'laminate_floor_02', 2),
  temple: r('Temple', '#f2d9a6', 'marble_01', 2.4),
  working_room_1: r('Working room 1', '#c9d2c4', 'wood_floor', 2),
  working_room_2: r('Working room 2', '#c6ccd8', 'wood_floor', 2),
  walk_in_closet: r('Walk-in closet', '#e7d3cb', 'wood_floor', 2),
  laundry: r('Laundry', '#d6e0de', 'terrazzo', 1.6),
  main_bathroom: r('Main bathroom', '#d3dcd6', 'terrazzo', 1.6),
  bathroom_1: r('Bathroom 1', '#cfdcdc', 'terrazzo', 1.6),
  bathroom_2: r('Bathroom 2', '#dcd5c8', 'terrazzo', 1.6),
  pet_room: r('Pet room', '#e9dcae', 'laminate_floor_02', 2),
  studio: r('Studio', '#e8e0d4', 'wood_floor', 2),
  ball_room: r('Ball room', '#e2c9b0', 'herringbone_parquet', 2.2),
  indoor_games: r('Indoor games', '#cddccb', 'laminate_floor_02', 2),
  inventory: r('Inventory room', '#dccfe0', 'wood_floor', 2),
  passage_nw: r('North-west passage', '#eadfcd', 'wood_floor', 2),
  passage_s: r('South passage', '#eadfcd', 'wood_floor', 2),
  corridor_w: r('West corridor', '#eadfcd', 'wood_floor', 2),
  stairs_w: r('West stairs', '#e3d8c6', 'wood_floor', 2),
  stairs_e: r('East stairs', '#e3d8c6', 'wood_floor', 2),
  gym: r('Gym', '#d5d3c8', 'laminate_floor_02', 2, '#b9b2a8'),
  exit_nook: r('Exit nook', '#eadfcd', 'marble_01', 2.4, '#f3e7d6'),
  store_room_1: r('Store room 1', '#dcd8d0', 'painted_plaster_wall', 2.5, '#d8d2c6'),
  store_room_2: r('Store room 2', '#dcd8d0', 'painted_plaster_wall', 2.5, '#d8d2c6'),
  store_room_3: r('Store room 3', '#dcd8d0', 'painted_plaster_wall', 2.5, '#d8d2c6'),
  balcony_w: r('West balcony', '#efe6d8', 'wood_floor', 2, '#c9b8a4'),
  balcony_e: r('East balcony', '#efe6d8', 'wood_floor', 2, '#c9b8a4'),
};
