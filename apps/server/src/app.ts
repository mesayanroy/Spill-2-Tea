import { defineRoom, defineServer, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { ROOM_NAME, isAvatar, isCode, normaliseCode } from '@s2t/shared';
import express, { type Request, type Response } from 'express';
import { AccessToken } from 'livekit-server-sdk';
import { z } from 'zod';
import { HomeRoom, type SeatAuth } from './HomeRoom';
import { HomeStore, RateLimit } from './homes';

export type Config = {
  dataFile: string | null;
  webOrigins: string[];
  livekit: { url: string; key: string; secret: string } | null;
  trustProxy: boolean;
  codeGuesses?: number;
};

const Person = z.object({
  name: z.string().trim().min(1).max(24),
  avatar: z.string().refine(isAvatar),
  adult: z.literal(true),
});
const Token = z.object({ token: z.string().min(20).max(200) });

export function createApp(cfg: Config) {
  const homes = new HomeStore(cfg.dataFile);
  const guesses = new RateLimit(cfg.codeGuesses ?? 12, 10 * 60_000);
  const creates = new RateLimit(cfg.codeGuesses ? 1000 : 10, 60 * 60_000);
  const rooms = new Map<string, Promise<string>>();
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
    const made = matchMaker.createRoom(ROOM_NAME, { homeId }).then((r) => r.roomId);
    rooms.set(homeId, made);
    return made;
  };

  const body = <T>(s: z.ZodType<T>, req: Request, res: Response): T | null => {
    const r = s.safeParse(req.body);
    if (!r.success) res.status(400).json({ error: 'bad_request' });
    return r.success ? r.data : null;
  };

  return defineServer({
    rooms: { [ROOM_NAME]: defineRoom(HomeRoom) },
    transport: new WebSocketTransport({ pingInterval: 5000, pingMaxRetries: 3 }),
    greet: false,
    express: (app) => {
      if (cfg.trustProxy) app.set('trust proxy', 1);
      app.use('/api', (req, res, next) => {
        res.set({
          'Access-Control-Allow-Origin': allowed(req.headers.origin), Vary: 'Origin',
          'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET,POST', 'Cache-Control': 'no-store',
        });
        if (req.method === 'OPTIONS') res.sendStatus(204); else next();
      }, express.json({ limit: '20kb' }));

      app.get('/api/health', (_req, res) => { res.json({ ok: true, voice: !!cfg.livekit }); });

      app.post('/api/homes', (req, res) => {
        const p = body(Person, req, res);
        if (!p) return;
        if (!creates.ok(req.ip ?? '')) { res.status(429).json({ error: 'slow_down' }); return; }
        const { token, member, home } = homes.create(p.name, p.avatar);
        res.json({ token, memberId: member.id, code: home.code, codeExpires: home.codeExpires });
      });
      app.post('/api/homes/join', (req, res) => {
        const p = body(Person.extend({ code: z.string().max(40) }), req, res);
        if (!p) return;
        if (!guesses.ok(req.ip ?? '')) { res.status(429).json({ error: 'slow_down' }); return; }
        const code = normaliseCode(p.code);
        const joined = isCode(code) ? homes.join(code, p.name, p.avatar) : null;
        if (!joined) { res.status(404).json({ error: 'no_such_code' }); return; }
        res.json({ token: joined.token, memberId: joined.member.id });
      });
      app.post('/api/enter', async (req, res) => {
        const p = body(Token, req, res);
        if (!p) return;
        const who = homes.find(p.token);
        if (!who) { res.status(401).json({ error: 'signed_out' }); return; }
        try {
          const roomId = await roomFor(who.home.id);
          const room = matchMaker.getLocalRoomById(roomId) as unknown as HomeRoom;
          await room.freeSeat(who.member.id);
          const auth: SeatAuth = { memberId: who.member.id, homeId: who.home.id, name: who.member.name, avatar: who.member.avatar };
          const cache = await matchMaker.getRoomById(roomId);
          const seat = await matchMaker.reserveSeatFor(cache, {}, auth);
          const waiting = who.home.members.length < 2 && who.home.code && who.home.codeExpires > Date.now();
          res.json({ seat, memberId: who.member.id, name: who.member.name, code: waiting ? who.home.code : null });
        } catch {
          res.status(409).json({ error: 'try_again' });
        }
      });
      app.post('/api/voice', async (req, res) => {
        const p = body(Token, req, res);
        if (!p) return;
        const who = homes.find(p.token);
        if (!who) { res.status(401).json({ error: 'signed_out' }); return; }
        if (!cfg.livekit) { res.json({ url: null }); return; }
        const at = new AccessToken(cfg.livekit.key, cfg.livekit.secret, { identity: who.member.id, ttl: '6h' });
        at.addGrant({ roomJoin: true, room: who.home.id, canPublish: true, canSubscribe: true, canPublishData: false });
        res.json({ url: cfg.livekit.url, token: await at.toJwt() });
      });
    },
  });
}
