import { useEffect } from 'react';
import { placeName, setGoal } from '../player/guide';
import { set, useStore } from '../store';
import { cityOf } from './focus';

/** The partner has put a pin on a map, at home or in a city, and asks me to come. */
export function Meeting() {
  const { meet, asked, panel, zone } = useStore();
  useEffect(() => { if (!meet) return; const t = setTimeout(() => { set({ meet: null }); }, 30_000); return () => { clearTimeout(t); }; }, [meet]);
  if (!meet || asked || panel) return null;
  const name = meet.name ?? placeName(meet.x, meet.z), there = meet.zone ?? '', here = there === zone;
  return (
    <div className="asked" role="alertdialog" aria-label="Come here" data-testid="meet">
      <p>{meet.from} would like you to come. Place: {name}{!here && there && `, in ${cityOf(there)}`}{!here && !there && ', at home'}.</p>
      <div className="choices">{here ? <><button className="primary" onClick={() => { const goal = { x: meet.x, z: meet.z, name }; if (zone) set({ goal, start: null }); else setGoal(goal); set({ meet: null }); }}>Show me the way</button><button onClick={() => { set({ meet: null }); }}>Not now</button></> : <button className="primary" onClick={() => { set({ meet: null }); }}>All right</button>}</div>
    </div>
  );
}
