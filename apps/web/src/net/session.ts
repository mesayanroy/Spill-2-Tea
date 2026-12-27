import { SETS, SET_IDS, type Meet, type SignalMsg, type PhotoMsg, type Placed, CODE_REPLACED, INTERP_DELAY_MS, InterpBuffer, LEVELS_OF_TRUST, PAIRS, TICKS_PER_SEC, itemById, type Asked, type ChatLine, type CookView, type GameView, type Doorstep, type LifeView, type Look, type MoveMsg, type NoteRead, type PairId, type PairView, type PetCard, type PetSays, type PetView, type PlayerView, type Pose, type Reaction, type ThingView, type Unwrapped, type WishName, type WishOf, type WorkResult } from '@s2t/shared';
import { Client, type Room } from '@colyseus/sdk';
import { get, set, tell, unlock } from '../store';
import { live, serverNow } from '../world';
import { SERVER, api, beSomebody, forget, isGuest, putAway, signOut, token, wake } from './account';
import { MODELS, OUT_JOBS, cityName, isCity, isModel, type OutJobId, type Trip } from '@s2t/shared/city';
import { photoArrived } from '../city/album';
import { atWheel, wheel, type CarView } from '../city/own';
import { hangUp, heardSignal, heardSpeech, voiceChanged } from './voice';

type HomeStateView = { players: Map<string, PlayerView>; things: Map<string, Omit<ThingView, 'spot'> & { x: number; y: number; z: number; yaw: number }>; on: Map<string, boolean>; tuned?: Map<string, string>; trip?: string; cars?: Map<string, CarView>; pair?: PairView; cook?: CookView; game?: GameView; pet?: PetView & { bx: number; bz: number }; tz: string; rain: boolean; rainy: boolean };
type Room_ = Room<unknown, HomeStateView>;

let room: Room_ | null = null;
let buffer = new InterpBuffer(INTERP_DELAY_MS);
let still: Pose | null = null;
let letGo = { id: '', at: 0 };
let lastT = -1, lastSent = 0, last = '';

type Person = { name: string; avatar: string };
const HERE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const card = (p: Person) => ({ ...p, adult: true, timeZone: HERE });

const ENDED = 'That home has ended, because both of you have left it. Create a new one, or come in with a room code.';
const DOOR = isGuest ? 'start' : 'sign_in', GONE = isGuest ? 'This home is no longer here. Create a new one, or ask your partner for their code.' : null;
/** Finds out where this person belongs: signing in, choosing a home, waiting at the door, or inside. */
export async function arrive(): Promise<void> {
  try {
    void wake(); // while the name and the face are being chosen
    if (!(await token())) { set({ phase: DOOR }); return; }
    const { state } = await api<{ state: 'new' | 'asking' | 'home' }>('me');
    if (state === 'home') await enter();
    else if (state === 'asking') { set({ phase: 'asking' }); setTimeout(() => { if (get().phase === 'asking') void arrive(); }, 1500); }
    else set((s) => ({ phase: 'start', error: s.phase === 'asking' ? 'They did not open the door this time. Ask your partner for the new code.' : s.error }));
  } catch (e) {
    if ((e as { kind?: string }).kind === 'signed_out') { forget(); set({ phase: DOOR, error: GONE }); } else set({ phase: 'lost', error: (e as Error).message });
  }
}
export async function createHome(p: Person): Promise<void> { await beSomebody(); await api('homes', card(p)); await enter(); }
export async function joinHome(code: string, p: Person): Promise<void> { await beSomebody(); await api('homes/join', { ...card(p), code }); await arrive(); }
/** Out of the front door. The home and everything in it stay as they are, and the partner sees them asleep in bed. */
let movedOut: (() => void) | null = null;
/** Leaves the room itself. While the other is still in it there is a way back. Whoever is the last to go ends the home, with everything in it. */
export async function moveOut(): Promise<void> {
  const last = !!get().life?.alone, sure = await new Promise<boolean>((done) => { const t = setTimeout(() => { done(false); }, 8000); movedOut = () => { clearTimeout(t); done(true); }; wish('move_out', {}); }); movedOut = null;
  if (!sure) { tell('The house did not answer. Try again in a moment.'); return; }
  await leaveHouse(); set({ gone: 'room' }); if (last) set({ phase: 'start', error: ENDED });
}
export async function leaveHouse(): Promise<void> {
  const r = room, s = get();
  room = null; hangUp(); unlock();
  set({ phase: 'left', gone: 'break', fleet: '', shift: '', theirShift: '', zone: '', partnerZone: '', trip: '', ride: '', view: 'eyes', error: null, homeOf: s.partner ? `${s.name} and ${s.partner.name}` : s.name, reconnecting: false, partner: null, chat: [], chatOpen: false, unread: 0, asked: null, waiting: null, panel: null, draft: null, moment: null, cooking: null, goal: null, start: null, meet: null, life: null, gains: null, busy: '', seated: false });
  live.pair = null; live.route = []; live.zone = live.partnerZone = ''; live.trip = null; live.ride.me = live.ride.partner = ''; live.cars.clear();
  await r?.leave().catch(() => { /* it is closed already */ });
}
/** Without accounts a home hangs on the key in this browser. That key is put away, and a new home or a room code can be tried. */
export function anotherHome(): void {
  putAway(get().homeOf);
  const u = new URL(location.href); u.searchParams.delete('code'); history.replaceState(null, '', u);
  set({ phase: 'start', error: null });
}
export async function leaveAndSignOut(): Promise<void> {
  const r = room;
  room = null;
  hangUp();
  await r?.leave();
  await signOut();
  location.assign('/');
}

