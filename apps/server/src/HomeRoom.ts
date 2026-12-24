import { Room, type Client, type Deferred } from '@colyseus/core';
import { schema, t, type SchemaType } from '@colyseus/schema';
import { CODE_REPLACED, ChatMsg, MoveMsg, RECONNECT_SECONDS, moveAllowed, type ChatLine } from '@s2t/shared';
import { randomUUID } from 'node:crypto';

export const Player = schema({
  name: t.string().default(''), avatar: t.string().default(''),
  x: t.number().default(41.1), y: t.number().default(0), z: t.number().default(20.2),
  yaw: t.number().default(Math.PI), look: t.number().default(Math.PI), pitch: t.number().default(0),
  speed: t.number().default(0), motion: t.string().default('idle'),
  /** Sender's clock for the last move, in milliseconds. */
  t: t.number().default(0),
  online: t.boolean().default(true),
}, 'Player');
export type Player = SchemaType<typeof Player>;

export const HomeState = schema({ players: t.map(Player), now: t.number().default(0) }, 'HomeState');
export type HomeState = SchemaType<typeof HomeState>;

export type SeatAuth = { memberId: string; homeId: string; name: string; avatar: string };
type HomeClient = Client<{ auth: SeatAuth }>;

const SPAWNS = [{ x: 41.6, z: 20.3 }, { x: 40.4, z: 20.3 }];

export class HomeRoom extends Room<{ state: HomeState; client: HomeClient }> {
  override maxClients = 2;
  override patchRate = 40;
  override seatReservationTimeout = 10;
  override state = new HomeState();
  homeId = '';
  private chat: ChatLine[] = [];
  private waiting = new Map<string, Deferred<Client>>();
  private replacing = new Set<string>();
  private lastMove = new Map<string, number>();
  private lastChat = new Map<string, number[]>();

  override onCreate(options: { homeId: string }) {
    this.homeId = options.homeId;
    void this.setPrivate(true);
    this.state.now = Date.now();
    this.clock.setInterval(() => { this.state.now = Date.now(); }, 5000);

    this.onMessage('move', (client, raw) => {
      const msg = MoveMsg.safeParse(raw);
      const p = this.state.players.get(client.auth!.memberId);
      if (!msg.success || !p) return;
      const m = msg.data, now = Date.now();
      if (!moveAllowed(p, m, (now - (this.lastMove.get(client.sessionId) ?? now)) / 1000)) {
        client.send('correct', { x: p.x, z: p.z });
        return;
      }
      this.lastMove.set(client.sessionId, now);
      p.x = m.x; p.y = m.y; p.z = m.z; p.yaw = m.yaw; p.look = m.look; p.pitch = m.pitch;
      p.speed = m.speed; p.motion = m.motion; p.t = m.t;
    });
    this.onMessage('chat', (client, raw) => {
      const msg = ChatMsg.safeParse(raw);
      const id = client.auth!.memberId, now = Date.now();
      const recent = (this.lastChat.get(id) ?? []).filter((x) => x > now - 10_000);
      if (!msg.success || recent.length >= 15) return;
      this.lastChat.set(id, [...recent, now]);
      const line: ChatLine = { id: randomUUID(), from: id, name: client.auth!.name, text: msg.data.text, at: now };
      this.chat.push(line);
      if (this.chat.length > 200) this.chat.shift();
      this.broadcast('chat', line);
    });
    this.onMessage('chat_delete', (client, id: unknown) => {
      const i = this.chat.findIndex((l) => l.id === id && l.from === client.auth!.memberId);
      if (i < 0) return;
      this.chat.splice(i, 1);
      this.broadcast('chat_deleted', id);
    });
    this.onMessage('hello', (client) => { client.send('chat_history', this.chat); });
  }

  /** Seats are given out by `POST /api/enter`, which checks the token and sets `auth`. Nobody else gets in. */
  override onAuth(client: HomeClient): SeatAuth | false {
    return client.auth?.memberId && client.auth.homeId === this.homeId ? client.auth : false;
  }

  override onJoin(client: HomeClient, _options: unknown, auth?: SeatAuth) {
    if (!auth?.memberId || auth.homeId !== this.homeId) throw new Error('not a member');
    let p = this.state.players.get(auth.memberId);
    if (!p) {
      p = new Player();
      Object.assign(p, SPAWNS[this.state.players.size % 2]);
      this.state.players.set(auth.memberId, p);
    }
    p.name = auth.name; p.avatar = auth.avatar; p.online = true;
    this.lastMove.set(client.sessionId, Date.now());
  }

  override onDrop(client: HomeClient, code?: number) {
    const id = client.auth!.memberId;
    if (code === CODE_REPLACED || this.replacing.has(id)) return; // no seat is held for a window that was replaced
    const p = this.state.players.get(id);
    if (p) { p.online = false; p.speed = 0; p.motion = 'idle'; }
    const d = this.allowReconnection(client, RECONNECT_SECONDS);
    this.waiting.set(id, d);
    d.then(() => this.waiting.delete(id), () => this.waiting.delete(id));
  }
  override onReconnect(client: HomeClient) {
    const p = this.state.players.get(client.auth!.memberId);
    if (p) p.online = true;
    this.lastMove.set(client.sessionId, Date.now());
  }
  override onLeave(client: HomeClient) {
    this.lastMove.delete(client.sessionId);
    const id = client.auth?.memberId;
    if (id && !this.clients.some((c) => c !== client && c.auth?.memberId === id)) this.state.players.delete(id);
  }

  /** Frees this member's own old seat, live or held for reconnection, so a reload can never lock them out. */
  async freeSeat(memberId: string) {
    this.replacing.add(memberId);
    this.waiting.get(memberId)?.reject(new Error('replaced'));
    for (const c of this.clients.filter((x) => x.auth?.memberId === memberId)) c.leave(CODE_REPLACED);
    for (let i = 0; i < 40 && (this.waiting.has(memberId) || this.clients.some((c) => c.auth?.memberId === memberId)); i++)
      await new Promise((r) => setTimeout(r, 25));
    this.replacing.delete(memberId);
  }
}
