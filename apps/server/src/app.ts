import { defineRoom, defineServer, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { ROOM_NAME, isAvatar, isCode, normaliseCode } from '@s2t/shared';
import express, { type Request, type Response } from 'express';
import { AccessToken } from 'livekit-server-sdk';
import { z } from 'zod';
import { HomeRoom, type SeatAuth } from './HomeRoom';
import { Accounts } from './accounts';
import type { Db } from './db';
import { Life } from './life';
import { RateLimit } from './limit';

export type Config = {
  db: Db;
  supabase: { url: string; key: string } | null;
  webOrigins: string[];
  livekit: { url: string; key: string; secret: string } | null;
  trustProxy: boolean;
  /** No accounts: every browser is somebody, by a secret key that only it has. */
  guests?: boolean;
  codeGuesses?: number;
};

const Person = z.object({
  name: z.string().trim().min(1).max(24),
  avatar: z.string().refine(isAvatar),
  adult: z.literal(true),
  timeZone: z.string().max(60).default('UTC'),
});

/** Tells players whether this is still the server they were connected to. */
const SINCE = Date.now();
export function createApp(cfg: Config) {
  const accounts = new Accounts(cfg.db, cfg.supabase);
  HomeRoom.accounts = accounts;
  HomeRoom.life = new Life(cfg.db);
  const guesses = new RateLimit(cfg.codeGuesses ?? 12, 10 * 60_000);
  const creates = new RateLimit(cfg.codeGuesses ? 1000 : 10, 60 * 60_000);
  const visitors = new RateLimit(cfg.codeGuesses ? 1000 : 30, 60 * 60_000);
  const rooms = new Map<string, Promise<string>>(), opened = new Map<string, string>();
  const allowed = (origin?: string | null) => (origin && cfg.webOrigins.includes(origin) ? origin : cfg.webOrigins[0] ?? '');

  // No public matchmaking: seats come from /api/enter only. Reconnecting needs the private reconnection token.
  matchMaker.controller.exposedMethods = ['reconnect'];
  matchMaker.controller.getCorsHeaders = (h: Headers) => ({ 'Access-Control-Allow-Origin': allowed(h.get('origin')) });

  /** One room per home, even when both partners arrive at the same moment. */
  const roomFor = async (homeId: string): Promise<string> => {
    const known = rooms.get(homeId);
    if (known) {
      const id = await known.catch(() => null);
      if (id && matchMaker.getLocalRoomById(id)) return id;
      if (rooms.get(homeId) !== known) return roomFor(homeId);
    }
    const made = matchMaker.createRoom(ROOM_NAME, { homeId }).then((r) => { opened.set(homeId, r.roomId); return r.roomId; });
    rooms.set(homeId, made);
    return made;
  };

  const body = <T>(s: z.ZodType<T>, req: Request, res: Response): T | null => {
    const r = s.safeParse(req.body);
    if (!r.success) res.status(400).json({ error: 'bad_request' });
    return r.success ? r.data : null;
  };

  /** The signed-in person behind a request, or an answer that says they are not. */
  const signedIn = async (req: Request, res: Response): Promise<string | null> => {
    const id = await accounts.person(/^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1] ?? '');
    if (!id) res.status(401).json({ error: 'signed_out' });
    return id;
  };
  const atHome = async (req: Request, res: Response) => {
    const id = await signedIn(req, res);
    if (!id) return null;
    const w = await accounts.where(id);
    if (w.state !== 'home') { res.status(409).json({ error: 'no_home' }); return null; }
    return w;
  };
  const openRoom = async (homeId: string): Promise<HomeRoom | null> => {
    const id = await rooms.get(homeId)?.catch(() => null);
    return id ? (matchMaker.getLocalRoomById(id) as unknown as HomeRoom | undefined) ?? null : null;
  };
  const sweep = () => { accounts.sweep((home) => { const id = opened.get(home); return !!id && !!matchMaker.getLocalRoomById(id); }).catch((e: Error) => { console.error('empty homes could not be looked for:', e.message); }); };
  setTimeout(sweep, 20_000).unref(); setInterval(sweep, 3600_000).unref();
  const guests = !!cfg.guests && cfg.db.local && !cfg.supabase, localSignIn = cfg.db.local && !cfg.supabase && !guests;

  return defineServer({
    rooms: { [ROOM_NAME]: defineRoom(HomeRoom) },
    transport: new WebSocketTransport({ pingInterval: 5000, pingMaxRetries: 3, maxPayload: 32 * 1024 }),
    greet: false,
    express: (app) => {
      if (cfg.trustProxy) app.set('trust proxy', 1);
      app.use('/api', (req, res, next) => {
        res.set({
          'Access-Control-Allow-Origin': allowed(req.headers.origin), Vary: 'Origin',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET,POST', 'Access-Control-Max-Age': '600', 'Cache-Control': 'no-store',
        });
        if (req.method === 'OPTIONS') res.sendStatus(204); else next();
      }, express.json({ limit: '20kb' }));

      app.get('/api/health', (_req, res) => { res.json({ ok: true, since: SINCE, voice: !!cfg.livekit, signIn: guests ? 'guest' : localSignIn ? 'local' : 'supabase' }); });

      if (localSignIn) app.post('/api/sign-in', async (req, res) => {
        const p = body(z.object({ email: z.email().max(200) }), req, res);
        if (p) res.json({ token: await accounts.localSignIn(p.email) });
      });
      if (guests) app.post('/api/guest', async (req, res) => {
        if (!visitors.ok(req.ip ?? '')) { res.status(429).json({ error: 'slow_down' }); return; }
        res.json({ token: await accounts.guest() });
      });
      app.post('/api/sign-out', async (req, res) => {
        await accounts.signOut(/^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1] ?? '');
        res.json({ ok: true });
      });
      app.post('/api/me', async (req, res) => {
        const id = await signedIn(req, res);
        if (id) res.json({ state: (await accounts.where(id)).state });
      });
      app.post('/api/homes', async (req, res) => {
        const id = await signedIn(req, res), p = id && body(Person, req, res);
        if (!id || !p) return;
        if (!creates.ok(req.ip ?? '')) { res.status(429).json({ error: 'slow_down' }); return; }
        if (await accounts.create(id, p)) res.json({ ok: true }); else res.status(409).json({ error: 'already_home' });
      });
      app.post('/api/homes/join', async (req, res) => {
        const id = await signedIn(req, res), p = id && body(Person.extend({ code: z.string().max(40) }), req, res);
        if (!id || !p) return;
        if (!guesses.ok(req.ip ?? '') || !guesses.ok(id)) { res.status(429).json({ error: 'slow_down' }); return; }
        const code = normaliseCode(p.code), home = isCode(code) ? await accounts.knock(id, code, p) : null;
        if (!home) { res.status(404).json({ error: 'no_such_code' }); return; }
        await (await openRoom(home))?.door();
        res.json({ ok: true });
      });
      app.post('/api/enter', async (req, res) => {
        const who = await atHome(req, res), from = z.object({ timeZone: z.string().max(60).optional() }).safeParse(req.body);
        if (!who) return;
        try {
          await accounts.zone(who.memberId, from.data?.timeZone);
          if (!who.code) await accounts.freshCode(who.homeId); // an old code ran out while there is still a free place
          const roomId = await roomFor(who.homeId);
          const room = matchMaker.getLocalRoomById(roomId) as unknown as HomeRoom;
          await room.freeSeat(who.memberId);
          const auth: SeatAuth = { memberId: who.memberId, homeId: who.homeId, name: who.name, avatar: who.avatar };
          const seat = await matchMaker.reserveSeatFor(await matchMaker.getRoomById(roomId), {}, auth);
          res.json({ seat, memberId: who.memberId, name: who.name });
        } catch (e) {
          console.error('entering failed:', (e as Error).message);
          res.status(409).json({ error: 'try_again' });
        }
      });
      app.post('/api/voice', async (req, res) => {
        const who = await atHome(req, res);
        if (!who) return;
        if (!cfg.livekit) { res.json({ url: null }); return; }
        const at = new AccessToken(cfg.livekit.key, cfg.livekit.secret, { identity: who.memberId, ttl: '6h' });
        at.addGrant({ roomJoin: true, room: who.homeId, canPublish: true, canSubscribe: true, canPublishData: false });
        res.json({ url: cfg.livekit.url, token: await at.toJwt() });
      });
      app.use('/api', (_req, res) => { res.status(404).json({ error: 'not_found' }); });
    },
  });
}
