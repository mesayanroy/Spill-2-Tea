import {
  CARE, COINS_START, DRIVE, PANTRY, PET_START, changePet, petThrough, DAILY_COST, NEEDS_START, PAID_SESSIONS_PER_DAY, PAIR_COINS_PER_DAY, TASKS_PER_SESSION,
  SIDE_BY_SIDE, TABLE_FOR_TWO, trustFor, bondGain, change, daysBetween, health, heartsFor, houseDay, itemById, PAINTINGS, levelFor, liveThrough, neglectBond, neglectCoins, neglectHearts,
  pairCoins, pay, promotion, reactionEffect, recipeById, withinDay,
  type CareId, type JobId, type LifeView, type Needs, type FloorSpot, type NeedsChange, type PetCard, type ThingKind, type PetNeeds, type Reaction, type TaskView,
} from '@s2t/shared';
import { FACE_START, TAILOR, resolveLook, type Choice, type Garment, type Look, type WishOf } from '@s2t/shared';
import { TASKS, grade, shuffle, viewOf, workQuality } from '@s2t/shared/work';
import type { Db, Sql } from './db';
import { Means } from './means';

const H = 3600_000, DAY = 24 * H;
type MemberRow = { id: string; name: string; cared_at: Date; welcome: number; coins: number; hearts: number; costs_at: Date } & Needs;
export type Home = { id: string; tz: string; bond: number; trust: number; settledAt: number; members: MemberRow[] };
export class Refused extends Error {}
const refuse = (why: string): never => { throw new Refused(why); };

/** Everything the server alone decides: bond, hearts, coins, items, gifts, meals, work and health. */
export class Life {
  private queues = new Map<string, Promise<unknown>>();
  /** Savings, vehicles, jobs and all that is not the house itself. */
  readonly means: Means;
  constructor(private db: Db, private now: () => number = Date.now) { this.means = new Means(db, this, now); }

  /** One change at a time per home, each in one transaction. */
  change<T>(home: string, work: (sql: Sql, h: Home) => Promise<T>): Promise<T> {
    const run = (this.queues.get(home) ?? Promise.resolve()).catch(() => {}).then(() => this.db.tx(async (sql) => {
      await sql('select id from homes where id = $1 for update', [home]);
      const h = await this.settle(sql, home);
      return work(sql, h);
    }));
    this.queues.set(home, run);
    return run;
  }

  /** Brings bond, hearts and coins up to the present: neglect first, then the daily costs. */
  private async settle(sql: Sql, id: string): Promise<Home> {
    const now = this.now();
    const [b] = await sql<{ bond: number; trust: number; settled_at: Date; time_zone: string }>('select b.bond, b.trust, b.settled_at, h.time_zone from bond_state b join homes h on h.id = b.home_id where h.id = $1', [id]);
    if (!b) return refuse('no_home');
    const members = await sql<MemberRow>(`select p.id, p.name, m.cared_at, m.welcome, w.coins, w.hearts, w.costs_at, s.energy, s.food, s.hygiene, s.fitness, s.mood
      from home_members m join profiles p on p.id = m.member_id join wallets w on w.member_id = p.id join health_state s on s.member_id = p.id where m.home_id = $1 order by m.seat`, [id]);
    const h: Home = { id, tz: b.time_zone, bond: b.bond, trust: b.trust, settledAt: b.settled_at.getTime(), members };
    const [from, to] = [h.settledAt / H, now / H];
    const couple = members.length === 2;
    if (couple) h.bond = neglectBond(h.bond, Math.min(...members.map((m) => m.cared_at.getTime())) / H, from, to);
    for (const m of members) {
      const care = m.cared_at.getTime();
      if (couple) m.hearts = neglectHearts(m.hearts, care / H, from, to);
      const days = daysBetween(m.costs_at.getTime(), now, h.tz);
      for (let i = Math.max(1, days - 400); i <= days; i++) {
        const end = now - (days - i) * DAY, day = houseDay(end, h.tz);
        const lost = couple ? m.coins - Math.round(neglectCoins(m.coins, care / H, end / H - 24, end / H)) : 0;
        if (lost > 0) await this.book(sql, h, m, -lost, 'neglect', `neglect:${day}`, day);
        const cost = Math.min(m.coins, DAILY_COST);
        if (cost > 0) await this.book(sql, h, m, -cost, 'home', `home:${day}`, day);
      }
      await sql('update wallets set hearts = $2, costs_at = case when $3 then $4 else costs_at end where member_id = $1', [m.id, m.hearts, days > 0, new Date(now)]);
    }
    await this.saveBond(sql, h);
    return h;
  }
  private async saveBond(sql: Sql, h: Home) {
    h.bond = Math.min(100, Math.max(0, h.bond));
    await sql('update bond_state set bond = $2, settled_at = $3, trust = $4 where home_id = $1', [h.id, h.bond, new Date(this.now()), h.trust]);
  }
  /** The only place where coins move. The same key can never be booked twice. */
  async book(sql: Sql, h: Home, m: MemberRow, amount: number, why: string, key: string, day = houseDay(this.now(), h.tz)): Promise<boolean> {
    if (m.coins + amount < 0) refuse('not_enough_coins');
    const added = await sql('insert into ledger (home_id, member_id, amount, why, key, day, at) values ($1,$2,$3,$4,$5,$6,$7) on conflict (member_id, key) do nothing returning id',
      [h.id, m.id, amount, why, key, day, new Date(this.now())]);
    if (!added.length) return false;
    m.coins += amount;
    await sql('update wallets set coins = coins + $2 where member_id = $1', [m.id, amount]);
    return true;
  }
  who = (h: Home, id: string): MemberRow => h.members.find((m) => m.id === id) ?? refuse('not_a_member');
  private other = (h: Home, id: string): MemberRow => h.members.find((m) => m.id !== id) ?? refuse('no_partner_yet');
  private async saveNeeds(sql: Sql, m: MemberRow, d: NeedsChange) {
    const n = change(m, d);
    Object.assign(m, n);
    await sql('update health_state set energy=$2, food=$3, hygiene=$4, fitness=$5, mood=$6 where member_id=$1', [m.id, n.energy, n.food, n.hygiene, n.fitness, n.mood]);
  }

