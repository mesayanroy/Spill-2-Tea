import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { CODE_ALPHABET, CODE_LENGTH, isTimeZone } from '@s2t/shared';
import type { Db, Sql } from './db';
import { Life } from './life';

const hash = (t: string) => createHash('sha256').update(t).digest('hex');
export const CODE_LIFE_MS = 48 * 3600_000;
/** A room in which neither of the two has been for this long counts as left by both. */
export const EMPTY_MS = 7 * 24 * 3600_000;
export type Person = { name: string; avatar: string; timeZone: string };
export type Member = { memberId: string; homeId: string; name: string; avatar: string };
export type Where =
  | { state: 'new' }
  | { state: 'asking' }
  | ({ state: 'home'; code: string | null; asking: { id: string; name: string; avatar: string } | null } & Member);

/** Who someone is, and which home is theirs. */
export class Accounts {
  private known = new Map<string, { id: string; until: number }>();
  constructor(private db: Db, private supabase: { url: string; key: string } | null, private now: () => number = Date.now) {}

  /** Checks a sign-in token and returns the person's id. */
  async person(token: string): Promise<string | null> {
    if (!token || token.length > 4000) return null;
    const h = hash(token), hit = this.known.get(h);
    if (hit && hit.until > this.now()) return hit.id;
    let id: string | null = null;
    if (this.supabase) {
      const r = await fetch(`${this.supabase.url}/auth/v1/user`, { headers: { apikey: this.supabase.key, Authorization: `Bearer ${token}` } }).catch(() => null);
      id = r?.ok ? ((await r.json()) as { id: string }).id : null;
    } else if (this.db.local) {
      id = (await this.db.sql<{ user_id: string }>('select user_id from auth.local_sessions where token_hash = $1', [h]))[0]?.user_id ?? null;
    }
    if (id) this.known.set(h, { id, until: this.now() + 60_000 });
    if (this.known.size > 2000) this.known.clear();
    return id;
  }
  /** Somebody new, known only by the key that is handed back once. The key is kept as a hash. */
  async guest(): Promise<string> { return this.localSignIn(`guest-${randomUUID()}@guest.invalid`); }
  /** Signs in by address alone. Exists only with the built-in database; the server offers it on a developer's machine only. */
  async localSignIn(email: string): Promise<string> {
    if (!this.db.local || this.supabase) throw new Error('local sign-in is off');
    const [u] = await this.db.sql<{ id: string }>('insert into auth.users (email) values ($1) on conflict (email) do update set email = excluded.email returning id', [email.trim().toLowerCase()]);
    const token = randomBytes(32).toString('base64url');
    await this.db.sql('insert into auth.local_sessions (token_hash, user_id) values ($1, $2)', [hash(token), u!.id]);
    return token;
  }
  async signOut(token: string) {
    this.known.delete(hash(token));
    if (this.db.local && !this.supabase) await this.db.sql('delete from auth.local_sessions where token_hash = $1', [hash(token)]);
  }

  async where(id: string): Promise<Where> {
    const [m] = await this.db.sql<{ home_id: string; name: string; avatar: string }>('select m.home_id, p.name, p.avatar from home_members m join profiles p on p.id = m.member_id where p.id = $1', [id]);
    if (!m) return { state: (await this.db.sql('select 1 from join_requests where member_id = $1', [id])).length ? 'asking' : 'new' };
    const [code] = await this.db.sql<{ code: string }>('select code from invites where home_id = $1 and used_at is null and expires_at > $2 order by expires_at desc limit 1', [m.home_id, new Date(this.now())]);
    return { state: 'home', memberId: id, homeId: m.home_id, name: m.name, avatar: m.avatar, code: code?.code ?? null, asking: await this.asking(m.home_id) };
  }
  async asking(home: string) {
    const [a] = await this.db.sql<{ id: string; name: string; avatar: string }>('select p.id, p.name, p.avatar from join_requests j join profiles p on p.id = j.member_id where j.home_id = $1 order by j.at limit 1', [home]);
    return a ?? null;
  }

