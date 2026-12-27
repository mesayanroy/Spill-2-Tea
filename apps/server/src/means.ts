import { FUNDS, FIXED, SAVE, fixedOf, fixedWorth, fundOf, houseDay, nextPrice, type BankView, type FixedId, type FundId, type LifeView, type Pot } from '@s2t/shared';
import { SHIFTS_PER_DAY, TASKS_OUT, advance, finished, freeSlot, modelOf, taskById, type CityId, type Deed, type Flat, type ModelId, type OutJobId, type TaskSeen } from '@s2t/shared/city';
import { createHmac } from 'node:crypto';
import type { Db, Sql } from './db';
import { Refused, type Home, type Life } from './life';

const HOUR = 3600_000, DAY = 24 * HOUR;
const refuse = (why: string): never => { throw new Refused(why); };
/** A vehicle as the books have it. It stands in a place of the garage or somewhere in a city. */
export type Kept = { id: string; owner: string; model: ModelId; paint: number; slot: number | null; place: { city: CityId; x: number; z: number; yaw: number } | null };

/** What the two own and earn beyond the house: savings, tasks, vehicles, jobs, rents, and what they are told about it. Coins move through `Life.book` alone. */
export class Means {
  constructor(private db: Db, private life: Life, private now: () => number) {}

  // ---- Being told -----------------------------------------------------------------------------------------------

  /** Writes a notice, once for each key. Without a member it is for both. */
  async tell(sql: Sql, h: Home, member: string | null, kind: string, text: string, key: string): Promise<void> {
    for (const m of h.members) if (!member || m.id === member) await sql('insert into notices (home_id, member_id, kind, text, key, at) values ($1,$2,$3,$4,$5,$6) on conflict (member_id, key) do nothing', [h.id, m.id, kind, text.slice(0, 300), key, new Date(this.now())]);
  }
  note(home: string, member: string | null, kind: string, text: string, key: string): Promise<void> { return this.life.change(home, (sql, h) => this.tell(sql, h, member, kind, text, key)); }
  async seen(member: string): Promise<void> { await this.db.sql('update notices set seen_at = $2 where member_id = $1 and seen_at is null', [member, new Date(this.now())]); }

  // ---- The bank -------------------------------------------------------------------------------------------------