  /** Counts one caring act. Paired acts count for both. */
  private async careFor(sql: Sql, h: Home, care: CareId, actor: string, o: { together: boolean; key: string }): Promise<string> {
    const { base, paired } = CARE[care] as { base: number; paired?: boolean }, now = this.now(), day = houseDay(now, h.tz), self = care === 'train';
    const me = this.who(h, actor), you = this.other(h, actor), actors = paired ? [me, you] : [me];
    const [seen] = await sql<{ again: number; today: number; trusted: number }>(`select
      (select count(*)::int from care_events where home_id = $1 and care = $2 and at > $3 and (paired or actor_id = $4)) as again,
      (select coalesce(sum(gain), 0)::float8 from care_events where home_id = $1 and day = $5) as today,
      (select coalesce(sum(trust), 0)::int from care_events where home_id = $1 and day = $5) as trusted`, [h.id, care, new Date(now - DAY), actor, day]);
    let gain = bondGain({ base, together: o.together, repeats: seen!.again, receiverMood: paired ? (me.mood + you.mood) / 2 : self ? me.mood : you.mood, bond: h.bond });
    if (!self && actors.some((a) => a.welcome > 0)) gain *= 2;
    gain = withinDay(gain, seen!.today);
    const trust = trustFor(base, seen!.trusted);
    h.bond += gain; h.trust += trust;
    await this.saveBond(sql, h);
    for (const a of actors) {
      if (!self) { a.welcome = Math.max(0, a.welcome - 1); a.cared_at = new Date(now); }
      a.hearts += heartsFor(base);
      await sql('update home_members set cared_at = $2, welcome = $3 where member_id = $1', [a.id, a.cared_at, a.welcome]);
      await sql('update wallets set hearts = $2 where member_id = $1', [a.id, a.hearts]);
      if (paired) {
        const [t] = await sql<{ n: number }>(`select coalesce(sum(amount), 0)::int as n from ledger where member_id = $1 and day = $2 and why = 'together'`, [a.id, day]);
        const coins = Math.min(pairCoins(base), PAIR_COINS_PER_DAY - t!.n);
        if (coins > 0) await this.book(sql, h, a, coins, 'together', `care:${o.key}`);
      }
    }
    const [e] = await sql<{ id: string }>('insert into care_events (home_id, actor_id, paired, care, gain, day, at, trust) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id', [h.id, actor, !!paired, care, gain, day, new Date(now), trust]);
    return e!.id;
  }

  care(home: string, care: CareId, actor: string, o: { together: boolean; key: string; needs?: NeedsChange }): Promise<void> {
    return this.change(home, async (sql, h) => {
      await this.careFor(sql, h, care, actor, o);
      const needs = o.needs && care === 'sport' && o.needs.fitness ? { ...o.needs, fitness: o.needs.fitness * SIDE_BY_SIDE } : o.needs;
      if (needs) for (const m of CARE[care] && 'paired' in CARE[care] ? h.members : [this.who(h, actor)]) await this.saveNeeds(sql, m, needs);
    });
  }
  /** Training or playing alone: good for one's own health, and a little for the two of them. */
  train(home: string, member: string, needs: NeedsChange): Promise<void> {
    return this.change(home, async (sql, h) => {
      await this.saveNeeds(sql, this.who(h, member), needs);
      if (h.members.length === 2) await this.careFor(sql, h, 'train', member, { together: true, key: '' });
    });
  }