  private async profile(sql: Sql, id: string, p: Person) {
    await sql(`insert into profiles (id, name, avatar, adult_confirmed_at, time_zone) values ($1,$2,$3,$4,$5) on conflict (id) do update set name = excluded.name, avatar = excluded.avatar, time_zone = excluded.time_zone`, [id, p.name, p.avatar, new Date(this.now()), isTimeZone(p.timeZone) ? p.timeZone : 'UTC']);
  }
  private async moveIn(sql: Sql, home: string, id: string, seat: 0 | 1) {
    const at = new Date(this.now());
    await sql('insert into home_members (home_id, member_id, seat, joined_at, cared_at) values ($1,$2,$3,$4,$4)', [home, id, seat, at]);
    await Life.furnish(sql, home, id, at);
  }
  private async invite(sql: Sql, home: string): Promise<string> {
    await sql('delete from invites where home_id = $1 or expires_at < $2', [home, new Date(this.now())]);
    for (;;) {
      const code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
      if ((await sql('insert into invites (code, home_id, expires_at) values ($1,$2,$3) on conflict do nothing returning code', [code, home, new Date(this.now() + CODE_LIFE_MS)])).length) return code;
    }
  }

  create(id: string, p: Person): Promise<boolean> {
    return this.db.tx(async (sql) => {
      if ((await sql('select 1 from home_members where member_id = $1', [id])).length) return false;
      await this.profile(sql, id, p);
      await sql('delete from join_requests where member_id = $1', [id]);
      const [h] = await sql<{ id: string }>('insert into homes (time_zone, expires, seen_at) values ($1, true, $2) returning id', [isTimeZone(p.timeZone) ? p.timeZone : 'UTC', new Date(this.now())]);
      await sql('insert into bond_state (home_id, settled_at) values ($1, $2)', [h!.id, new Date(this.now())]);
      await this.moveIn(sql, h!.id, id, 0);
      await this.invite(sql, h!.id);
      return true;
    });
  }
  /** Uses up the code and asks the creator. Nobody is in until they say yes. Returns the home that was asked. */
  knock(id: string, code: string, p: Person): Promise<string | null> {
    return this.db.tx(async (sql) => {
      if ((await sql('select 1 from home_members where member_id = $1', [id])).length) return null;
      const [i] = await sql<{ home_id: string }>('update invites set used_at = $2 where code = $1 and used_at is null and expires_at > $2 returning home_id', [code, new Date(this.now())]);
      if (!i) return null;
      await this.profile(sql, id, p);
      await sql('insert into join_requests (member_id, home_id) values ($1, $2) on conflict (member_id) do update set home_id = excluded.home_id, at = now()', [id, i.home_id]);
      return i.home_id;
    });
  }
  /** The creator's answer. After a no there is a fresh code, because the old one is used up. */
  answer(home: string, guest: string, yes: boolean): Promise<void> {
    return this.db.tx(async (sql) => {
      const asked = await sql('delete from join_requests where member_id = $1 and home_id = $2 returning member_id', [guest, home]);
      if (!asked.length) return;
      const [n] = await sql<{ n: number }>('select count(*)::int as n from home_members where home_id = $1', [home]);
      if (yes && n!.n === 1) {
        await this.moveIn(sql, home, guest, 1);
        // Love is counted from the day there are two of you.
        await sql('update home_members set cared_at = $2 where home_id = $1', [home, new Date(this.now())]);
        await sql('update bond_state set settled_at = $2 where home_id = $1', [home, new Date(this.now())]);
        await sql('delete from invites where home_id = $1', [home]);
      } else if (n!.n === 1) await this.invite(sql, home);
    });
  }
  async freshCode(home: string): Promise<string | null> {
    return this.db.tx(async (sql) => ((await sql<{ n: number }>('select count(*)::int as n from home_members where home_id = $1', [home]))[0]!.n === 1 ? this.invite(sql, home) : null));
  }

  // ---- Leaving the room for good ----------------------------------------------------------------------------------

