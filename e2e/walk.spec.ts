import { expect, test } from '@playwright/test';
import { fill, goTo, inside, open, signIn, snap } from './helpers';

// A walk through every room, cut into three so they run side by side. Each starts at the front door.
const TOURS = [
  ['main_kitchen', 'store_room_3', 'studio', 'pet_room', 'balcony_e', 'inventory', 'indoor_games', 'bedroom_2', 'bathroom_1'],
  ['stairs_e', 'main_bathroom', 'passage_s', 'store_room_2', 'ball_room', 'stairs_w', 'corridor_w', 'bathroom_2', 'temple', 'main_bedroom', 'balcony_w'],
  ['living_room', 'kitchen_small', 'laundry', 'walk_in_closet', 'working_room_2', 'working_room_1', 'passage_nw', 'store_room_1', 'exit_nook'],
];
TOURS.forEach((tour, i) => test(`walk from the front door, tour ${i + 1}`, async ({ browser }) => {
  const p = await open(browser);
  await signIn(p);
  await fill(p, 'Asha', 'Female_Adult_01');
  await inside(p);
  expect((await snap(p)).room).toBe('entry');
  for (const room of tour) {
    await goTo(p, room);
    await expect.poll(async () => { const s = await snap(p); return s.route === 0 ? s.room : `on the way, ${s.route} left at ${s.me.x.toFixed(1)},${s.me.z.toFixed(1)}`; }, { timeout: 30_000, intervals: [150] }).toBe(room);
  }
}));