  /** Called when someone walks in. Coming back after neglect began earns a warmer welcome. */
  arrive(home: string, member: string): Promise<void> {
    return this.change(home, async (sql, h) => {
      const m = this.who(h, member);
      if (h.members.length === 2 && this.now() - m.cared_at.getTime() > DAY && m.welcome === 0)
        await sql('update home_members set welcome = 3 where member_id = $1', [member]);
    });
  }
  /** Time passes for the people who are home, and for nobody else. */
  pass(home: string, online: string[], hours: number, resting: string[] = []): Promise<void> {
    return this.change(home, async (sql, h) => {
      for (const m of h.members.filter((x) => online.includes(x.id))) {
        Object.assign(m, liveThrough(m, hours, h.bond));
        await this.saveNeeds(sql, m, resting.includes(m.id) ? { energy: 600 * hours } : {}); // ten minutes in bed is a full night
      }
    });
  }

  /** Small private changes: a cup of tea alone, or saying honestly how the day was. */
  feel(home: string, member: string, d: NeedsChange, mood?: number): Promise<void> {
    return this.change(home, async (sql, h) => { const m = this.who(h, member); await this.saveNeeds(sql, m, mood === undefined ? d : { ...d, mood: mood - m.mood }); });
  }

  view(home: string, member: string): Promise<LifeView> {
    return this.change(home, async (sql, h) => {
      const me = this.who(h, member), you = h.members.find((m) => m.id !== member);
      const day = houseDay(this.now(), h.tz);
      const [work] = await sql<{ today: number; ever: number; job: string }>(`select (select count(*)::int from work_sessions where member_id = $1 and day = $2 and pay is not null) as today,
        (select count(*)::int from work_sessions where member_id = $1 and pay is not null) as ever, (select job from profiles where id = $1) as job`, [member, day]);
      const items = await sql<{ id: string; item: string; state: 'stored' | 'wrapped' | 'placed' }>('select id, item, state from owned_items where owner_id = $1 order by at', [member]);
      const [p] = await sql<{ meals: number }>('select meals from pantry where home_id = $1', [home]);
      const last = await sql<{ amount: number; why: string; at: Date }>('select amount, why, at from ledger where member_id = $1 order by id desc limit 12', [member]);
      const flats = await sql<{ flat: string; mine: boolean }>('select flat, owner_id = $2 as mine from flats where home_id = $1 order by at', [home, member]), tickets = await sql<LifeView['tickets'][number]>('select id, from_city as "from", to_city as "to", kind as by from tickets where owner_id = $1 and used_at is null order by at', [member]);
      const { rented, ...means } = await this.means.view(sql, h, member);
      const combined = h.members.reduce((s, m) => s + m.hearts, 0), needs = ({ energy, food, hygiene, fitness, mood }: Needs): Needs => ({ energy, food, hygiene, fitness, mood });
      return {
        bond: h.bond, trust: h.trust, level: levelFor(combined), combined: Math.floor(combined), coins: me.coins, hearts: Math.floor(me.hearts), needs: needs(me), health: health(me), welcome: me.welcome,
        partner: you ? { hearts: Math.floor(you.hearts), mood: you.mood, health: health(you) } : null,
        work: { job: work!.job as JobId, today: work!.today, left: Math.max(0, PAID_SESSIONS_PER_DAY - work!.today), sessions: work!.ever }, items, pantry: p?.meals ?? 0, ...(await this.closet(sql, member)),
        ...means, flats: [...flats, ...rented], tickets, ledger: last.map((l) => ({ amount: l.amount, why: l.why, at: l.at.getTime() })),
      };
    });
  }

  /** Returns the id of something that went straight to its place outside, instead of to the shelves. */
  buy(home: string, member: string, itemId: string, key: string): Promise<string | null> {
    const item = itemById(itemId);
    if (!item?.price) return Promise.reject(new Refused('no_such_item'));
    return this.change(home, async (sql, h) => {
      const parks = item.stands === 'drive';
      if (parks && (await sql('select 1 from owned_items where home_id = $1 and item = $2', [home, item.id])).length) refuse('one_car');
      if (!(await this.book(sql, h, this.who(h, member), -item.price, `bought ${item.name}`, `buy:${key}`))) return null;
      const [o] = await sql<{ id: string }>('insert into owned_items (home_id, owner_id, item, state, place, spot) values ($1, $2, $3, $4, $5, $6) returning id', [home, member, item.id, parks ? 'placed' : 'stored', parks ? 'floor' : null, parks ? JSON.stringify(DRIVE) : null]);
      return parks ? o!.id : null;
    });
  }

  // ---- Out in the city ------------------------------------------------------------------------------------------