  private market: { seed: string; began: number; prices: Record<FundId, number[]> } | null = null;
  /** Prices for every hour since the market opened. They follow from a secret, so that nobody can know the next one. */
  private async prices(sql: Sql): Promise<Record<FundId, number[]>> {
    if (!this.market) { const [m] = await sql<{ seed: string; began: Date }>('select seed, began from private.market'); this.market = { seed: m!.seed, began: m!.began.getTime(), prices: { steady: [100], balanced: [100], growth: [100] } }; }
    const { seed, began, prices } = this.market, hours = Math.max(0, Math.floor((this.now() - began) / HOUR));
    for (const f of FUNDS) { const p = prices[f.id]; for (let h = p.length; h <= hours; h++) p.push(nextPrice(p[h - 1]!, f.id, h, createHmac('sha256', seed).update(`${f.id}:${h}`).digest().readUInt32BE(0) / 2 ** 32)); }
    return Object.fromEntries(FUNDS.map((f) => [f.id, prices[f.id].slice(0, hours + 1)])) as Record<FundId, number[]>;
  }
  private async pots(sql: Sql, member: string): Promise<Pot[]> {
    const rows = await sql<{ id: string; kind: 'fixed' | 'fund'; plan: string; amount: number; units: number; at: Date }>('select id, kind, plan, amount, units, at from deposits where owner_id = $1 and closed_at is null order by at', [member]); if (!rows.length) return [];
    const prices = await this.prices(sql), now = this.now();
    return rows.map((r) => ({ id: r.id, kind: r.kind, plan: r.plan, amount: r.amount, at: r.at.getTime(), worth: r.kind === 'fixed' ? fixedWorth(r.amount, r.plan as FixedId, r.at.getTime(), now) : Math.floor(r.units * prices[r.plan as FundId].at(-1)! + 1e-6), due: r.kind === 'fixed' ? r.at.getTime() + fixedOf(r.plan)!.days * DAY : null }));
  }
  private async hasAccount(sql: Sql, member: string): Promise<boolean> { return (await sql('select 1 from bank_accounts where member_id = $1', [member])).length > 0; }
  openAccount(home: string, member: string): Promise<void> {
    return this.life.change(home, async (sql, h) => {
      const got = await sql('insert into bank_accounts (member_id, home_id, at) values ($1,$2,$3) on conflict do nothing returning member_id', [this.life.who(h, member).id, h.id, new Date(this.now())]);
      if (got.length) await this.tell(sql, h, member, 'bank', 'Your bank account is open. From now on the bank is in your phone too.', 'account');
    });
  }
  /** Puts coins away. False when this very deposit was made before. */
  save(home: string, member: string, kind: 'fixed' | 'fund', plan: string, coins: number, key: string): Promise<boolean> {
    return this.life.change(home, async (sql, h) => {
      const m = this.life.who(h, member); if (!(kind === 'fixed' ? fixedOf(plan) : fundOf(plan))) refuse('no_such_plan');
      if (!(await this.hasAccount(sql, member))) refuse('no_account');
      if (coins < SAVE.least) refuse('save_more');
      const [had] = await sql<{ n: number; s: number }>('select count(*)::int as n, coalesce(sum(amount), 0)::int as s from deposits where owner_id = $1 and closed_at is null', [member]);
      if ((await sql('select 1 from deposits where owner_id = $1 and key = $2', [member, key])).length) return false;
      if (had!.n >= SAVE.pots || had!.s + coins > SAVE.most) refuse('bank_full');
      const name = kind === 'fixed' ? 'fixed deposit' : fundOf(plan)!.name; if (!(await this.life.book(sql, h, m, -coins, name, `save:${key}`))) return false;
      const units = kind === 'fund' ? coins / (await this.prices(sql))[plan as FundId].at(-1)! : 0;
      await sql('insert into deposits (home_id, owner_id, kind, plan, amount, units, key, at) values ($1,$2,$3,$4,$5,$6,$7,$8)', [h.id, member, kind, plan, coins, units, key, new Date(this.now())]);
      await this.did(sql, h, { kind: kind === 'fixed' ? 'fix' : 'fund', what: plan });
      return true;
    });
  }
  /** Takes everything out of one pot. What it is worth is worked out here and now. */
  takeOut(home: string, member: string, pot: string): Promise<{ paid: number; amount: number }> {
    return this.life.change(home, async (sql, h) => {
      const p = (await this.pots(sql, member)).find((q) => q.id === pot); if (!p) return refuse('gone');
      await sql('update deposits set closed_at = $2, paid = $3 where id = $1', [pot, new Date(this.now()), p.worth]);
      if (p.worth > 0) await this.life.book(sql, h, this.life.who(h, member), p.worth, p.kind === 'fixed' ? 'fixed deposit back' : `${fundOf(p.plan)!.name} back`, `out:${pot}`);
      if (p.kind === 'fixed' && this.now() >= p.due!) await this.did(sql, h, { kind: 'matured', what: p.plan });
      return { paid: p.worth, amount: p.amount };
    });
  }

  // ---- Tasks ----------------------------------------------------------------------------------------------------