type Seat = Parameters<Client['consumeSeatReservation']>[0];
/** `quietly` is for coming back: the house stays on the screen meanwhile. */
export async function enter(quietly = false): Promise<boolean> {
  if (!quietly) set({ phase: 'entering', error: null });
  try {
    upSince = await wake();
    const r = await api<{ seat: Seat; memberId: string; name: string }>('enter', { timeZone: HERE });
    set({ memberId: r.memberId, name: r.name });
    wire((await new Client(SERVER).consumeSeatReservation(r.seat)) as unknown as Room_, r.memberId);
    return true;
  } catch (e) {
    if ((e as { kind?: string }).kind === 'signed_out') { forget(); set({ phase: DOOR, error: GONE ?? (e as Error).message, reconnecting: false }); }
    else if ((e as { kind?: string }).kind === 'no_home') set({ phase: 'start', error: ENDED, reconnecting: false });
    else if (!quietly) set({ phase: 'lost', error: (e as Error).message });
    return false;
  }
}
/** Since when the server that we are connected to has been up. After a new start it knows nothing of the old connection. */
let upSince: number | null = null;
const pause = (ms: number) => new Promise((r) => { setTimeout(r, ms); });
/** A short drop heals by itself, on the same connection. If the server started anew, or the connection is given up, walk in again. */
async function dropped(r: Room_): Promise<void> {
  for (let i = 0; i < 40 && room === r && get().reconnecting; i++, await pause(1500)) {
    const since = await wake();
    if (since === null || room !== r || !get().reconnecting) continue;
    if (since !== upSince) { room = null; void r.leave().catch(() => {}); await back(); }
    return;
  }
}
async function back(): Promise<void> {
  set({ reconnecting: true, partner: null, asked: null, waiting: null, panel: null, draft: null, moment: null, cooking: null });
  live.pair = null; live.route = [];
  for (const until = Date.now() + 150_000; Date.now() < until && !room; await pause(1500)) if (get().phase !== 'home' || await enter(true)) return;
  if (!room) set({ reconnecting: false, phase: 'lost', error: null });
}

