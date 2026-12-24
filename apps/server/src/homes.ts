import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { CODE_ALPHABET, CODE_LENGTH } from '@s2t/shared';

export type Member = { id: string; name: string; avatar: string; tokenHash: string; adultConfirmedAt: string };
export type Home = { id: string; code: string | null; codeExpires: number; members: Member[] };

export const CODE_LIFE_MS = 48 * 3600_000;
const hash = (t: string) => createHash('sha256').update(t).digest('hex');

/** Homes and their two members. A file stands in for the database until Gate 2. Only token hashes are kept. */
export class HomeStore {
  private homes = new Map<string, Home>();
  private byToken = new Map<string, { home: Home; member: Member }>();

  constructor(private file: string | null, private now: () => number = Date.now) {
    if (file && existsSync(file)) for (const h of JSON.parse(readFileSync(file, 'utf8')) as Home[]) this.index(h);
  }
  private index(home: Home) {
    this.homes.set(home.id, home);
    for (const member of home.members) this.byToken.set(member.tokenHash, { home, member });
  }
  private save() {
    if (!this.file) return;
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(`${this.file}.tmp`, JSON.stringify([...this.homes.values()]));
    renameSync(`${this.file}.tmp`, this.file);
  }
  private addMember(home: Home, name: string, avatar: string) {
    const token = randomBytes(32).toString('base64url');
    const member: Member = { id: randomUUID(), name, avatar, tokenHash: hash(token), adultConfirmedAt: new Date(this.now()).toISOString() };
    home.members.push(member);
    this.index(home);
    this.save();
    return { token, member, home };
  }
  private live = (code: string) => [...this.homes.values()].find((h) => h.code === code && h.codeExpires > this.now());

  create(name: string, avatar: string) {
    let code: string;
    do code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join(''); while (this.live(code));
    return this.addMember({ id: randomUUID(), code, codeExpires: this.now() + CODE_LIFE_MS, members: [] }, name, avatar);
  }
  /** Uses up the code. A home never gets a third member. */
  join(code: string, name: string, avatar: string) {
    const home = this.live(code);
    if (!home || home.members.length !== 1) return null;
    home.code = null;
    return this.addMember(home, name, avatar);
  }
  find(token: string) {
    return this.byToken.get(hash(token)) ?? null;
  }
}

/** Allows `max` hits per window for each key. */
export class RateLimit {
  private hits = new Map<string, number[]>();
  constructor(private max: number, private windowMs: number, private now: () => number = Date.now) {}
  ok(key: string): boolean {
    const t = this.now();
    const recent = (this.hits.get(key) ?? []).filter((h) => h > t - this.windowMs);
    if (recent.length < this.max) recent.push(t); else { this.hits.set(key, recent); return false; }
    this.hits.set(key, recent);
    if (this.hits.size > 5000) for (const [k, v] of this.hits) if (v.at(-1)! < t - this.windowMs) this.hits.delete(k);
    return true;
  }
}
