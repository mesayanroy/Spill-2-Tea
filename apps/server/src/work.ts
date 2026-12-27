import { ACT_TIME, EXAM, EXAM_NEEDS, FLIGHT, FLIGHT_PAY, OUT_JOBS, PILOT_ACTS, STOP, YAW, atCounter, cityPlan, flightsFrom, isCity, nearKind, round, stopPay, type CityId, type OutJobId, type Shift } from '@s2t/shared/city';
import type { WishOf } from '@s2t/shared';
import { randomUUID } from 'node:crypto';
import type { Player } from './HomeRoom';
import { Refused } from './life';
import type { Outside } from './outside';

/** The right answers for whoever wants to fly. They never leave the server. */
const RIGHT = [0, 1, 2, 0, 1];
/** A round that takes longer than this has been given up. */
const LONGEST = 40 * 60_000;

/** Jobs out in the city. Stops, times and pay are made up here; a browser only says "I am there" or "now". */
export class Work {
  private on = new Map<string, Shift>(); private busy = new Set<string>(); /** Where each of them began. */ private from = new Map<string, { x: number; z: number }>();
  constructor(private out: Outside) {}
  shiftOf = (me: string): Shift | undefined => this.on.get(me);
  private show(me: string) { const p = this.out.house.state().players.get(me), s = this.on.get(me); if (p) p.shift = s ? JSON.stringify(s) : ''; }

  async apply(me: string, m: WishOf<'apply_job'>) {
    if (m.job === 'pilot') { const right = EXAM.filter((_, i) => m.answers[i] === RIGHT[i]).length; if (right < EXAM_NEEDS) { this.out.house.send(me, 'exam', { right, of: EXAM.length }); return; } }
    await this.out.house.life().means.hire(this.out.house.id(), me, m.job, OUT_JOBS[m.job].name); await this.out.house.tellAll();
  }
  async start(me: string, p: Player, m: WishOf<'start_shift'>) {
    const city = p.zone as CityId, plan = this.out.plan(p), at = { x: p.cx, z: p.cz }, j = OUT_JOBS[m.job], here = () => (j.at === 'airport' ? atCounter(city, 'tickets', at) : !!nearKind(plan, at, j.at));
    this.out.idle(me, p); if (this.on.has(me) || this.busy.has(me)) throw new Refused('one_shift'); if (!here()) throw new Refused('go_to_work');
    this.busy.add(me);
    try {
      const may = await this.out.house.life().means.mayWork(me, m.job, this.out.house.state().tz); if (may !== 'ok') throw new Refused(may);
      this.out.idle(me, p); if (p.zone !== city) throw new Refused('gone');
      const s: Shift = { id: randomUUID(), job: m.job, by: me, city, stops: [], i: 0, pay: 0, car: '', began: Date.now() };
      if (m.job === 'pilot') { if (!m.to || !isCity(m.to) || !flightsFrom(city).includes(m.to)) throw new Refused('no_such_ticket'); s.acts = []; this.on.set(me, s); try { this.out.takeOff(me, p, m.to); } catch (e) { this.on.delete(me); throw e; } this.show(me); return; }
      s.stops = round(plan, m.job, at, Math.random); if (!s.stops.length) throw new Refused('try_again');
      if (j.lent && j.at !== 'airport') { const u = nearKind(plan, at, j.at)!, yaw = YAW[u.front], far = m.job === 'bus' ? 9 : 4.5; s.car = this.out.garage.lend(`lent-${s.id}`, j.lent, city, plan, { x: u.door.x + Math.sin(yaw) * far, z: u.door.z + Math.cos(yaw) * far, yaw: yaw + Math.PI / 2 }, me); }
      this.from.set(me, at); this.on.set(me, s); this.show(me);
    } finally { this.busy.delete(me); }
  }
  /** At a stop, standing still: what there is to do is done, and it is paid. */
  async next(me: string, p: Player, m: WishOf<'next_stop'>) {
    const s = this.on.get(me), stop = s?.stops[s.i]; if (!s || !stop || s.acts) throw new Refused('no_shift');
    if (p.zone !== s.city || p.cy > 3 || Math.hypot(p.cx - stop.x, p.cz - stop.z) > STOP.reach) throw new Refused('too_far');
    const ride = this.out.garage.carOf(p); if (ride && Math.abs(ride.car.speed) > STOP.slow) throw new Refused('still_moving');
    if (s.car && ride?.id !== s.car && s.job !== 'courier') throw new Refused('in_your_car');
    let right = true; if (stop.ask) { if (m.answer === undefined) throw new Refused('say_something'); right = stop.ask.answers[m.answer] === cityPlan(s.city).marks.find((k) => k.name === stop.name)?.line; }
    const from = s.i ? s.stops[s.i - 1]! : this.from.get(me) ?? stop, pay = stopPay(s.job, Math.hypot(stop.x - from.x, stop.z - from.z), right); s.pay += pay; s.i++; this.show(me);
    this.out.house.send(me, 'stop_done', { name: stop.name, pay, right, line: stop.ask && !right ? stop.ask.answers.find((a) => a === cityPlan(s.city).marks.find((k) => k.name === stop.name)?.line) : '' });
    if (s.i >= s.stops.length) await this.end(me, true);
  }
  /** The pilot does something. It counts within a few seconds of its moment. */
  act(me: string, n: number, since: number | null) {
    const s = this.on.get(me), a = PILOT_ACTS[n]; if (!s?.acts || !a || since === null || s.acts.includes(n)) return;
    if (since < a.at - ACT_TIME.early || since > a.at + ACT_TIME.late) { this.out.house.send(me, 'sorry', 'not_now_captain'); return; }
    s.acts.push(n); this.show(me);
  }
  /** The plane is at the gate. Whoever skipped the flight has flown only as much of it as they did. */
  async landed(me: string) { const s = this.on.get(me); if (!s?.acts) return; s.pay = Math.round((FLIGHT_PAY + s.acts.length * OUT_JOBS.pilot.stop) * (s.acts.length ? 1 : 0.4)); await this.end(me, s.acts.length >= 3); }
  /** Ends a shift. What was earned until then is paid. */
  async end(me: string, whole: boolean) {
    const s = this.on.get(me); if (!s) return; this.on.delete(me); this.show(me); if (s.car) this.out.garage.takeBack(s.car);
    const pay = await this.out.house.life().means.paid(this.out.house.id(), me, { id: s.id, job: s.job, name: OUT_JOBS[s.job].name, pay: s.pay, whole });
    this.out.house.send(me, 'shift_done', { job: s.job, pay, whole }); await this.out.house.tellAll();
  }
  giveUp(me: string) { const s = this.on.get(me); if (s && !(s.acts && this.out.flying(me))) this.end(me, false).catch((e: Error) => { console.error('a shift could not be ended:', e.message); }); }
  tick(now: number) { for (const [me, s] of this.on) if (now - s.began > LONGEST) this.giveUp(me); }
}
export const FLIGHT_SECONDS = FLIGHT.end; export type { OutJobId };
