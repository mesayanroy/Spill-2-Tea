import { GAMES, isGame, ASK_RANGE, DOINGS, LOW_MOOD, OBJECTS, PAIRS, REACH, VERBS, doing, footprint, itemById, reach, recipeById, setOf, roomAt, spotPrint, type PairId } from '@s2t/shared';
import { CITY_IDS, FRONT_DOOR, cityName } from '@s2t/shared/city';
import { get, set, tell, type Panel, unlock } from '../store';
import { aiming, placed } from '../house/Things';
import { ask, askLabel, wish } from '../net/session';
import { live } from '../world';

export type Choice = { label: string; run: () => void };
export type Focus = { key: string; name: string; choices: Choice[] };

const has = { eye: 1.6 };
const WHY: Record<string, string> = { no_wall: 'Not enough wall here', door: 'It would block a door', window: 'There is a window', taken: 'Something is already there', wall: 'Too close to the wall', in_the_way: 'Somebody needs to stand there', on_stairs: 'Not on the stairs' };
/** Distance along the view to an upright box, or Infinity. */
function hit(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, d: [number, number, number]): number {
  const o = [live.me.x, live.seat.me ? 1.15 : has.eye, live.me.z], lo = [x0, y0, z0], hi = [x1, y1, z1];
  let near = 0, far = Infinity;
  for (let i = 0; i < 3; i++) {
    const v = Math.abs(d[i]!) < 1e-6 ? 1e-6 : d[i]!, a = (lo[i]! - o[i]!) / v, b = (hi[i]! - o[i]!) / v;
    near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
  }
  return near <= far ? near : Infinity;
}