function wire(r: Room_, me: string) {
  room = r;
  buffer = new InterpBuffer(INTERP_DELAY_MS);
  still = null; lastT = -1;
  let placed = false;
  r.onMessage<ChatLine[]>('chat_history', (chat) => set({ chat }));
  r.onMessage<ChatLine>('chat', (line) => set((s) => ({ chat: [...s.chat, line].slice(-200), unread: s.chatOpen || line.from === me ? s.unread : s.unread + 1 })));
  r.onMessage<string>('chat_deleted', (id) => set((s) => ({ chat: s.chat.filter((l) => l.id !== id) })));
  live.placed = 0; live.correct = null;
  let placedAs = 0;
  r.onMessage<Placed>('correct', (p) => { live.correct = p; placedAs = p.n; });
  hear(r);
  r.onStateChange((state) => {
    mirror(state, me);
    const mine = state.players.get(me);
    if (mine && (mine.zone !== live.zone || !placed)) { // through the gate, one way or the other
      if (placed || mine.zone) { Object.assign(live.me, mine.zone ? { x: mine.cx, y: mine.cy, z: mine.cz, yaw: mine.cyaw, look: mine.cyaw } : { x: mine.x, y: mine.y, z: mine.z, yaw: mine.yaw, look: mine.yaw }, { pitch: 0, speed: 0 }); live.correct = null; live.placed = placedAs; live.route = []; }
      live.zone = mine.zone; buffer = new InterpBuffer(INTERP_DELAY_MS); lastT = -1; still = null; last = '';
      set({ zone: mine.zone, view: 'eyes', cityReady: false, goal: null, start: null, meet: null, panel: null });
    }
    if (mine && !placed) {
      placed = true;
      if (!mine.zone)
      Object.assign(live.me, { x: mine.x, y: mine.y, z: mine.z, yaw: mine.yaw, look: mine.look, pitch: 0, speed: 0 });
      set({ phase: 'home', avatar: mine.avatar, reconnecting: false });
    }
    if (mine && mine.avatar !== get().avatar) set({ avatar: mine.avatar });
    let other: PlayerView | null = null;
    state.players.forEach((p, id) => { if (id !== me) other = p; });
    const p = other as PlayerView | null, was = get().partner;
    if (!p) { if (was) { set({ partner: null }); buffer = new InterpBuffer(INTERP_DELAY_MS); still = null; lastT = -1; } return; }
    if (p.zone !== live.partnerZone) { live.partnerZone = p.zone; buffer = new InterpBuffer(INTERP_DELAY_MS); lastT = -1; still = null; if (was?.online && get().phase === 'home') tell(p.zone ? `${p.name} ${isCity(p.zone) ? `is out in ${cityName(p.zone)}` : 'has gone out'}.` : `${p.name} is home again.`); set({ partnerZone: p.zone }); }
    if (was && was.asleep !== p.asleep) { buffer = new InterpBuffer(INTERP_DELAY_MS); lastT = -1; }
    if (!was || was.online !== p.online || was.asleep !== p.asleep || was.name !== p.name || was.avatar !== p.avatar) set({ partner: { name: p.name, avatar: p.avatar, online: p.online, asleep: p.asleep } });
    if (p.t !== lastT) {
      lastT = p.t;
      still = { ...(p.zone ? { x: p.cx, y: p.cy, z: p.cz, yaw: p.cyaw } : { x: p.x, y: p.y, z: p.z, yaw: p.yaw }), look: p.look, pitch: p.pitch, speed: p.speed };
      if (p.t > 0) buffer.push(still, p.t, performance.now());
    }
  });
  r.onDrop(() => { set({ reconnecting: true }); void dropped(r); });
  r.onReconnect(() => { set({ reconnecting: false }); last = ''; });
  r.onLeave((code) => {
    if (room !== r) return;
    room = null;
    if (code !== CODE_REPLACED && get().phase === 'home') { void back(); return; }
    hangUp();
    set({ reconnecting: false, partner: null, asked: null, waiting: null, panel: null, draft: null, moment: null, phase: code === CODE_REPLACED ? 'replaced' : 'lost', error: null });
    unlock();
  });
  r.send('hello');
  r.send('clock', Date.now());
  const tick = setInterval(() => { if (room === r) r.send('clock', Date.now()); else clearInterval(tick); }, 20_000);
}