  /** Pays for something that is used up on the spot. False when this very payment was made before. */
  charge(home: string, member: string, amount: number, why: string, key: string): Promise<boolean> {
    return amount > 0 ? this.change(home, async (sql, h) => this.book(sql, h, this.who(h, member), -Math.round(amount), why, key)) : Promise.resolve(true);
  }
  /** What was paid for could not be had after all. */
  giveBack(home: string, member: string, amount: number, why: string, key: string): Promise<boolean> { return this.change(home, async (sql, h) => this.book(sql, h, this.who(h, member), Math.round(amount), why, `back:${key}`)); }
  async canPay(member: string, amount: number): Promise<boolean> { return ((await this.db.sql<{ coins: number }>('select coins from wallets where member_id = $1', [member]))[0]?.coins ?? 0) >= amount; }
  /** A flat belongs to whoever paid, and both have the key. */
  buyFlat(home: string, member: string, flat: { id: string; name: string; price: number; beside: boolean }, key: string): Promise<void> {
    return this.change(home, async (sql, h) => {
      if ((await sql('select 1 from flats where home_id = $1 and flat = $2', [home, flat.id])).length) refuse('own_flat');
      if (flat.beside && !(await this.means.agreed(sql, home, flat.id))) refuse('ask_first');
      if (!(await this.book(sql, h, this.who(h, member), -flat.price, `bought ${flat.name}`, `flat:${key}`))) return;
      await sql('insert into flats (home_id, owner_id, flat, price, at) values ($1,$2,$3,$4,$5)', [home, member, flat.id, flat.price, new Date(this.now())]);
      await sql('delete from rentals where home_id = $1 and flat = $2', [home, flat.id]); await this.means.did(sql, h, { kind: 'home', what: flat.id });
    });
  }
  /** Every flat they have the key of, bought or rented. */
  async flats(home: string): Promise<string[]> { return [...(await this.db.sql<{ flat: string }>('select flat from flats where home_id = $1', [home])), ...(await this.means.rented(home))].map((f) => f.flat); }
  /** One ticket for each name, all paid by the first. */
  buyTickets(home: string, member: string, t: { from: string; to: string; kind: 'flight' | 'coach'; price: number; line: string }, owners: string[], key: string): Promise<void> {
    return this.change(home, async (sql, h) => {
      const [n] = await sql<{ n: number }>('select count(*)::int as n from tickets where home_id = $1 and used_at is null', [home]);
      if (n!.n + owners.length > 12) refuse('enough_tickets');
      if (!(await this.book(sql, h, this.who(h, member), -t.price * owners.length, t.line, `ticket:${key}`))) return;
      for (const o of owners) await sql('insert into tickets (home_id, owner_id, from_city, to_city, kind, price, at) values ($1,$2,$3,$4,$5,$6,$7)', [home, this.who(h, o).id, t.from, t.to, t.kind, t.price, new Date(this.now())]);
    });
  }
  async tickets(member: string): Promise<{ id: string; from: string; to: string; kind: 'flight' | 'coach' }[]> { return this.db.sql('select id, from_city as "from", to_city as "to", kind from tickets where owner_id = $1 and used_at is null', [member]); }
  async useTicket(member: string, id: string): Promise<boolean> { return (await this.db.sql('update tickets set used_at = $3 where id = $1 and owner_id = $2 and used_at is null returning id', [id, member, new Date(this.now())])).length > 0; }
  /** From one purse into the other. */
  giveCoins(home: string, member: string, amount: number, key: string): Promise<boolean> {
    return this.change(home, async (sql, h) => {
      const me = this.who(h, member), you = this.other(h, member);
      if (!(await this.book(sql, h, me, -amount, `for ${you.name}`, `present:${key}`))) return false;
      await this.book(sql, h, you, amount, `from ${me.name}`, `present:${key}`);
      await this.careFor(sql, h, 'gift', member, { together: true, key: `present:${key}` });
      return true;
    });
  }

