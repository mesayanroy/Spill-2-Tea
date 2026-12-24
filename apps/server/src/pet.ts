import {
  findPath, freeNear, isFree, obeys, objectById, roomAt, sameFlight, spotOf, standingPlace, toHouse,
  type Act, type PetKind, type PetNeeds, type Point, type RoomId,
} from '@s2t/shared';

export type Someone = { id: string; x: number; z: number; yaw: number; seat: string; busy: string; low: boolean };
export type PetWorld = { people: () => Someone[]; needs: () => PetNeeds; feed: () => void; played: () => void; random?: () => number };
type Task = { act: Act; from: string; stage: number; until: number };
const WALK = 1.05, RUN = 2.7, TURN = 7;

/**
 * What the pet does, step by step. It lives its own quiet life, and listens when told something.
 * No drawing and no storage in here, so it can be tested by letting time pass.
 */
export class Brain {
  x: number; z: number; yaw = 0; speed = 0;
  act = 'idle';
  ball: { at: Point; held: boolean } | null = null;
  /** Whom it walks with until told otherwise. */
  private follows = '';
  private staysUntil = 0;
  private task: Task | null = null;
  private queue: Act[] = [];
  private from = '';
  private path: Point[] = [];
  private pace = WALK;
  private replanAt = 0;
  private thinkAt = 0;
  private now = 0;
  constructor(readonly kind: PetKind, private world: PetWorld, at?: Point) {
    const p = at ?? standingPlace('pet_room');
    this.x = p.x; this.z = p.z;
  }
  private rnd = () => (this.world.random ?? Math.random)();
  private who = (id: string): Someone | undefined => this.world.people().find((p) => p.id === id);
  private nearest = (): Someone | undefined => [...this.world.people()].sort((a, b) => this.to(a) - this.to(b))[0];
  private to = (p: Point) => Math.hypot(p.x - this.x, p.z - this.z);

  /** True when it does as it is told. */
  hears(steps: Act[], from: string, trust: number): boolean {
    if (this.rnd() > obeys(this.kind, trust)) { this.clear(); this.pose('confused', 2.4); return false; }
    this.obey(steps, from);
    return true;
  }
  obey(steps: Act[], from: string) {
    this.clear();
    this.queue = steps.flatMap((s) => (s.do === 'dance' || s.do === 'speak' ? [s] : Array.from({ length: s.times }, () => s)));
    this.from = from;
    this.next();
  }
  private clear() { this.queue = []; this.task = null; this.path = []; this.follows = ''; this.staysUntil = 0; if (this.ball) this.ball.held = false; }
  /** Something nice happens at an object: come and see. */
  visit(object: string) {
    const o = objectById(object);
    if (!o) return;
    this.clear();
    const [x, , z] = toHouse(o, [0, 0, o.model.size[2] / 2 + 1.05]);
    this.walk({ x, z }, WALK * 1.6);
    this.task = { act: { do: 'stay', times: 1 }, from: '', stage: 0, until: 0 };
  }
  /** Comes up to the hand. */
  stroked(by: string) { const p = this.who(by); this.task = null; this.queue = []; this.pose('greet', 5); if (p && this.to(p) > 0.75) { this.walk(this.before(p, 0.62), WALK); this.act = 'walk'; this.after = 'greet'; } }
  sees(partner: string) { if (!this.task && !this.follows) this.obey([{ do: 'greet', times: 1 }], partner); }