const SORRY: Record<string, string> = {
  taken: 'Someone is already there.', partner_away: 'Your partner is not here right now.', busy: 'One thing at a time.', partner_busy: 'They are in the middle of something.',
  too_far: 'Come a little closer first.', hands_full: 'Hands are full. Put it down first.', nothing_to_eat: 'There is nothing on the table yet. Cook something first.', nothing_to_wash: 'Everything is clean.',
  no_room: 'There is no room left on it.', enough_work_today: 'Three sessions are enough for today.', not_enough_coins: 'You do not have enough coins for that yet.', go_to_shop: 'The shop is in the inventory room.',
  no_pet: 'There is no pet here yet.', one_pet: 'You already have a pet.', enough_rules: 'Five standing rules are enough. Let one go first.',
  no_partner_yet: 'Wait until your partner has moved in.', mood_is_fine: 'They are doing all right. A hug is always welcome.', not_for_you: 'That one is not for you.',
  shelves_full: 'The shelves are full.', enough_notes: 'There are enough notes up. Read a few first.', gone: 'Somebody already took it.', not_yours: 'That one belongs to your partner.', not_there: 'It does not fit there.', one_car: 'There is already a car in the drive.', go_to_door: 'That works at the front door.', come_over: 'They have to be here with you for that.', not_sold_here: 'They do not sell that here.', own_flat: 'That one is yours already.', down_first: 'Go down to the street first.', so_near: 'That is just around the corner. Walk!',
  no_such_ticket: 'There is no line to there.', enough_tickets: 'You have a drawer full of tickets already.', no_ticket: 'You need a ticket first.', security_first: 'First through security, please.', bus_moving: 'Wait until it stands.', partner_rides: 'Your partner has a ride under way. Join them, or wait until it is over.', partner_out: 'They are out in the city.', partner_home: 'They are at home.', enough_photos: 'That is a lot of pictures. Give them a minute.',
  no_such_plan: 'The bank does not offer that any more.', no_account: 'Open an account first, inside any bank.', save_more: 'The least one can put away is 10 coins.', bank_full: 'Twelve savings are enough. Take one out first.', garage_full: 'Our garage is full.', one_seat: 'There is no seat left on it.', still_moving: 'Stop first.', in_use: 'Somebody is in it.',
  not_to_let: 'That one is only for sale.', ask_first: 'Write to the owner first.', rent_enough: 'It is paid for a month already.', asked_already: 'The owner has your letter already.', go_to_bank: 'That works inside a bank.', go_to_work: 'Go to where the work begins first.', no_job: 'Apply for that job first.', enough_shifts: 'Five shifts are enough for one day.', one_shift: 'Finish the shift you are on first.', no_shift: 'You are not at work.', in_your_car: 'Bring the vehicle that was lent to you.', say_something: 'Your visitors wait for an answer.', not_now_captain: 'Not at this moment, captain.', try_again: 'Nobody needs you there right now. Try again.',
  closet_full: 'That wardrobe is full of made-to-measure things already.',
};
/** Everything the server says that is not part of the shared picture of the house. */
function hear(r: Room_) {
  r.onMessage<LifeView>('life', (life) => {
    const was = get().life;
    set({ life });
    // What is new in the phone is said once. A shift that ends says so itself.
    if (was) { const known = new Set(was.notices.map((n) => n.id)), fresh = life.notices.filter((n) => n.fresh && !known.has(n.id) && n.kind !== 'pay').reverse(); if (fresh.length) tell(fresh.slice(-2).map((n) => n.text).join(' ')); }
    if (was) {
      const up = (a: number, b: number) => Math.round((a - b) * 10) / 10, g = { health: up(life.health, was.health), love: up(life.bond, was.bond), trust: life.trust - was.trust };
      if (g.trust > 0 || g.health >= 0.5 || g.love >= 0.1) set((s) => ({ gains: { ...g, id: (s.gains?.id ?? 0) + 1 } }));
    }
    if (was && life.level > was.level) tell('Your home has reached a new level.');
  });
  r.onMessage<PetCard | null>('pet', (pet) => {
    const was = get().pet;
    set({ pet });
    if (pet && !was && get().ready) tell(`Welcome home, ${pet.name}.`);
    const next = pet && was ? LEVELS_OF_TRUST.find((l) => l.trust > was.needs.trust && l.trust <= pet.needs.trust) : null;
    if (next) tell(`${pet!.name} trusts you more. Try "${next.examples[0]}".`);
  });
  r.onMessage<PetSays>('pet_says', ({ say }) => { if (say) tell(say); });
  r.onMessage<Doorstep>('door', (door) => set({ door }));
  r.onMessage<Asked>('asked', (asked) => set({ asked }));
  r.onMessage<{ id: string; action: string; until: number }>('ask_sent', (waiting) => set({ waiting }));
  r.onMessage<{ id: string; why: string }>('ask_closed', ({ id, why }) => {
    if (get().waiting?.id === id && (why === 'not_now' || why === 'no_answer')) tell('Not right now. That is all right.');
    set((s) => ({ asked: s.asked?.id === id ? null : s.asked, waiting: s.waiting?.id === id ? null : s.waiting }));
  });
  r.onMessage<SignalMsg>('signal', heardSignal); r.onMessage<Uint8Array>('speech', heardSpeech);
  r.onMessage<Meet>('meet', (meet) => { set({ meet }); });
  r.onMessage<PhotoMsg>('photo', (m) => { photoArrived(m, get().partner?.name ?? 'your partner'); });
  r.onMessage<{ name: string; by: string }>('flat_bought', ({ name, by }) => tell(`${by} has bought a home for you two: ${name}. You have a key.`));
  r.onMessage<{ to: string; by: string; from: string }>('ticket_for_you', ({ to, by, from }) => tell(`${from} has a ${by === 'flight' ? 'plane' : 'coach'} ticket for you, to ${isCity(to) ? cityName(to) : to}.`));
  r.onMessage<{ amount: number; from: string }>('coins_for_you', ({ amount, from }) => tell(`${from} sent you ${amount} coins.`));
  r.onMessage<{ zone: string; kind: string; name: string }>('arrived', ({ zone, kind, name }) => tell(kind === 'flight' || kind === 'coach' ? `Welcome to ${isCity(zone) ? cityName(zone) : name}.` : `You are there: ${name}.`));
  r.onMessage<{ model: string }>('in_garage', ({ model }) => tell(`${isModel(model) ? MODELS[model].name : 'It'}: parked in our garage.`));
  r.onMessage<{ right: number; of: number }>('exam', ({ right, of }) => tell(`${right} of ${of} were right. Not enough yet, but you can try again at once.`));
  r.onMessage<{ name: string; pay: number; right: boolean; line: string }>('stop_done', ({ name, pay, right, line }) => tell(right ? `${name}: done, ${pay} coins.` : `${name}: ${pay} coins. Better would have been: "${line}".`));
  r.onMessage<{ job: OutJobId; pay: number; whole: boolean }>('shift_done', ({ job, pay, whole }) => tell(pay ? `${OUT_JOBS[job].name}: the shift is ${whole ? 'done' : 'over'}. ${pay} coins for you.` : `${OUT_JOBS[job].name}: the shift is over.`));
  r.onMessage<{ name: string; line: string; together: boolean }>('checked_in', ({ name, line, together }) => { live.checked.set(name, Date.now()); tell(`${name}. ${line}.${together ? ' You are here together.' : ''}`); });
  r.onMessage<{ paid: number; amount: number }>('pot_out', ({ paid, amount }) => tell(paid === amount ? `${paid} coins are yours again.` : `${paid} coins are yours again, ${Math.abs(paid - amount)} ${paid > amount ? 'more' : 'less'} than you put in.`));
  r.onMessage('moved_out', () => { movedOut?.(); }); r.onMessage('partner_left', () => { tell(`${get().partner?.name ?? 'Your partner'} has left the room. They can come back as long as you stay.`); });
  r.onMessage<string>('sorry', (why) => tell(SORRY[why] ?? 'That did not work. Try again.'));
  r.onMessage<NonNullable<ReturnType<typeof get>['work']>>('work', (work) => { unlock(); set({ work, panel: 'work' }); });
  r.onMessage<WorkResult>('work_result', (result) => set({ result, work: null, panel: 'result' }));
  r.onMessage<Unwrapped>('unwrapped', (unwrapped) => { unlock(); set({ unwrapped, panel: 'unwrapped' }); });
  r.onMessage<NoteRead>('note_read', (reading) => { unlock(); set({ reading, panel: 'note_read' }); });
  r.onMessage<{ name: string }>('garment', ({ name }) => tell(`Something new hangs in your wardrobe: ${name}.`));
  r.onMessage<{ item: string }>('gift_opened', ({ item }) => tell(`They opened it: ${itemById(item)?.name ?? 'your gift'}.`));
  r.onMessage<{ meal: string; cook: string }>('rate_meal', (rate) => { unlock(); set({ rate, panel: 'rate' }); });
  r.onMessage<{ kind: string; reaction: Reaction }>('reaction', ({ kind, reaction }) => tell({ loved: `They loved the ${kind}.`, nice: `They liked the ${kind}.`, not_for_me: `The ${kind} was not for them. Now you know.` }[reaction]));
  r.onMessage<{ at: number; server: number }>('clock', ({ at, server }) => { const now = Date.now(); if (now - at < 1500) live.clock = server - (at + now) / 2; });
}
const dressed = { me: '', partner: '' };
/** Copies what is drawn every frame out of the synced state, and tells the screen when something changed. */
function mirror(state: HomeStateView, me: string) {
  live.partnerId = '';
  state.players.forEach((p, id) => { const who = id === me ? 'me' : 'partner'; live.seat[who] = p.seat; if (live.busy[who] !== p.busy) { live.busy[who] = p.busy; live.since[who] = serverNow(); } live.carry[who] = p.carry; if (id !== me) live.partnerId = id; });
  state.players.forEach((p, id) => { const who = id === me ? 'me' : 'partner'; if (who === 'me' && p.zone && p.spot !== live.spot.me && p.spot.startsWith('rest:')) Object.assign(live.me, { x: p.cx, y: p.cy, z: p.cz, yaw: p.cyaw }); live.spot[who] = p.spot; live.having[who] = p.having; live.ride[who] = p.ride; if (id === me) live.cleared = p.cleared; });
  if (get().trip !== (state.trip ?? '')) { live.trip = state.trip ? (JSON.parse(state.trip) as Trip) : null; set({ trip: state.trip ?? '' }); }
  if (get().ride !== live.ride.me || get().cleared !== live.cleared) set({ ride: live.ride.me, cleared: live.cleared });
  live.cars.clear(); let fleet = ''; state.cars?.forEach((c, id) => { live.cars.set(id, { model: c.model, paint: c.paint, owner: c.owner, lent: c.lent, slot: c.slot, city: c.city, x: c.x, z: c.z, yaw: c.yaw, speed: c.speed, steer: c.steer }); fleet += `${id}${c.slot}${c.city} `; }); if (get().fleet !== fleet) set({ fleet });
  { const shift = state.players.get(me)?.shift ?? '', theirs = live.partnerId ? state.players.get(live.partnerId)?.shift ?? '' : ''; if (shift !== get().shift || theirs !== get().theirShift) set({ shift, theirShift: theirs }); }
  if (!live.partnerId) live.seat.partner = live.busy.partner = live.carry.partner = '';
  state.players.forEach((p, id) => { const who = id === me ? 'me' : 'partner'; if (p.outfit && dressed[who] !== p.outfit) { dressed[who] = p.outfit; const look = JSON.parse(p.outfit) as Look; set((s) => ({ looks: { ...s.looks, [who]: look } })); } });
  const p = state.pair, c = state.cook, s = get();
  live.pair = p?.id ? { id: p.id, action: p.action, a: p.a, b: p.b, object: p.object, x: p.x, z: p.z, yaw: p.yaw, askedAt: p.askedAt, startAt: p.startAt, stopAt: p.stopAt || (letGo.id === p.id ? letGo.at : 0) } : null;
  live.cook = c?.recipe ? { recipe: c.recipe, step: c.step, stepAt: c.stepAt, chop: c.chop, stir: c.stir } : null;
  const g = state.game;
  live.game = g?.kind ? { kind: g.kind, a: g.a, b: g.b, turn: g.turn, na: g.na, nb: g.nb, sa: g.sa, sb: g.sb, shotAt: g.shotAt, aim: g.aim, high: g.high, power: g.power, guard: g.guard, guardAt: g.guardAt, result: g.result, over: g.over } : null;
  state.on.forEach((on, id) => { live.on.set(id, on); });
  state.tuned?.forEach((station, id) => { if (live.tuned.get(id) !== station) { if (live.tuned.has(id)) live.tunedAt.set(id, serverNow()); live.tuned.set(id, station); } });
  if (SET_IDS.some((id) => s.sets[id].station !== (live.tuned.get(id) ?? '') || s.sets[id].on !== SETS[id].with.some((x) => live.on.get(x))))
    set({ sets: Object.fromEntries(SET_IDS.map((id) => [id, { on: SETS[id].with.some((x) => live.on.get(x)), station: live.tuned.get(id) ?? '' }])) as typeof s.sets });
  let talking = false, theyTalk = false;
  state.players.forEach((q, id) => { if (id === me) talking = q.voice; else theyTalk = q.voice && q.online; });
  voiceChanged(me, live.partnerId, talking, theyTalk);
  live.tz = state.tz; live.rain = state.rain;
  let mine = s.zones.me, theirs = s.zones.partner;
  state.players.forEach((q, id) => { if (id === me) mine = q.tz; else theirs = q.tz; });
  if (s.rainy !== state.rainy || s.raining !== state.rain || mine !== s.zones.me || theirs !== s.zones.partner || state.tz !== s.zones.house) set({ rainy: state.rainy, raining: state.rain, zones: { me: mine, partner: theirs, house: state.tz } });
  if (state.pet?.kind) { const { x, z, yaw, speed, act, ball, bx, bz } = state.pet; Object.assign(live.pet, { x, z, yaw, speed, act, ball, bx, bz }); }
  live.things.clear();
  state.things.forEach((t, id) => { live.things.set(id, { kind: t.kind, what: t.what, place: t.place, by: t.by, to: t.to, dirty: t.dirty, spot: t.place === 'floor' ? { x: t.x, y: t.y, z: t.z, yaw: t.yaw } : null }); });
  live.thingsVersion = [...live.things].map(([id, t]) => `${id}${t.place}${t.dirty}${t.spot ? [t.spot.x, t.spot.z, t.spot.yaw].join() : ''}`).join() + live.carry.me + live.carry.partner;
  const moment = live.pair && !live.pair.stopAt ? live.pair.action : null, seated = !!live.seat.me || !!live.spot.me, busy = live.busy.me || (live.zone ? live.having.me : '');
  if (moment !== s.moment || seated !== s.seated || busy !== s.busy) set({ moment, seated, busy });
  const step = live.cook, myStep = !!step && step[step.step % 2 ? 'stir' : 'chop'] === me;
  if (!step !== !s.cooking || step?.step !== s.cooking?.step || step?.stepAt !== s.cooking?.stepAt) set({ cooking: step ? { recipe: step.recipe, step: step.step, stepAt: step.stepAt, mine: myStep } : null });
}