/** Out in the city other things can be done. The city puts its own answers here while one is out. */
export const finder = { look: null as (() => Focus | null) | null, partner: null as (() => Focus | null) | null, /** Hears a key first, and says whether it was meant for the city. */ key: null as ((code: string) => boolean) | null };
/** What the player is looking at, and what can be done with it. The first choice is the main one. */
export function look(): Focus | null {
  if (finder.look) return finder.look();
  const s = get(), me = live.me;
  if (s.moment || s.busy || !live.room) return null;
  const c = Math.cos(me.pitch), d: [number, number, number] = [Math.sin(me.look) * c, Math.sin(me.pitch), Math.cos(me.look) * c];
  const found: { far: number; focus: Focus }[] = [], here = live.partner && s.partner?.online && roomAt(live.partner.x, live.partner.z) === live.room;
  const carrying = live.things.get(live.carry.me);

  const item = carrying?.kind === 'item' ? itemById(carrying.what) : null, loose = !!carrying && (!item || item.stands === 'top'); // goes on a table
  const panel = (p: Panel, more = {}) => () => { unlock(); set({ panel: p, ...more }); };

  for (const t of placed()) {
    const it = t.kind === 'item' ? itemById(t.what) : undefined, f = t.spot && it ? spotPrint(it, t.spot) : null, mid = it?.stands === 'wall';
    const far = f ? hit(f.x0 - 0.04, t.at[1] - (mid ? f.height / 2 : 0), f.z0 - 0.04, f.x1 + 0.04, t.at[1] + (mid ? f.height / 2 : Math.max(0.1, f.height)), f.z1 + 0.04, d)
      : t.kind === 'note' ? hit(t.at[0] - 0.11, t.at[1] - 0.1, t.at[2] - 0.11, t.at[0] + 0.11, t.at[1] + 0.1, t.at[2] + 0.11, d)
      : hit(t.at[0] - 0.17, t.at[1] - 0.03, t.at[2] - 0.17, t.at[0] + 0.17, t.at[1] + 0.22, t.at[2] + 0.17, d);
    if (far > REACH + 0.6 || t.dirty || it?.stands === 'drive') continue;
    if (t.kind === 'note') { const own = t.by === s.memberId; found.push({ far: far - 0.35, focus: { key: t.id, name: own ? 'Your note' : `A note from ${s.partner?.name ?? 'your partner'}`, choices: [{ label: own ? 'Take it back' : 'Read it', run: () => wish('read', { thing: t.id }) }] } }); continue; }
    const mine = t.kind === 'gift' && t.to === s.memberId, take = { label: 'Pick it up', run: () => wish('take', { thing: t.id }) }, open = { label: 'Open the gift', run: () => wish('open', { thing: t.id }) };
    const choices = mine ? [open] : carrying ? [] : [take];
    if (t.kind === 'dish' && t.place === 'dining_table') choices.unshift(...eating(!!here));
    if (choices.length) found.push({ far: far - 0.3, focus: { key: t.id, name: t.kind === 'dish' ? recipeById(t.what)?.name ?? 'Dinner' : it ? it.name : mine ? 'A gift for you' : 'Your gift', choices } });
  }
  if (s.pet && !carrying && !live.seat.me) {
    const p = live.pet, tall = s.pet.kind === 'dog' ? 0.65 : 0.42, far = Math.hypot(p.x - me.x, p.z - me.z) < REACH ? hit(p.x - 0.3, 0, p.z - 0.3, p.x + 0.3, tall, p.z + 0.3, d) : Infinity;
    const order = (label: string, text: string): Choice => ({ label, run: () => wish('pet_say', { text }) });
    if (far < Infinity) found.push({ far: far - 0.2, focus: { key: 'pet', name: s.pet.name, choices: [{ label: 'Stroke', run: () => wish('pet_stroke', {}) }, order('Sit', 'sit'), order('Follow me', 'follow'), order('Stay here', 'stay'), ...(s.pet.needs.trust >= 25 ? [order('Fetch the ball', 'fetch ball')] : []), { label: 'Trick book', run: () => { unlock(); set({ panel: 'pet' }); } }] } });
  }
  for (const o of OBJECTS) {
    if (o.room !== live.room || !(o.verbs.length || o.doings || o.power || setOf(o.id) || o.id === 'pet_house') || reach(o, me.x, me.z) > REACH || (live.seat.me.startsWith(`${o.id}/`) && !o.doings)) continue;
    const f = footprint(o), up = o.at[1], hits = hit(f.x0 - 0.05, up, f.z0 - 0.05, f.x1 + 0.05, up + f.height + 0.05, f.z1 + 0.05, d), far = hits - (up > 0 ? 0.6 : 0); // what stands on a table comes before the table
    if (hits === Infinity) continue;
    const use = (verb: string, label = VERBS[verb as keyof typeof VERBS].label): Choice => ({ label, run: () => wish('use', { object: o.id, verb }) }), two = (id: PairId): Choice => ({ label: askLabel(id), run: () => ask(id, o.id) });
    const dirty = [...live.things.values()].some((t) => t.dirty), choices: Choice[] = [];
    if (loose && o.verbs.includes('put_down')) choices.push(use('put_down', carrying.kind === 'gift' ? 'Leave the gift here' : item ? 'Put it here' : 'Put the dish here'));
    for (const v of live.seat.me.startsWith(`${o.id}/`) ? [] : o.verbs) {
      if (v === 'put_down') continue;
      if (v === 'shop') choices.push({ label: 'Browse the shop', run: panel('shop') });
      else if (v === 'wrap') { if (!carrying && s.partner && s.life?.items.some((i) => i.state === 'stored')) choices.push({ label: 'Wrap a gift', run: () => { unlock(); set({ panel: 'wrap' }); } }); }
      else if (v === 'note') { if (!carrying) choices.push({ label: 'Leave a note', run: panel('note', { writing: o.id }) }); }
      else if (v === 'store') { if (item) choices.unshift(use('store', 'Put it away')); else if (!carrying && s.life?.items.some((i) => i.state === 'stored')) choices.push({ label: 'Take something out', run: panel('fetch') }); }
      else if (v === 'dress') { if (!carrying) choices.push({ label: VERBS.dress.label, run: panel('closet') }); }
      else if (isGame(v)) { if (!carrying) choices.push(...(here ? [two(v)] : []), ...(GAMES[v].alone ? [use(v)] : [])); }
      else if (v === 'stock') { if (!carrying) choices.push(use('stock')); }
      else if (v === 'load') { if (dirty && !carrying) choices.push(use('load')); }
      else if (v === 'cuddle') { if (here) choices.push(two('cuddle'), two('head_on_shoulder'), two('lap_rest')); }
      else if (v === 'sleep') { if (here) choices.push(two('sleep'), two('sleep_back'), two('bed_cuddle')); }
      else if (v === 'cook') { if (!carrying) choices.push(...(here ? [two('cook')] : []), use('cook', 'Cook alone'), { label: 'Choose a recipe', run: panel('recipes') }); }
      else if (v === 'tea') { if (!carrying) choices.push(...(here ? [two('tea')] : []), use('tea', 'Make tea for one')); }
      else if (v === 'eat') { if ([...live.things.values()].some((t) => t.kind === 'dish' && !t.dirty && t.place === o.id)) choices.push(...eating(!!here)); }
      else if (v === 'wash') { if (dirty) choices.push(use('wash')); }
      else choices.push(use(v));
    }
    for (const id of o.doings ?? []) {
      const d = DOINGS[id];
      if (carrying) break;
      if (doing(id)!.pet && !s.pet) continue;
      if ('together' in d && here && o.anchors.length > 1) choices.push({ label: d.together.label, run: () => ask(id as PairId, o.id) });
      choices.push({ label: d.label, run: () => wish('use', { object: o.id, verb: id }) });
    }
    if (o.room === 'pet_room' && !s.pet && s.partner && ['pet_house', 'pet_bowls', 'toy_basket'].includes(o.id)) choices.push({ label: 'Bring a pet home', run: () => { unlock(); set({ panel: 'adopt' }); } });
    if (o.id === 'pet_house' && s.pet) choices.push({ label: 'Trick book', run: () => { unlock(); set({ panel: 'pet' }); } });
    const near = setOf(o.id), main = near && !o.power ? OBJECTS.find((x) => x.id === near) : o; // the second speaker and the remote stand for the whole set
    if (near && o.id === 'remote') choices.push({ label: 'Use the remote', run: panel('remote', { remote: near }) });
    if (main?.power) { const o = main, power = main.power; const on = !!live.on.get(o.id); choices.push({ label: on ? power.off : power.on, run: () => wish('power', { object: o.id, on: !on }) }); }
    if (near && o.id !== 'remote') choices.push({ label: near === 'tv' ? 'Use the remote' : 'Choose the music', run: panel('remote', { remote: near }) });
    if (choices.length) found.push({ far, focus: { key: o.id, name: o.name, choices } });
  }
  const door = Math.hypot(FRONT_DOOR.x - me.x, FRONT_DOOR.z - me.z); // the way out into the city, and up to the terrace
  if (live.room === 'entry' && door < 2.4 && !live.seat.me && Math.cos(me.look) > 0.55) found.push({ far: Math.max(0.4, door - 0.4), focus: { key: 'front_door', name: 'The front door', choices: [{ label: 'Go out into the city', run: panel('cities') }, ...CITY_IDS.map((city) => ({ label: cityName(city), run: () => wish('go_out', { city, roof: false }) })), { label: 'Our garage', run: () => wish('go_out', { roof: false, garage: true }) }, { label: 'Up to the roof', run: () => wish('go_out', { roof: true }) }] } });
  const best = found.sort((a, b) => a.far - b.far)[0]?.focus ?? null;
  if (aiming.item && !best?.choices.some((c) => c.label === 'Put it away')) {
    const { spot, why, item: big } = aiming, wall = big.stands === 'wall';
    if (!spot || why) return { key: 'place', name: big.name, choices: [{ label: WHY[why ?? ''] ?? (wall ? 'Look at a wall' : 'It does not fit there'), run: () => tell('It does not fit there.') }] };
    return { key: 'place', name: big.name, choices: [{ label: wall ? 'Hang it here' : 'Put it here', run: () => wish('set_down', { x: spot.x, z: spot.z, yaw: Math.atan2(Math.sin(spot.yaw), Math.cos(spot.yaw)) }) }, ...(wall ? [] : [{ label: s.touch ? 'Turn it' : 'Turn it (R)', run: () => { aiming.turn++; } }])] };
  }
  return best;
}
const eating = (here: boolean): Choice[] => [...(here ? [{ label: 'Eat together', run: () => ask('eat', 'dining_table') }] : []), { label: 'Eat', run: () => wish('use', { object: 'dining_table', verb: 'eat' }) }];