  wrap(home: string, member: string, owned: string, card: string): Promise<string> {
    return this.change(home, async (sql, h) => {
      const to = this.other(h, member);
      const got = await sql(`update owned_items set state = 'wrapped' where id = $1 and owner_id = $2 and state = 'stored' returning id`, [owned, member]);
      if (!got.length) refuse('not_yours');
      const [g] = await sql<{ id: string }>('insert into gifts (home_id, from_id, to_id, owned_id, card) values ($1,$2,$3,$4,$5) returning id', [home, member, to.id, owned, card]);
      return g!.id;
    });
  }
  /** Opening counts as the giver's caring act, and moves the thing to its new owner. */
  open(home: string, member: string, gift: string, together: boolean): Promise<{ gift: string; from: string; item: string; card: string }> {
    return this.change(home, async (sql, h) => {
      const [g] = await sql<{ from_id: string; owned_id: string; card: string }>(`update gifts set state = 'opened', opened_at = $3, place = null where id = $1 and to_id = $2 and state <> 'opened' returning from_id, owned_id, card`, [gift, member, new Date(this.now())]);
      if (!g) return refuse('not_for_you');
      const [o] = await sql<{ item: string }>(`update owned_items set owner_id = $2, state = 'stored' where id = $1 returning item`, [g.owned_id, member]);
      const care = await this.careFor(sql, h, 'gift', g.from_id, { together, key: `gift:${gift}` });
      await sql('update gifts set care_id = $2 where id = $1', [gift, care]);
      await this.saveNeeds(sql, this.who(h, member), { mood: 8 });
      return { gift, from: this.who(h, g.from_id).name, item: o!.item, card: g.card };
    });
  }
  /** One answer per gift or meal, from the person it was for. */
  react(home: string, member: string, kind: 'gift' | 'meal', id: string, r: Reaction): Promise<void> {
    return this.change(home, async (sql, h) => {
      const [e] = await sql<{ id: string; actor_id: string; gain: number; day: string }>(kind === 'gift'
        ? `select e.id, e.actor_id, e.gain, e.day::text from gifts g join care_events e on e.id = g.care_id where g.id = $1 and g.to_id = $2 and e.reaction is null`
        : `select e.id, e.actor_id, e.gain, e.day::text from meals m join care_events e on e.id = m.care_id where m.id = $1 and e.actor_id <> $2 and e.reaction is null`, [id, member]);
      if (!e) return refuse('already_answered');
      const d = reactionEffect(r, e.gain), [t] = await sql<{ n: number }>('select coalesce(sum(gain), 0)::float8 as n from care_events where home_id = $1 and day = $2', [home, e.day]);
      const more = d.bond > 0 ? withinDay(d.bond, t!.n) : 0, giver = this.who(h, e.actor_id);
      h.bond += d.bond > 0 ? more : d.bond;
      giver.hearts = Math.max(0, giver.hearts + d.hearts);
      await this.saveBond(sql, h);
      await sql('update care_events set reaction = $2, gain = gain + $3 where id = $1', [e.id, r, more]);
      await sql('update wallets set hearts = $2 where member_id = $1', [giver.id, giver.hearts]);
    });
  }

  startWork(home: string, member: string): Promise<{ session: string; job: JobId; tasks: TaskView[] }> {
    return this.change(home, async (sql, h) => {
      this.who(h, member);
      const day = houseDay(this.now(), h.tz);
      const [w] = await sql<{ n: number; job: JobId }>(`select (select count(*)::int from work_sessions where member_id = $1 and day = $2 and pay is not null) as n, (select job from profiles where id = $1) as job`, [member, day]);
      if (w!.n >= PAID_SESSIONS_PER_DAY) refuse('enough_work_today');
      const recent = (await sql<{ tasks: string[] }>('select tasks from work_sessions where member_id = $1 order by at desc limit 3', [member])).flatMap((r) => r.tasks);
      const all = shuffle(TASKS[w!.job]), chosen = [...all.filter((t) => !recent.includes(t.id)), ...all.filter((t) => recent.includes(t.id))].slice(0, TASKS_PER_SESSION);
      const [s] = await sql<{ id: string }>('insert into work_sessions (home_id, member_id, job, tasks, day, at) values ($1,$2,$3,$4,$5,$6) returning id', [home, member, w!.job, chosen.map((t) => t.id), day, new Date(this.now())]);
      return { session: s!.id, job: w!.job, tasks: chosen.map((t) => viewOf(t)) };
    });
  }
  /** Marks the answers and pays, once. */
  finishWork(home: string, member: string, session: string, answers: string[][], o: { together: boolean; tea: boolean }): Promise<{ pay: number; quality: number; notes: { title: string; score: number; why: string }[] }> {
    return this.change(home, async (sql, h) => {
      const [s] = await sql<{ job: JobId; tasks: string[]; day: string }>('select job, tasks, day::text from work_sessions where id = $1 and member_id = $2 and pay is null for update', [session, member]);
      if (!s) return refuse('no_such_session');
      const [n] = await sql<{ today: number; ever: number }>(`select count(*) filter (where day = $2)::int as today, count(*)::int as ever from work_sessions where member_id = $1 and pay is not null`, [member, s.day]);
      if (n!.today >= PAID_SESSIONS_PER_DAY) refuse('enough_work_today');
      const tasks = s.tasks.map((id) => TASKS[s.job].find((t) => t.id === id)!), scores = tasks.map((t, i) => grade(t, answers[i] ?? []));
      const quality = Math.min(1.5, workQuality(scores) + (o.tea ? 0.1 : 0));
      const coins = pay({ quality, bond: h.bond, promotion: promotion(n!.ever), teamwork: o.together });
      await sql('update work_sessions set quality = $2, pay = $3, ended_at = $4 where id = $1', [session, quality, coins, new Date(this.now())]);
      await this.book(sql, h, this.who(h, member), coins, 'work', `work:${session}`);
      return { pay: coins, quality, notes: tasks.map((t, i) => ({ title: t.title, score: scores[i]!, why: t.why })) };
    });
  }

