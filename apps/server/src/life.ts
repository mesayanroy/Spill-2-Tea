import {
  CARE, COINS_START, PET_START, changePet, petThrough, DAILY_COST, NEEDS_START, PAID_SESSIONS_PER_DAY, PAIR_COINS_PER_DAY, TASKS_PER_SESSION,
  bondGain, change, daysBetween, health, heartsFor, houseDay, itemById, levelFor, liveThrough, neglectBond, neglectCoins, neglectHearts,
  pairCoins, pay, promotion, reactionEffect, recipeById, withinDay,
  type CareId, type JobId, type LifeView, type Needs, type NeedsChange, type PetCard, type PetNeeds, type Reaction, type TaskView,
} from '@s2t/shared';
import { TASKS, grade, shuffle, viewOf, workQuality } from '@s2t/shared/work';
import type { Db, Sql } from './db';

const H = 3600_000, DAY = 24 * H;
type MemberRow = { id: string; name: string; cared_at: Date; welcome: number; coins: number; hearts: number; costs_at: Date } & Needs;
type Home = { id: string; tz: string; bond: number; settledAt: number; members: MemberRow[] };
export class Refused extends Error {}
const refuse = (why: string): never => { throw new Refused(why); };

/** Everything the server alone decides: bond, hearts, coins, items, gifts, meals, work and health. */
export class Life {
  private queues = new Map<string, Promise<unknown>>();
  constructor(private db: Db, private now: () => number = Date.now) {}

  /** One change at a time per home, each in one transaction. */
  private change<T>(home: string, work: (sql: Sql, h: Home) => Promise<T>): Promise<T> {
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
    const [b] = await sql<{ bond: number; settled_at: Date; time_zone: string }>('select b.bond, b.settled_at, h.time_zone from bond_state b join homes h on h.id = b.home_id where h.id = $1', [id]);
    if (!b) return refuse('no_home');
    const members = await sql<MemberRow>(`select p.id, p.name, m.cared_at, m.welcome, w.coins, w.hearts, w.costs_at, s.energy, s.food, s.hygiene, s.fitness, s.mood
      from home_members m join profiles p on p.id = m.member_id join wallets w on w.member_id = p.id join health_state s on s.member_id = p.id where m.home_id = $1 order by m.seat`, [id]);
    const h: Home = { id, tz: b.time_zone, bond: b.bond, settledAt: b.settled_at.getTime(), members };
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
    await sql('update bond_state set bond = $2, settled_at = $3 where home_id = $1', [h.id, h.bond, new Date(this.now())]);
  }
  /** The only place where coins move. The same key can never be booked twice. */
  private async book(sql: Sql, h: Home, m: MemberRow, amount: number, why: string, key: string, day = houseDay(this.now(), h.tz)): Promise<boolean> {
    if (m.coins + amount < 0) refuse('not_enough_coins');
    const added = await sql('insert into ledger (home_id, member_id, amount, why, key, day, at) values ($1,$2,$3,$4,$5,$6,$7) on conflict (member_id, key) do nothing returning id',
      [h.id, m.id, amount, why, key, day, new Date(this.now())]);
    if (!added.length) return false;
    m.coins += amount;
    await sql('update wallets set coins = coins + $2 where member_id = $1', [m.id, amount]);
    return true;
  }
  private who = (h: Home, id: string): MemberRow => h.members.find((m) => m.id === id) ?? refuse('not_a_member');
  private other = (h: Home, id: string): MemberRow => h.members.find((m) => m.id !== id) ?? refuse('no_partner_yet');
  private async saveNeeds(sql: Sql, m: MemberRow, d: NeedsChange) {
    const n = change(m, d);
    Object.assign(m, n);
    await sql('update health_state set energy=$2, food=$3, hygiene=$4, fitness=$5, mood=$6 where member_id=$1', [m.id, n.energy, n.food, n.hygiene, n.fitness, n.mood]);
  }

  /** Counts one caring act. Paired acts count for both. */
  private async careFor(sql: Sql, h: Home, care: CareId, actor: string, o: { together: boolean; key: string }): Promise<string> {
    const { base, paired } = CARE[care] as { base: number; paired?: boolean }, now = this.now(), day = houseDay(now, h.tz);
    const me = this.who(h, actor), you = this.other(h, actor), actors = paired ? [me, you] : [me];
    const [seen] = await sql<{ again: number; today: number }>(`select
      (select count(*)::int from care_events where home_id = $1 and care = $2 and at > $3 and (paired or actor_id = $4)) as again,
      (select coalesce(sum(gain), 0)::float8 from care_events where home_id = $1 and day = $5) as today`, [h.id, care, new Date(now - DAY), actor, day]);
    let gain = bondGain({ base, together: o.together, repeats: seen!.again, receiverMood: paired ? (me.mood + you.mood) / 2 : you.mood, bond: h.bond });
    if (actors.some((a) => a.welcome > 0)) gain *= 2;
    gain = withinDay(gain, seen!.today);
    h.bond += gain;
    await this.saveBond(sql, h);
    for (const a of actors) {
      a.welcome = Math.max(0, a.welcome - 1);
      a.cared_at = new Date(now);
      a.hearts += heartsFor(base);
      await sql('update home_members set cared_at = $2, welcome = $3 where member_id = $1', [a.id, a.cared_at, a.welcome]);
      await sql('update wallets set hearts = $2 where member_id = $1', [a.id, a.hearts]);
      if (paired) {
        const [t] = await sql<{ n: number }>(`select coalesce(sum(amount), 0)::int as n from ledger where member_id = $1 and day = $2 and why = 'together'`, [a.id, day]);
        const coins = Math.min(pairCoins(base), PAIR_COINS_PER_DAY - t!.n);
        if (coins > 0) await this.book(sql, h, a, coins, 'together', `care:${o.key}`);
      }
    }
    const [e] = await sql<{ id: string }>('insert into care_events (home_id, actor_id, paired, care, gain, day, at) values ($1,$2,$3,$4,$5,$6,$7) returning id', [h.id, actor, !!paired, care, gain, day, new Date(now)]);
    return e!.id;
  }