  /** Something was done. Every open task looks whether it was meant, and pays both of them when its last step is taken. */
  async did(sql: Sql, h: Home, deed: Deed): Promise<void> {
    if (!TASKS_OUT.some((t) => t.steps.some((s) => s.kind === deed.kind))) return;
    const had = new Map((await sql<{ task: string; seen: number[]; done: boolean }>('select task, seen, done_at is not null as done from task_progress where home_id = $1', [h.id])).map((r) => [r.task, r]));
    for (const t of TASKS_OUT) {
      const was = had.get(t.id); if (was?.done) continue;
      const seen = advance(t, was?.seen ?? [], deed); if (!seen) continue;
      const done = finished(t, seen); await sql('insert into task_progress (home_id, task, seen, done_at) values ($1,$2,$3,$4) on conflict (home_id, task) do update set seen = excluded.seen, done_at = excluded.done_at', [h.id, t.id, JSON.stringify(seen), done ? new Date(this.now()) : null]);
      if (done) { for (const m of h.members) await this.life.book(sql, h, m, t.pay, `task: ${t.title}`, `task:${t.id}`); await this.tell(sql, h, null, 'task', `Task done: ${t.title}. ${t.pay} coins${h.members.length > 1 ? ' for each of you' : ''}.`, `task:${t.id}`); }
      else if (t.steps.length > 1) { const k = t.steps.findIndex((s, i) => (seen[i] ?? 0) >= (s.times ?? 1) && (was?.seen[i] ?? 0) < (s.times ?? 1)); if (k >= 0) await this.tell(sql, h, null, 'step', `${t.title}: ${seen.filter((n, i) => n >= (t.steps[i]!.times ?? 1)).length} of ${t.steps.length} done.`, `step:${t.id}:${k}`); }
    }
  }
  deed(home: string, deed: Deed): Promise<void> { return this.life.change(home, (sql, h) => this.did(sql, h, deed)); }

  // ---- Vehicles -------------------------------------------------------------------------------------------------

  async vehicles(home: string): Promise<Kept[]> { return this.db.sql<Kept>('select id, owner_id as owner, model, paint, slot, place from vehicles where home_id = $1 order by at', [home]); }
  buyRide(home: string, member: string, model: ModelId, paint: number, place: Kept['place'], key: string): Promise<Kept | null> {
    return this.life.change(home, async (sql, h) => {
      const m = modelOf(model); if (!m.price) refuse('not_sold_here');
      const all = await sql<{ model: ModelId; slot: number | null }>('select model, slot from vehicles where home_id = $1', [home]), size = all.filter((v) => modelOf(v.model).small === m.small).length;
      if (size >= (m.small ? 4 : 6)) refuse('garage_full');
      const me = this.life.who(h, member); if (!(await this.life.book(sql, h, me, -m.price, `bought ${m.name.toLowerCase()}`, `ride:${key}`))) return null;
      const slot = place ? null : freeSlot(model, all.map((v) => v.slot)); if (!place && slot === null) refuse('garage_full');
      const [v] = await sql<{ id: string }>('insert into vehicles (home_id, owner_id, model, paint, price, slot, place, at) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id', [home, member, model, paint, m.price, slot, place ? JSON.stringify(place) : null, new Date(this.now())]);
      await this.did(sql, h, { kind: 'vehicle', what: model }); const you = h.members.find((q) => q.id !== member);
      if (you) await this.tell(sql, h, you.id, 'ride', `${me.name} has bought a ${m.name.toLowerCase()} for you two. You can drive it as well.`, `ride:${v!.id}`);
      return { id: v!.id, owner: member, model, paint, slot, place };
    });
  }
  async parked(home: string, id: string, at: { slot: number } | { place: NonNullable<Kept['place']> }): Promise<void> { await this.db.sql('update vehicles set slot = $3, place = $4 where id = $1 and home_id = $2', [id, home, 'slot' in at ? at.slot : null, 'slot' in at ? null : JSON.stringify(at.place)]); }

  // ---- Jobs -----------------------------------------------------------------------------------------------------