  /** Pays for the ingredients and records the dish. Cooking together is a caring act for both. */
  cooked(home: string, recipeId: string, cooks: string[], quality: number, key: string): Promise<string> {
    const recipe = recipeById(recipeId);
    if (!recipe) return Promise.reject(new Refused('no_such_recipe'));
    return this.change(home, async (sql, h) => {
      const shelf = await sql('update pantry set meals = meals - 1 where home_id = $1 and meals > 0 returning meals', [home]);
      const me = this.who(h, cooks[0]!), cost = shelf.length ? 0 : Math.min(me.coins, recipe.ration); // nobody goes hungry for lack of coins
      if (cost > 0) await this.book(sql, h, me, -cost, 'ration', `ration:${key}`);
      const [m] = await sql<{ id: string }>('insert into meals (home_id, recipe, quality, cooks, at) values ($1,$2,$3,$4,$5) returning id', [home, recipe.id, Math.min(1.5, Math.max(0.5, quality)), cooks, new Date(this.now())]);
      if (cooks.length === 2) await this.careFor(sql, h, 'cook', cooks[0]!, { together: true, key: `cook:${key}` });
      return m!.id;
    });
  }
  eaten(home: string, meal: string, eaters: string[]): Promise<{ cooks: string[] }> {
    return this.change(home, async (sql, h) => {
      const [m] = await sql<{ recipe: string; quality: number; cooks: string[] }>(`update meals set state = 'eaten' where id = $1 and home_id = $2 and state = 'placed' returning recipe, quality, cooks`, [meal, home]);
      if (!m) return refuse('nothing_to_eat');
      const gives = recipeById(m.recipe)!.gives;
      const two = eaters.length === 2 ? TABLE_FOR_TWO : { energy: 0, mood: 0 };
      for (const id of eaters) await this.saveNeeds(sql, this.who(h, id), { ...gives, energy: (gives.energy ?? 0) + two.energy, mood: 3 + 4 * (m.quality - 0.5) + two.mood });
      if (eaters.length === 2) {
        const actor = m.cooks[0]!, care = await this.careFor(sql, h, 'eat', actor, { together: true, key: `eat:${meal}` });
        await sql('update meals set care_id = $2 where id = $1', [meal, care]);
      }
      return { cooks: m.cooks };
    });
  }
  /** Washing up is a chore for the partner when they ate from it too. */
  washed(home: string, member: string, meals: string[], together: boolean): Promise<void> {
    return this.change(home, async (sql, h) => {
      const done = await sql(`update meals set state = 'washed', place = null where id = any($1) and home_id = $2 and state = 'eaten' returning id`, [meals, home]);
      if (!done.length) refuse('nothing_to_wash');
      if (h.members.length === 2) await this.careFor(sql, h, 'chore', member, { together, key: `wash:${meals[0]}` });
    });
  }