  /** Leaves the room. Whoever has left can come back while the other is still in it. When both have left, the home ends with everything in it. True when it ended. */
  moveOut(home: string, id: string): Promise<boolean> {
    return this.db.tx(async (sql) => {
      await sql('select id from homes where id = $1 for update', [home]);
      await sql('update home_members set left_at = $3 where home_id = $1 and member_id = $2', [home, id, new Date(this.now())]);
      if ((await sql('select 1 from home_members where home_id = $1 and left_at is null', [home])).length) return false;
      await this.erase(sql, home); return true;
    });
  }
  /** Everything of a home goes with it. Only here may lines of the ledger be removed. */
  private async erase(sql: Sql, home: string) { await sql(`select set_config('app.erase', 'on', true)`); await sql('delete from homes where id = $1', [home]); await sql(`select set_config('app.erase', 'off', true)`); }
  /** True when they had left the room. */
  async isBack(id: string): Promise<boolean> { const back = await this.db.sql('update home_members set left_at = null where member_id = $1 and left_at is not null returning member_id', [id]); await this.db.sql('update homes set seen_at = $2 where id = (select home_id from home_members where member_id = $1)', [id, new Date(this.now())]); return back.length > 0; }
  async stillHere(home: string) { await this.db.sql('update homes set seen_at = $2 where id = $1', [home, new Date(this.now())]); }
  /** Rooms in which nobody has been for a long time. Homes from before this rule are kept. */
  async sweep(open: (home: string) => boolean): Promise<number> {
    let n = 0; for (const h of await this.db.sql<{ id: string }>('select id from homes where expires and seen_at < $1', [new Date(this.now() - EMPTY_MS)])) if (!open(h.id)) { await this.db.tx((sql) => this.erase(sql, h.id)); n++; }
    return n;
  }

  /** People travel. Their clock on the wall follows the device they come home with. */
  async zone(id: string, timeZone?: string): Promise<string> {
    if (timeZone && isTimeZone(timeZone)) await this.db.sql('update profiles set time_zone = $2 where id = $1 and time_zone <> $2', [id, timeZone]);
    return (await this.db.sql<{ time_zone: string }>('select time_zone from profiles where id = $1', [id]))[0]?.time_zone ?? 'UTC';
  }
  /** The clock of the house, and whether it may rain there. */
  async sky(home: string): Promise<{ tz: string; rain: boolean }> {
    const [h] = await this.db.sql<{ time_zone: string; rain: boolean }>('select time_zone, rain from homes where id = $1', [home]);
    return { tz: h?.time_zone ?? 'UTC', rain: h?.rain ?? true };
  }
  async setRain(home: string, rain: boolean) { await this.db.sql('update homes set rain = $2 where id = $1', [home, rain]); }

  async history(home: string) {
    const rows = await this.db.sql<{ id: string; from: string; name: string; text: string; at: Date }>('select m.id, m.from_id as "from", p.name, m.text, m.at from messages m join profiles p on p.id = m.from_id where m.home_id = $1 order by m.at desc limit 200', [home]);
    return rows.reverse().map((r) => ({ ...r, at: r.at.getTime() }));
  }
  async say(home: string, from: string, text: string) {
    const [r] = await this.db.sql<{ id: string }>('insert into messages (home_id, from_id, text, at) values ($1,$2,$3,$4) returning id', [home, from, text, new Date(this.now())]);
    return r!.id;
  }
  async unsay(home: string, from: string, id: string) {
    return (await this.db.sql('delete from messages where id = $1 and home_id = $2 and from_id = $3 returning id', [id, home, from])).length > 0;
  }
  /** The other person of the home, or null while there is none. */
  async other(home: string, id: string): Promise<{ id: string; name: string } | null> { return (await this.db.sql<{ id: string; name: string }>('select p.id, p.name from home_members m join profiles p on p.id = m.member_id where m.home_id = $1 and p.id <> $2', [home, id]))[0] ?? null; }
  async lastPlace<T>(id: string): Promise<T | null> { return (await this.db.sql<{ place: T | null }>('select place from home_members where member_id = $1', [id]))[0]?.place ?? null; }
  /** Where in a city somebody was, if they were out. */
  async cityPlace<T>(id: string): Promise<T | null> { return (await this.db.sql<{ place: T | null }>('select city_place as place from home_members where member_id = $1', [id]))[0]?.place ?? null; }
  async saveCityPlace(id: string, place: unknown) { await this.db.sql('update home_members set city_place = $2 where member_id = $1', [id, place ? JSON.stringify(place) : null]); }
  async savePlace(id: string, place: unknown) { await this.db.sql('update home_members set place = $2 where member_id = $1', [id, JSON.stringify(place)]); }
}