  private pose(act: string, seconds: number) { this.act = act; this.speed = 0; this.path = []; this.thinkAt = this.now + seconds; }
  private walk(to: Point, pace: number) {
    this.pace = pace;
    const at = freeNear({ x: this.x, z: this.z });
    this.path = findPath(at, to, true);
    this.replanAt = this.now + 0.7;
  }
  private next() {
    const act = this.queue.shift();
    this.task = act ? { act, from: this.from, stage: 0, until: 0 } : null;
    if (!act) { this.thinkAt = Math.max(this.thinkAt, this.now + 6); return; }
    this.start(this.task!);
  }
  /** A spot in front of someone, a little to one side. */
  private before(p: Someone, far = 0.95): Point {
    const s = spotOf(p.seat), at = s ? { x: s.at[0], z: s.at[2] } : p;
    const spots = [0.3, -0.3, 0.9, -0.9, 1.6, -1.6, 2.6].map((a) => ({ x: at.x + Math.sin(p.yaw + a) * far, z: at.z + Math.cos(p.yaw + a) * far }));
    return spots.find((q) => isFree(q) && roomAt(q.x, q.z) === roomAt(at.x, at.z)) ?? freeNear(spots[0]!);
  }
  private start(t: Task) {
    const me = this.who(t.from) ?? this.nearest(), a = t.act;
    switch (a.do) {
      case 'come': case 'greet': if (me) this.walk(this.before(me), WALK * 1.8); break;
      case 'find': { const other = this.world.people().find((p) => p.id !== t.from); if (other) this.walk(this.before(other), WALK * 1.5); break; }
      case 'go': this.walk(standingPlace(a.room), WALK * 1.4); break;
      case 'follow': this.follows = me?.id ?? ''; this.next(); break;
      case 'tour': this.queue = [...(['living_room', 'main_kitchen', 'studio', 'balcony_e', 'pet_room'] as RoomId[]).flatMap((room): Act[] => [{ do: 'go', room, times: 1 }, { do: 'speak', times: 1 }]), ...this.queue]; this.next(); break;
      case 'eat': { const [x, , z] = toHouse(objectById('pet_bowls')!, [0, 0, 0.62]); this.walk({ x, z }, WALK * 1.4); break; }
      case 'sleep': { const [x, , z] = toHouse(objectById('pet_house')!, [0, 0, 1.0]); this.walk({ x, z }, WALK); break; }
      case 'fetch': case 'play': {
        const p = me ?? this, yaw = me?.yaw ?? this.yaw, room = roomAt(p.x, p.z);
        let ball = freeNear(p);
        for (let far = 4.5; far > 0.8; far -= 0.3) { const q = { x: p.x + Math.sin(yaw) * far, z: p.z + Math.cos(yaw) * far }; if (isFree(q) && roomAt(q.x, q.z) === room) { ball = q; break; } }
        this.ball = { at: ball, held: false };
        this.walk(ball, RUN);
        break;
      }
      default: break; // done on the spot
    }
  }
  /** Reached the end of the path. */
  private arrive(t: Task) {
    const a = t.act, hold = (act: string, s: number) => { this.pose(act, s); t.stage = 9; t.until = this.now + s; };
    if (t.stage === 9) { if (this.now >= t.until) this.next(); return; }
    switch (a.do) {
      case 'come': case 'find': hold('sit', 3); break;
      case 'greet': hold('greet', 4); break;
      case 'sit': hold('sit', this.queue.length ? 3 : 14); break;
      case 'stay': this.staysUntil = this.now + 120; hold('sit', this.queue.length ? 3 : 1); break;
      case 'go': hold('idle', 1.2); break;
      case 'dance': case 'speak': hold(a.do, 3 * a.times); break;
      case 'sleep': hold('sleep', this.queue.length ? 5 : 90); break;
      case 'eat': hold('eat', 6); this.world.feed(); break;
      case 'fetch': case 'play':
        if (t.stage === 0 && this.ball) { this.ball.held = true; t.stage = 1; const p = this.who(t.from) ?? this.nearest(); if (p) this.walk(this.before(p), RUN * 0.8); } // off back with it
        else { if (this.ball) { this.ball.held = false; this.ball.at = { x: this.x + Math.sin(this.yaw) * 0.45, z: this.z + Math.cos(this.yaw) * 0.45 }; } this.world.played(); hold('play', 3); }
        break;
      default: this.next();
    }
  }