export function wish<K extends WishName>(name: K, what: WishOf<K>): void { room?.send(name, what); }
/** Letting go is felt at once by whoever presses X. The server ends it for both. */
export const stopAll = (): void => {
  const p = live.pair;
  if (p && !p.stopAt) { letGo = { id: p.id, at: Math.max(serverNow(), p.askedAt) }; p.stopAt = letGo.at; set({ moment: null }); }
  room?.send('stop');
};
export const ask = (action: PairId, object?: string): void => { wish('ask', { action, object }); };
export const askLabel = (action: string): string => (action === 'adopt' ? 'Bring a pet home' : action === 'treat' ? 'Your treat' : PAIRS[action as PairId].label);
export { serverNow };

/** Null while the other is somewhere else: out while I am at home, or in another city. */
export const partnerPose = (now: number): Pose | null => (live.partnerZone === live.zone ? buffer.at(now) ?? still : null);

/** Called every frame. Sends 15 times a second while something changes, and once a second otherwise. */
export function sendMove(now: number): void {
  if (!room || get().reconnecting || now - lastSent < 1000 / TICKS_PER_SEC) return;
  const m = live.me, f = (v: number) => Math.round(v * 1000) / 1000;
  const msg: Omit<MoveMsg, 't'> = {
    x: f(m.x), y: f(m.y), z: f(m.z), yaw: f(m.yaw), look: f(m.look), pitch: f(m.pitch), speed: f(m.speed), n: live.placed,
    motion: m.speed > 2.5 ? 'run' : Math.abs(m.speed) > 1.6 ? 'hurry' : m.speed ? 'walk' : 'idle',
  };
  if (atWheel() && wheel.id) Object.assign(msg, { speed: f(Math.max(-12, Math.min(45, wheel.v))), steer: f(Math.max(-1, Math.min(1, wheel.steer / 0.6))), motion: 'idle' });
  const key = JSON.stringify(msg);
  if (key === last && now - lastSent < 1000) return;
  last = key; lastSent = now;
  room.send(atWheel() && wheel.id ? 'drive' : live.zone ? 'roam' : 'move', { ...msg, t: Math.round(performance.timeOrigin + now) });
}

export const signal = (msg: SignalMsg): void => { room?.send('signal', msg); };
export const sendPhoto = (msg: PhotoMsg): void => { room?.send('photo', msg); };
export const speak = (sound: Uint8Array): void => { room?.sendBytes('speech', sound); };
export const inRoom = (): boolean => !!room;
export const say = (text: string): void => { room?.send('chat', { text }); };
export const unsay = (id: string): void => { room?.send('chat_delete', id); };
export const debugRoom = (): Room_ | null => room;
