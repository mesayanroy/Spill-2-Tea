import { CITIES, CITY_IDS, STATES, type StateId } from '@s2t/shared/city';
import { useEffect, useRef, useState } from 'react';
import { Country } from '../city/Country';
import { autoQuality, chosenQuality } from '../quality';
import { Flight } from './Flight';
import './landing.css';

const wide = Math.round((CITIES.kolkata.half * 2) / 100) / 10;
const states = (Object.keys(STATES) as StateId[]).map((s) => ({ name: STATES[s], cities: CITY_IDS.filter((id) => CITIES[id].state === s).map((id) => CITIES[id].name) }));
/** The first page: a drawing of the city that becomes the city as one scrolls. `open` is when Play was pressed and the menu lies over it. */
export default function Landing({ open, onPlay }: { open: boolean; onPlay: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), page = useRef<HTMLElement>(null), flight = useRef<Flight | null>(null), [ready, setReady] = useState(false), [plain, setPlain] = useState(false);
  useEffect(() => {
    let f: Flight; try { f = new Flight(canvas.current!, chosenQuality() ?? autoQuality() ?? 'medium'); } catch { setPlain(true); return; } // no 3D here: the page still says everything
    flight.current = f; Object.assign(window, { flight: f }); void f.ready.then(() => { setReady(true); }); return () => { flight.current = null; f.dispose(); };
  }, []);
  useEffect(() => {
    const el = page.current!, read = () => { const p = el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight); if (flight.current) flight.current.wanted = open ? 1 : p; el.style.setProperty('--paper', String(Math.max(0, 1 - Math.max(0, p - 0.385) / 0.05))); };
    read(); el.addEventListener('scroll', read, { passive: true }); return () => { el.removeEventListener('scroll', read); };
  }, [open, ready]);
  const play = <button className="primary" onClick={onPlay}>Play</button>;
  return (
    <>
      <canvas ref={canvas} className={`flight${ready ? ' on' : ''}`} aria-hidden data-testid="flight" />
      <main ref={page} className={`landing${open ? ' open' : ''}${plain ? ' plainly' : ''}`} inert={open}>
        <div className="veils" aria-hidden><i /><i /></div>
        <nav><span>Spill 2 Tea</span>{play}</nav>
        <section className="first"><h1>Spill 2 Tea</h1><p>One house for the two of you, in a city you can walk out into. For couples who live far apart.</p><div className="choices">{play}</div><p className="down">Scroll, and the drawing stands up</p></section>
        <section><h2>First, a plan</h2><p>This is Kolkata, {wide} kilometres from edge to edge. The house with the colours is yours.</p></section>
        <section><h2>Then, a city</h2><p>Bungalows and towers, bazaars and gardens, a river and its great bridge. It is the same city for both of you, down to the car at the crossing.</p></section>
        <section><h2>The shops are open</h2><p>Coffee for two, sarees, a sofa, a haircut, a doctor. Each of you pays with coins you earned yourself, and what you buy waits on your shelf at home.</p></section>
        <section><h2>Go somewhere together</h2><p>Hail a yellow taxi or an auto, ride the bus, take the coach into the hills. Or buy two tickets, pass security and fly. Your phone is in your pocket for the pictures.</p></section>
        <section className="far"><h2>Six cities, four states</h2><div><Country here="kolkata" /><ul>{states.map((s) => <li key={s.name}><b>{s.cities.join(', ')}</b>{s.name}</li>)}</ul></div></section>
        <section className="last"><h2>Home by evening</h2><p>The gate is open and the lamps are lit. One of you makes the home, the other comes in with the room code. Nobody else ever can.</p><div className="choices">{play}</div></section>
      </main>
    </>
  );
}
