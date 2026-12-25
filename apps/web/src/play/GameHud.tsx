import { ballOf, GAMES, TOLERANCE, places, sweet, type GameId, type GameView, type Result } from '@s2t/shared';
import { useEffect, useRef, useState } from 'react';
import { get, useStore } from '../store';
import { live } from '../world';
import { myTurn, onMyWay, powerNow, throwing } from './play';

const SAID: Record<Exclude<Result, ''>, string> = { goal: 'Goal', post: 'Off the post', saved: 'Saved', over: 'Over the bar', wide: 'Wide', swish: 'Nothing but net', rim: 'In, off the rim', bank: 'In, off the board', short: 'Too short', long: 'Too long', blocked: 'Blocked' };

/** The score, whose ball it is, and the strength of the shot. */
export function GameHud() {
  const busy = useStore((s) => s.busy), me = useStore((s) => s.memberId), other = useStore((s) => s.partner?.name ?? 'They'), [g, setG] = useState<GameView | null>(null), [walks, setWalks] = useState(false), bar = useRef<HTMLElement>(null);
  useEffect(() => {
    if (busy !== 'play') { setG(null); return; }
    let id = 0, last = '';
    const go = () => {
      const now = live.game, walk = onMyWay(), key = JSON.stringify(now) + walk;
      if (key !== last) { last = key; setG(now && { ...now }); setWalks(walk); }
      if (bar.current) bar.current.style.width = `${powerNow() * 100}%`;
      id = requestAnimationFrame(go);
    };
    go();
    return () => { cancelAnimationFrame(id); };
  }, [busy]);
  if (!g?.kind || busy !== 'play') return null;
  const game = GAMES[g.kind as GameId], mine = myTurn(), my = g.a === me, [us, them] = my ? [g.sa, g.sb] : [g.sb, g.sa], left = game.shots - (g.turn === g.a ? g.na : g.nb);
  const good = throwing(g) ? sweet(places(g.kind as GameId, ballOf(g)).shooter) : 0.62, wide = throwing(g) ? TOLERANCE : 0.16;
  const glass = get().touch;
  const text = g.over ? (!g.b ? `${us} of ${game.shots}` : us === them ? 'A draw. Nobody has to do the dishes.' : us > them ? 'You won this one' : `${other} won this one`)
    : g.result ? SAID[g.result as Exclude<Result, ''>] : g.shotAt ? '' : mine && walks ? 'Your ball' : mine ? (throwing(g) ? `Look at the hoop, hold ${glass ? 'Throw' : 'Space'}, let go in the green` : `Look where it should go, hold ${glass ? 'Shoot' : 'Space'}, let go`)
    : g.kind === 'penalties' ? (glass ? 'In goal: dive or jump' : 'In goal: A and D dive, W jumps') : g.kind === 'one_on_one' ? `${glass ? 'Jump' : 'Space to jump'}, just as the ball leaves` : `${other}'s ball`;
  return (
    <div className="game" data-testid="game">
      <p>{g.b ? <>You <b>{us}</b>, {other} <b>{them}</b></> : <><b>{us}</b> in</>}{!g.over && <span className="quiet"> ({left} {left === 1 ? 'ball' : 'balls'} to go)</span>}</p>
      <p className="said" role="status">{text}</p>
      {mine && !walks && !g.shotAt && !g.over && <div className="strength"><b style={{ left: `${(good - wide) * 100}%`, width: `${wide * 200}%` }} /><i ref={bar} /></div>}
    </div>
  );
}