  care(home: string, care: CareId, actor: string, o: { together: boolean; key: string; needs?: NeedsChange }): Promise<void> {
    return this.change(home, async (sql, h) => {
      await this.careFor(sql, h, care, actor, o);
      if (o.needs) for (const m of CARE[care] && 'paired' in CARE[care] ? h.members : [this.who(h, actor)]) await this.saveNeeds(sql, m, o.needs);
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
      const items = await sql<{ id: string; item: string; state: 'stored' | 'wrapped' }>('select id, item, state from owned_items where owner_id = $1 order by at', [member]);
      const last = await sql<{ amount: number; why: string; at: Date }>('select amount, why, at from ledger where member_id = $1 order by id desc limit 12', [member]);
      const combined = h.members.reduce((s, m) => s + m.hearts, 0), needs = ({ energy, food, hygiene, fitness, mood }: Needs): Needs => ({ energy, food, hygiene, fitness, mood });
      return {
        bond: h.bond, level: levelFor(combined), combined: Math.floor(combined), coins: me.coins, hearts: Math.floor(me.hearts), needs: needs(me), health: health(me), welcome: me.welcome,
        partner: you ? { hearts: Math.floor(you.hearts), mood: you.mood, health: health(you) } : null,
        work: { job: work!.job as JobId, today: work!.today, left: Math.max(0, PAID_SESSIONS_PER_DAY - work!.today), sessions: work!.ever }, items,
        ledger: last.map((l) => ({ amount: l.amount, why: l.why, at: l.at.getTime() })),
      };
    });
  }

  buy(home: string, member: string, itemId: string, key: string): Promise<void> {
    const item = itemById(itemId);
    if (!item) return Promise.reject(new Refused('no_such_item'));
    return this.change(home, async (sql, h) => {
      if (await this.book(sql, h, this.who(h, member), -item.price, `bought ${item.name}`, `buy:${key}`))
        await sql('insert into owned_items (home_id, owner_id, item) values ($1, $2, $3)', [home, member, item.id]);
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
      const me = this.who(h, cooks[0]!), cost = Math.min(me.coins, recipe.ration); // nobody goes hungry for lack of coins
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
      for (const id of eaters) await this.saveNeeds(sql, this.who(h, id), { ...gives, mood: 3 + 4 * (m.quality - 0.5) });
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

  async switches(home: string): Promise<Map<string, boolean>> {
    return new Map((await this.db.sql<{ object: string; is_on: boolean }>('select object, is_on from object_state where home_id = $1', [home])).map((r) => [r.object, r.is_on]));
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
  async place(home: string, kind: 'gift' | 'meal', id: string, place: string | null) {
    await this.db.sql(`update ${kind === 'gift' ? 'gifts' : 'meals'} set place = $3, state = case when state in ('carried', 'placed') then $4 else state end where id = $1 and home_id = $2`, [id, home, place, place ? 'placed' : 'carried']);
  }
  /** Everything lying about in the house. A thing that was being carried when its owner left is still in their hands. */
  async things(home: string): Promise<{ kind: 'gift' | 'dish'; id: string; place: string | null; by: string; to: string | null; dirty: boolean }[]> {
    return this.db.sql(`select 'gift' as kind, id, place, from_id as by, to_id as to, false as dirty from gifts where home_id = $1 and state <> 'opened'
      union all select 'dish', id, place, cooks[1], null, state = 'eaten' from meals where home_id = $1 and state <> 'washed'`, [home]);
  }

  static async furnish(sql: Sql, home: string, member: string, at: Date) {
    await sql('insert into wallets (member_id, home_id, costs_at) values ($1, $2, $3)', [member, home, at]);
    await sql(`insert into ledger (home_id, member_id, amount, why, key, day, at) values ($1, $2, $3, 'start', 'start', $4, $5)`, [home, member, COINS_START, houseDay(at.getTime(), 'UTC'), at]);
    await sql('update wallets set coins = $2 where member_id = $1', [member, COINS_START]);
    const n = NEEDS_START;
    await sql('insert into health_state (member_id, home_id, energy, food, hygiene, fitness, mood) values ($1,$2,$3,$4,$5,$6,$7)', [member, home, n.energy, n.food, n.hygiene, n.fitness, n.mood]);
  }
}
