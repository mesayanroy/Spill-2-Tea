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