  /** Fills the shelves in the store room, so that cooking costs nothing for a while. */
  stock(home: string, member: string, key: string): Promise<void> {
    return this.change(home, async (sql, h) => {
      const [p] = await sql<{ meals: number }>('select meals from pantry where home_id = $1', [home]);
      if ((p?.meals ?? 0) + PANTRY.meals > PANTRY.most) refuse('shelves_full');
      if (await this.book(sql, h, this.who(h, member), -PANTRY.price, 'ration', `stock:${key}`))
        await sql('insert into pantry (home_id, meals) values ($1, $2) on conflict (home_id) do update set meals = pantry.meals + excluded.meals', [home, PANTRY.meals]);
    });
  }
  /** A few words left somewhere. The first one of the day counts most, as with everything. */
  note(home: string, member: string, text: string, place: string, together: boolean): Promise<string> {
    return this.change(home, async (sql, h) => {
      const [open] = await sql<{ n: number }>('select count(*)::int as n from notes where home_id = $1 and place is not null', [home]);
      if (open!.n >= 24) refuse('enough_notes');
      const [n] = await sql<{ id: string }>('insert into notes (home_id, from_id, text, place, at) values ($1,$2,$3,$4,$5) returning id', [home, member, text, place, new Date(this.now())]);
      if (h.members.length === 2) await this.careFor(sql, h, 'note', member, { together, key: `note:${n!.id}` });
      return n!.id;
    });
  }
  /** Read by the one it was for, a note is kept in the box and leaves the wall. The writer may take it back. */
  readNote(home: string, member: string, id: string): Promise<{ from: string; mine: boolean; text: string; at: number }> {
    return this.change(home, async (sql, h) => {
      const [n] = await sql<{ from_id: string; text: string; at: Date }>('update notes set place = null, read_at = $3 where id = $1 and home_id = $2 returning from_id, text, at', [id, home, new Date(this.now())]);
      if (!n) return refuse('gone');
      const mine = n.from_id === member;
      if (mine) await sql('delete from notes where id = $1', [id]); else await this.saveNeeds(sql, this.who(h, member), { mood: 5 });
      return { from: this.who(h, n.from_id).name, mine, text: n.text, at: n.at.getTime() };
    });
  }
  /** A picture painted at the easel. It is theirs, like anything bought, and comes off the easel into their hands. */
  painted(home: string, member: string): Promise<{ id: string; item: string } | null> {
    return this.change(home, async (sql) => {
      const old = (await sql<{ item: string }>(`select item from owned_items where home_id = $1 and item like 'painting%'`, [home])).map((x) => x.item);
      if (old.length >= 24) return null; // the walls are full, painting stays a pleasure
      const n = (id: string) => old.filter((x) => x === id).length, item = [...PAINTINGS].sort((a, b) => n(a.id) - n(b.id))[0]!.id;
      const [o] = await sql<{ id: string }>(`insert into owned_items (home_id, owner_id, item, state) values ($1, $2, $3, 'placed') returning id`, [home, member, item]);
      return { id: o!.id, item };
    });
  }
  /** Takes something of one's own out of store, into the hands. */
  async fetch(home: string, member: string, owned: string): Promise<string> {
    const [o] = await this.db.sql<{ item: string }>(`update owned_items set state = 'placed', place = null, spot = null where id = $1 and home_id = $2 and owner_id = $3 and state = 'stored' returning item`, [owned, home, member]);
    return o ? o.item : refuse('not_yours');
  }
  /** Back into store, where it belongs to whoever owned it. */
  async store(home: string, owned: string) { await this.db.sql(`update owned_items set state = 'stored', place = null, spot = null where id = $1 and home_id = $2 and state = 'placed'`, [owned, home]); }
  async setDown(home: string, owned: string, spot: FloorSpot) { await this.db.sql(`update owned_items set place = 'floor', spot = $3 where id = $1 and home_id = $2 and state = 'placed'`, [owned, home, JSON.stringify(spot)]); }

  /** Their clothes, and what they last chose to wear. */
  private async closet(sql: Sql, member: string): Promise<{ garments: Garment[]; choice: Choice }> {
    const garments = await sql<Garment>('select g.id, g.name, g.region, g.base, g.second, g.pattern, p.name as by from garments g join profiles p on p.id = g.by_id where g.owner_id = $1 order by g.at', [member]);
    const [l] = await sql<{ avatar: string; choice: Choice | null }>('select p.avatar, l.choice from profiles p left join looks l on l.member_id = p.id where p.id = $1', [member]);
    return { garments, choice: { top: 'own', bottom: 'own', shoes: 'own', face: FACE_START, worn: [], ...l!.choice, avatar: l!.avatar } };
  }
  /** How somebody looks to both. Things given away since are quietly left out. */
  async look(member: string): Promise<{ avatar: string; look: Look }> {
    const { garments, choice } = await this.closet(this.db.sql, member), owned = await this.db.sql<{ id: string; item: string }>(`select id, item from owned_items where owner_id = $1 and state = 'stored'`, [member]);
    return { avatar: choice.avatar, look: resolveLook(choice, garments, owned) };
  }
  async wear(home: string, member: string, c: Choice) {
    await this.db.tx(async (sql) => {
      await sql('update profiles set avatar = $2 where id = $1', [member, c.avatar]);
      await sql('insert into looks (member_id, home_id, choice) values ($1, $2, $3) on conflict (member_id) do update set choice = excluded.choice', [member, home, JSON.stringify(c)]);
    });
  }
  /** The tailor: a garment in one's own colours, or one made for the other. */
  design(home: string, member: string, d: WishOf<'design'>, key: string): Promise<void> {
    return this.change(home, async (sql, h) => {
      const owner = d.partner ? this.other(h, member).id : member;
      const [n] = await sql<{ n: number }>('select count(*)::int as n from garments where owner_id = $1', [owner]);
      if (n!.n >= TAILOR.most) refuse('closet_full');
      if (await this.book(sql, h, this.who(h, member), -TAILOR.price, 'tailor', `tailor:${key}`))
        await sql('insert into garments (home_id, owner_id, by_id, name, region, base, second, pattern, at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)', [home, owner, member, d.name, d.region, d.base, d.second, d.pattern, new Date(this.now())]);
    });
  }