  hire(home: string, member: string, job: OutJobId, name: string): Promise<void> {
    return this.life.change(home, async (sql, h) => {
      const got = await sql('insert into jobs (home_id, member_id, job, at) values ($1,$2,$3,$4) on conflict do nothing returning job', [h.id, this.life.who(h, member).id, job, new Date(this.now())]);
      if (got.length) await this.tell(sql, h, member, 'job', `You got the job: ${name.toLowerCase()}. Start whenever you like.`, `job:${job}`);
    });
  }
  /** Whether somebody has this job, and may still work today. */
  async mayWork(member: string, job: OutJobId, tz: string): Promise<'ok' | 'no_job' | 'enough_shifts'> {
    const [r] = await this.db.sql<{ job: boolean; n: number }>('select exists(select 1 from jobs where member_id = $1 and job = $2) as job, (select count(*)::int from shifts where member_id = $1 and day = $3) as n', [member, job, houseDay(this.now(), tz)]);
    return !r!.job ? 'no_job' : r!.n >= SHIFTS_PER_DAY ? 'enough_shifts' : 'ok';
  }
  /** Pays a shift, once. `whole` when nothing of it was left out. */
  paid(home: string, member: string, s: { id: string; job: OutJobId; name: string; pay: number; whole: boolean }): Promise<number> {
    return this.life.change(home, async (sql, h) => {
      const day = houseDay(this.now(), h.tz), [n] = await sql<{ n: number }>('select count(*)::int as n from shifts where member_id = $1 and day = $2', [member, day]);
      if (n!.n >= SHIFTS_PER_DAY || s.pay <= 0) return 0;
      if (!(await sql('insert into shifts (id, home_id, member_id, job, day, pay, at) values ($1,$2,$3,$4,$5,$6,$7) on conflict do nothing returning id', [s.id, h.id, member, s.job, day, s.pay, new Date(this.now())])).length) return 0;
      await this.life.book(sql, h, this.life.who(h, member), s.pay, `work as ${s.name.toLowerCase()}`, `shift:${s.id}`);
      await this.tell(sql, h, member, 'pay', `${s.name}: the shift is done. ${s.pay} coins.`, `shift:${s.id}`);
      if (s.whole) await this.did(sql, h, { kind: 'shift', what: s.job });
      return s.pay;
    });
  }

  // ---- Flats ----------------------------------------------------------------------------------------------------

  /** Flats that are ours for now. */
  async rented(home: string): Promise<{ flat: string; until: number }[]> { return (await this.db.sql<{ flat: string; until: Date }>('select flat, until from rentals where home_id = $1 and until > $2', [home, new Date(this.now())])).map((r) => ({ flat: r.flat, until: r.until.getTime() })); }
  rent(home: string, member: string, flat: Flat, days: number, key: string): Promise<boolean> {
    return this.life.change(home, async (sql, h) => {
      if (!flat.rent) return refuse('not_to_let');
      if ((await sql('select 1 from flats where home_id = $1 and flat = $2', [home, flat.id])).length) refuse('own_flat');
      if (flat.beside && !(await this.agreed(sql, home, flat.id))) refuse('ask_first');
      const now = this.now(), [had] = await sql<{ until: Date }>('select until from rentals where home_id = $1 and flat = $2', [home, flat.id]), from = Math.max(now, had?.until.getTime() ?? 0), until = from + days * DAY; if (until > now + 30 * DAY) refuse('rent_enough');
      if (!(await this.life.book(sql, h, this.life.who(h, member), -flat.rent * days, `rent for ${flat.name}`, `rent:${key}`))) return false;
      await sql('insert into rentals (home_id, owner_id, flat, until, at) values ($1,$2,$3,$4,$5) on conflict (home_id, flat) do update set until = excluded.until, owner_id = excluded.owner_id', [home, member, flat.id, new Date(until), new Date(now)]);
      await this.tell(sql, h, null, 'home', `${flat.name} is yours for ${days === 1 ? 'one day' : `${days} days`}${from > now ? ' more' : ''}. You both have the key.`, `rent:${key}`);
      await this.did(sql, h, { kind: 'home', what: flat.id });
      return true;
    });
  }
  async agreed(sql: Sql, home: string, flat: string): Promise<boolean> { return (await sql('select 1 from applications where home_id = $1 and flat = $2 and yes', [home, flat])).length > 0; }
  /** Asks the owner. The answer comes after a while, as a notice. */
  askOwner(home: string, member: string, flat: Flat, after: number): Promise<void> {
    return this.life.change(home, async (sql, h) => {
      const got = await sql('insert into applications (home_id, by_id, flat, answer_at) values ($1,$2,$3,$4) on conflict do nothing returning flat', [home, this.life.who(h, member).id, flat.id, new Date(this.now() + after)]); if (!got.length) refuse('asked_already');
      await this.tell(sql, h, null, 'home', `The owner of ${flat.name} has your letter. The answer comes in a minute or two.`, `asked:${flat.id}`);
    });
  }