  /** Left alone, it picks something small to do every now and then. */
  private free() {
    const people = this.world.people(), n = this.world.needs(), near = this.nearest(), sad = people.find((p) => p.low), eating = people.find((p) => p.busy === 'eat' || p.seat.startsWith('dining_chair'));
    const r = this.rnd(), room = roomAt(this.x, this.z);
    if (sad && r < 0.55) { this.walk(this.before(sad, 0.8), WALK); this.after = 'sit'; return; }
    if (eating && r < 0.5) { this.walk(this.before(eating, 0.9), WALK); this.after = 'beg'; return; }
    if (n.food < 35 && r < 0.4) { this.obey([{ do: 'eat', times: 1 }], ''); return; }
    const whom = people[Math.floor(this.rnd() * people.length)];
    if (whom && near && n.play > 40 && r < 0.6 && roomAt(whom.x, whom.z) !== room) { this.walk(this.before(whom, 1.5), WALK); this.after = r < 0.45 ? 'sit' : 'sleep'; return; }
    if (r < 0.8) { // a stroll through the same room
      for (let i = 0; i < 12; i++) { const a = this.rnd() * 6.283, d = 1 + this.rnd() * 3.5, q = { x: this.x + Math.sin(a) * d, z: this.z + Math.cos(a) * d }; if (isFree(q) && roomAt(q.x, q.z) === room) { this.walk(q, WALK * 0.8); break; } }
      this.after = this.rnd() < 0.5 ? 'sit' : 'idle'; return;
    }
    this.pose(r < 0.9 ? 'sleep' : 'sit', 16 + this.rnd() * 20);
  }
  private after = 'idle';

  tick(dt: number) {
    this.now += dt;
    const leader = this.follows ? this.who(this.follows) : undefined;
    if (this.follows && !leader) this.follows = '';
    if (leader && !this.task && this.now >= this.replanAt) {
      const far = this.to(leader);
      if (far > 1.9 || (this.path.length && far > 1.2)) this.walk(this.before(leader, 1.05), far > 3.5 ? RUN : WALK * 1.7);
      else if (!this.path.length) { this.act = 'idle'; this.speed = 0; this.replanAt = this.now + 0.3; }
    }
    if (this.path.length) this.move(dt);
    else if (this.task) this.arrive(this.task);
    else if (this.after !== 'idle' && this.act === 'walk') { this.pose(this.after, 12 + this.rnd() * 14); this.after = 'idle'; }
    else if (this.act === 'walk') { this.act = 'idle'; this.speed = 0; }
    else if (!leader && this.now >= this.thinkAt && this.now >= this.staysUntil) { this.thinkAt = this.now + 6 + this.rnd() * 10; this.act = 'idle'; this.free(); }
    // Look at whoever is near while sitting or greeting.
    const near = this.path.length ? undefined : this.nearest();
    if (near && ['sit', 'greet', 'beg', 'confused', 'speak'].includes(this.act) && this.to(near) < 4) this.turn(Math.atan2(near.x - this.x, near.z - this.z), dt * 0.6);
    if (this.ball?.held) this.ball.at = { x: this.x + Math.sin(this.yaw) * 0.42, z: this.z + Math.cos(this.yaw) * 0.42 };
  }
  private turn(to: number, dt: number): number {
    const off = Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw));
    this.yaw += Math.sign(off) * Math.min(Math.abs(off), TURN * dt);
    return Math.abs(off);
  }
  private move(dt: number) {
    const goal = this.path[0]!, dx = goal.x - this.x, dz = goal.z - this.z, far = Math.hypot(dx, dz);
    if (far > 20 && sameFlight(this, goal)) { this.x = goal.x; this.z = goal.z; this.path.shift(); return; } // the other level
    if (far < 0.06) { this.path.shift(); if (!this.path.length) this.speed = 0; return; }
    const off = this.turn(Math.atan2(dx, dz), dt), last = this.path.length === 1 ? Math.min(1, 0.35 + far) : 1, step = Math.min(far, this.pace * last * Math.max(0.15, Math.cos(Math.min(off, 1.5))) * dt);
    this.x += (dx / far) * step; this.z += (dz / far) * step;
    this.speed = dt > 0 ? step / dt : 0; this.act = 'walk';
  }
}