  async switches(home: string): Promise<Map<string, boolean>> {
    return new Map((await this.db.sql<{ object: string; is_on: boolean }>('select object, is_on from object_state where home_id = $1', [home])).map((r) => [r.object, r.is_on]));
  }
  async stations(home: string): Promise<Map<string, string>> {
    return new Map((await this.db.sql<{ object: string; station: string }>("select object, station from object_state where home_id = $1 and station <> ''", [home])).map((r) => [r.object, r.station]));
  }
  async tune(home: string, object: string, station: string) {
    await this.db.sql('insert into object_state (home_id, object, is_on, station) values ($1, $2, true, $3) on conflict (home_id, object) do update set station = excluded.station', [home, object, station]);
  }
  async flip(home: string, object: string, on: boolean) {
    await this.db.sql('insert into object_state (home_id, object, is_on) values ($1, $2, $3) on conflict (home_id, object) do update set is_on = excluded.is_on', [home, object, on]);
  }
  /** The pet, with its needs brought up to the present. */
  async pet(home: string, sql: Sql = this.db.sql): Promise<PetCard | null> {
    const [p] = await sql<{ kind: PetCard['kind']; coat: string; name: string; settled_at: Date; rules: PetCard['rules']; tricks: string[] } & PetNeeds>('select * from pets where home_id = $1', [home]);
    if (!p) return null;
    return { kind: p.kind, coat: p.coat, name: p.name, needs: petThrough(p, Math.max(0, this.now() - p.settled_at.getTime()) / H), rules: p.rules, tricks: p.tricks };
  }
  async adopt(home: string, p: Pick<PetCard, 'kind' | 'coat' | 'name'>) {
    const n = PET_START;
    const got = await this.db.sql('insert into pets (home_id, kind, coat, name, food, play, clean, trust, settled_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict do nothing returning home_id', [home, p.kind, p.coat, p.name, n.food, n.play, n.clean, n.trust, new Date(this.now())]);
    if (!got.length) refuse('one_pet');
  }
  tendPet(home: string, d: Partial<PetNeeds>, more: { rules?: PetCard['rules']; tricks?: string[] } = {}): Promise<PetCard | null> {
    return this.change(home, async (sql) => {
      const p = await this.pet(home, sql);
      if (!p) return null;
      const n = changePet(p.needs, d), next = { ...p, needs: n, rules: more.rules ?? p.rules, tricks: more.tricks ?? p.tricks };
      await sql('update pets set food=$2, play=$3, clean=$4, trust=$5, settled_at=$6, rules=$7, tricks=$8 where home_id=$1', [home, n.food, n.play, n.clean, n.trust, new Date(this.now()), JSON.stringify(next.rules), JSON.stringify(next.tricks)]);
      return next;
    });
  }
  async place(home: string, kind: ThingKind, id: string, place: string | null) {
    if (kind === 'note') return;
    if (kind === 'item') { await this.db.sql(`update owned_items set place = $3, spot = null where id = $1 and home_id = $2 and state = 'placed'`, [id, home, place]); return; }
    await this.db.sql(`update ${kind === 'gift' ? 'gifts' : 'meals'} set place = $3, state = case when state in ('carried', 'placed') then $4 else state end where id = $1 and home_id = $2`, [id, home, place, place ? 'placed' : 'carried']);
  }
  /** Everything lying about in the house. A thing that was being carried when its owner left is still in their hands. */
  async things(home: string): Promise<{ kind: ThingKind; what: string; id: string; place: string | null; by: string; to: string | null; dirty: boolean; spot: FloorSpot | null }[]> {
    return this.db.sql(`select 'gift' as kind, '' as what, id, place, from_id as by, to_id as to, false as dirty, null::jsonb as spot from gifts where home_id = $1 and state <> 'opened'
      union all select 'dish', recipe, id, place, cooks[1], null, state = 'eaten', null from meals where home_id = $1 and state <> 'washed'
      union all select 'note', '', id, place, from_id, null, false, null from notes where home_id = $1 and place is not null
      union all select 'item', item, id, place, owner_id, null, false, spot from owned_items where home_id = $1 and state = 'placed'`, [home]);
  }

  static async furnish(sql: Sql, home: string, member: string, at: Date) {
    await sql('insert into wallets (member_id, home_id, costs_at) values ($1, $2, $3)', [member, home, at]);
    await sql(`insert into ledger (home_id, member_id, amount, why, key, day, at) values ($1, $2, $3, 'start', 'start', $4, $5)`, [home, member, COINS_START, houseDay(at.getTime(), 'UTC'), at]);
    await sql('update wallets set coins = $2 where member_id = $1', [member, COINS_START]);
    const n = NEEDS_START;
    await sql('insert into health_state (member_id, home_id, energy, food, hygiene, fitness, mood) values ($1,$2,$3,$4,$5,$6,$7)', [member, home, n.energy, n.food, n.hygiene, n.fitness, n.mood]);
  }
}