  /** What time brings: answers, deposits that have grown, rents that end. True when it changed which flats are ours. */
  tick(home: string, nameOf: (flat: string) => string): Promise<boolean> {
    return this.life.change(home, async (sql, h) => {
      const now = new Date(this.now()); let moved = false;
      for (const a of await sql<{ flat: string }>('update applications set yes = true where home_id = $1 and not yes and answer_at <= $2 returning flat', [home, now])) await this.tell(sql, h, null, 'home', `The owner of ${nameOf(a.flat)} says yes. You can rent it or buy it now.`, `yes:${a.flat}`);
      for (const r of await sql<{ flat: string; until: Date }>('select flat, until from rentals where home_id = $1 and until <= $2', [home, new Date(this.now() + 3 * HOUR)])) {
        if (r.until.getTime() <= this.now()) { await sql('delete from rentals where home_id = $1 and flat = $2', [home, r.flat]); await this.tell(sql, h, null, 'home', `The rent for ${nameOf(r.flat)} has run out. You can rent it again.`, `ended:${r.flat}:${r.until.getTime()}`); moved = true; }
        else await this.tell(sql, h, null, 'home', `The rent for ${nameOf(r.flat)} runs out in less than three hours.`, `ends:${r.flat}:${r.until.getTime()}`);
      }
      for (const f of FIXED) for (const d of await sql<{ id: string; owner_id: string; amount: number }>(`select id, owner_id, amount from deposits where home_id = $1 and kind = 'fixed' and plan = $2 and closed_at is null and at <= $3`, [home, f.id, new Date(this.now() - f.days * DAY)])) await this.tell(sql, h, d.owner_id, 'bank', `Your fixed deposit of ${d.amount} coins has run its time. ${d.amount + Math.round(d.amount * f.extra)} coins are ready for you.`, `due:${d.id}`);
      return moved;
    });
  }

  // ---- All of it for the screen ---------------------------------------------------------------------------------

  async view(sql: Sql, h: Home, member: string): Promise<Pick<LifeView, 'bank' | 'tasks' | 'outJobs' | 'shiftsToday' | 'asked' | 'notices' | 'alone'> & { rented: { flat: string; mine: boolean; until: number }[] }> {
    const prices = await this.prices(sql), funds: BankView['funds'] = FUNDS.map((f) => { const p = prices[f.id], past: number[] = []; for (let k = p.length - 1; k >= 0 && past.length < 43; k -= 4) past.unshift(Math.round(p[k]! * 100) / 100); return { id: f.id, price: Math.round(p.at(-1)! * 100) / 100, past }; });
    const tasks = await sql<TaskSeen>('select task as id, seen, done_at is not null as done from task_progress where home_id = $1', [h.id]);
    const jobs = await sql<{ job: OutJobId; shifts: number }>('select j.job, (select count(*)::int from shifts s where s.member_id = j.member_id and s.job = j.job) as shifts from jobs j where j.member_id = $1 order by j.at', [member]);
    const [today] = await sql<{ n: number }>('select count(*)::int as n from shifts where member_id = $1 and day = $2', [member, houseDay(this.now(), h.tz)]);
    const asked = await sql<{ flat: string; yes: boolean }>('select flat, yes from applications where home_id = $1', [h.id]);
    const notes = await sql<{ id: string; kind: string; text: string; at: Date; fresh: boolean }>('select id::text, kind, text, at, seen_at is null as fresh from notices where member_id = $1 order by id desc limit 24', [member]);
    const rented = await sql<{ flat: string; mine: boolean; until: Date }>('select flat, owner_id = $2 as mine, until from rentals where home_id = $1 and until > $3', [h.id, member, new Date(this.now())]);
    const [left] = await sql<{ n: number }>('select count(*)::int as n from home_members where home_id = $1 and member_id <> $2 and left_at is null', [h.id, member]);
    return { bank: { account: await this.hasAccount(sql, member), pots: await this.pots(sql, member), funds }, tasks: tasks.filter((t) => taskById(t.id)), outJobs: jobs, shiftsToday: today!.n, asked, notices: notes.map((n) => ({ id: Number(n.id), kind: n.kind, text: n.text, at: n.at.getTime(), fresh: n.fresh })), alone: !left!.n, rented: rented.map((r) => ({ flat: r.flat, mine: r.mine, until: r.until.getTime() })) };
  }
}