/** Everything two people can do where they stand, when they look at each other from nearby. */
export function withPartner(): Focus | null {
  if (finder.partner) return finder.partner();
  const s = get(), p = live.partner, me = live.me;
  if (!p || !s.partner?.online || s.moment || s.busy || live.seat.me) return null;
  const far = Math.hypot(p.x - me.x, p.z - me.z), off = Math.abs(Math.atan2(Math.sin(Math.atan2(p.x - me.x, p.z - me.z) - me.look), Math.cos(Math.atan2(p.x - me.x, p.z - me.z) - me.look)));
  if (far > ASK_RANGE || off > 0.6 || roomAt(p.x, p.z) !== live.room) return null;
  const gift = live.things.get(live.carry.me);
  const ids = (Object.keys(PAIRS) as PairId[]).filter((id) => { const a = PAIRS[id]; return a.where === 'stand' && (!a.hidden || (id === 'give' && gift?.kind === 'gift')) && (!a.needsLowMood || (s.life?.partner?.mood ?? 100) < LOW_MOOD); });
  if (gift?.kind === 'gift') ids.sort((a, b) => Number(b === 'give') - Number(a === 'give'));
  return { key: 'partner', name: s.partner.name, choices: ids.map((id) => ({ label: askLabel(id), run: () => ask(id) })) };
}
