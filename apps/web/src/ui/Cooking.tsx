import { recipeById, type CookStep } from '@s2t/shared';
import { useEffect, useRef, useState } from 'react';
import { wish } from '../net/session';
import { get, useStore } from '../store';
import { serverNow } from '../world';

/** The current step of the dish. One chops on the beat, the other minds the heat. The partner's steps are shown, not played. */
export function Cooking() {
  const c = useStore((s) => s.cooking), partner = useStore((s) => s.partner);
  const r = c && recipeById(c.recipe), step = r?.steps[c!.step];
  if (!c || !r || !step) return null;
  return (
    <section className="cook" aria-label={r.name}>
      <p><b>{step.label}</b><span>{r.name}, step {c.step + 1} of {r.steps.length}</span></p>
      {c.mine ? (step.game === 'beats' ? <Beats key={c.step} step={step} n={c.step} at={c.stepAt} /> : <Heat key={c.step} step={step} n={c.step} at={c.stepAt} />) : <p className="quiet">{partner?.name ?? 'Your partner'} has this one.</p>}
    </section>
  );
}
const seconds = (at: number) => (serverNow() - at) / 1000;
/** Runs until the step is over, then reports how it went. The server decides what that is worth. */
function useStep(step: CookStep, n: number, at: number, frame: (t: number, dt: number) => void, score: () => number) {
  const fns = useRef({ frame, score });
  useEffect(() => { fns.current = { frame, score }; });
  useEffect(() => {
    let id = 0, last = performance.now(), sent = false;
    const go = () => {
      const now = performance.now(), t = seconds(at);
      fns.current.frame(t, (now - last) / 1000);
      last = now;
      if (t > step.seconds + 0.15 && !sent) { sent = true; wish('cook_step', { step: n, score: Math.min(1, Math.max(0, fns.current.score())) }); }
      if (!sent) id = requestAnimationFrame(go);
    };
    go();
    return () => { cancelAnimationFrame(id); };
  }, [step, n, at]);
}
function useSpace(down: () => void, up: () => void = () => {}) {
  const fns = useRef({ down, up });
  useEffect(() => { fns.current = { down, up }; });
  useEffect(() => {
    const d = (e: KeyboardEvent | MouseEvent) => { if (e instanceof KeyboardEvent ? e.code === 'Space' && !e.repeat : e.button === 0 && !get().touch) { if (e instanceof KeyboardEvent) e.preventDefault(); fns.current.down(); } };
    const u = (e: KeyboardEvent | MouseEvent) => { if (e instanceof KeyboardEvent ? e.code === 'Space' : e.button === 0) fns.current.up(); };
    for (const [k, f] of [['keydown', d], ['mousedown', d], ['keyup', u], ['mouseup', u]] as const) addEventListener(k, f as EventListener);
    return () => { for (const [k, f] of [['keydown', d], ['mousedown', d], ['keyup', u], ['mouseup', u]] as const) removeEventListener(k, f as EventListener); };
  }, []);
}
function Beats({ step, n, at }: { step: CookStep; n: number; at: number }) {
  const hits = useRef(new Set<number>()), misses = useRef(0), [t, setT] = useState(0), [, draw] = useState(0);
  const beat = (i: number) => 0.6 + (i * (step.seconds - 1)) / (step.count - 1);
  useStep(step, n, at, (now) => { setT(now); }, () => (hits.current.size - misses.current * 0.25) / step.count);
  useSpace(() => {
    const now = seconds(at), i = Math.round(((now - 0.6) / (step.seconds - 1)) * (step.count - 1));
    if (now < 0) return;
    if (i >= 0 && i < step.count && !hits.current.has(i) && Math.abs(beat(i) - now) < 0.19) hits.current.add(i); else misses.current++;
    draw((v) => v + 1);
  });
  return (
    <>
      <div className="track">{Array.from({ length: step.count }, (_, i) => <i key={i} className={hits.current.has(i) ? 'hit' : beat(i) < t - 0.19 ? 'miss' : ''} style={{ left: `${(beat(i) / step.seconds) * 100}%` }} />)}<em style={{ left: `${Math.min(100, Math.max(0, (t / step.seconds) * 100))}%` }} /></div>
      <p className="quiet">{get().touch ? 'Tap Cook' : 'Press Space, or click,'} as the knife passes each mark.</p>
    </>
  );
}
function Heat({ step, n, at }: { step: CookStep; n: number; at: number }) {
  const s = useRef({ heat: 0.2, on: false, good: 0, all: 0 }), [, draw] = useState(0);
  const band = (t: number) => 0.58 + 0.12 * Math.sin(t * 0.9 + n);
  useStep(step, n, at, (t, dt) => {
    const h = s.current;
    if (t < 0) { draw((v) => v + 1); return; }
    h.heat = Math.min(1, Math.max(0, h.heat + (h.on ? 0.42 : -0.3) * dt));
    if (t > 1.5) { h.all += dt; if (Math.abs(h.heat - band(t)) < 0.13) h.good += dt; }
    draw((v) => v + 1);
  }, () => s.current.good / Math.max(0.01, s.current.all));
  useSpace(() => { s.current.on = true; }, () => { s.current.on = false; });
  const t = Math.max(0, seconds(at));
  return (
    <>
      <div className="track heat"><b style={{ left: `${(band(t) - 0.13) * 100}%`, width: '26%' }} /><em style={{ left: `${s.current.heat * 100}%` }} /></div>
      <p className="quiet">Hold {get().touch ? 'Cook' : 'Space, or the mouse button,'} to turn up the heat. Stay inside the band.</p>
    </>
  );
}
