import { SETS, SET_IDS, objectById, stationOf, type SetId } from '@s2t/shared';
import { useEffect } from 'react';
import { wish } from '../net/session';
import { sfx } from '../sound/make';
import { play, setVolume } from '../sound/out';
import { set, useStore } from '../store';
import { live } from '../world';
import { Sheet } from './Sheet';

const NAMES: Record<SetId, string> = { tv: 'Television', speaker_1: 'Music', gramophone: 'Gramophone' };
export function Volume({ label = 'Volume' }: { label?: string }) {
  const volume = useStore((s) => s.volume);
  return <label className="slide"><span>{label}</span><input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => { setVolume(Number(e.target.value)); }} aria-valuetext={volume ? `${Math.round(volume * 100)} percent` : 'silent'} /></label>;
}

/** F: the remote control. What one of the two chooses, both see and hear. */
export function Remote() {
  const { remote, sets, partner, touch } = useStore(), now = sets[remote], { stations } = SETS[remote], station = stationOf(remote, now.station);
  const here = SET_IDS.filter((id) => objectById(id)!.room === objectById(remote)!.room);
  const tune = (id: string) => { play(sfx('zap'), { gain: 0.1 }); wish('tune', { set: remote, station: id }); };
  const by = (n: number) => { tune(stations[(stations.indexOf(station) + n + stations.length) % stations.length]!.id); };
  const off = () => { for (const id of SETS[remote].with) if (live.on.get(id)) wish('power', { object: id, on: false }); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => { const n = /^Digit([1-9])$/.exec(e.code)?.[1], s = n && stations[Number(n) - 1]; if (s) tune(s.id); };
    addEventListener('keydown', key); return () => { removeEventListener('keydown', key); };
  });
  return (
    <Sheet title={NAMES[remote]} side>
      {here.length > 1 && <div className="tabs" role="tablist">{here.map((id) => <button key={id} role="tab" aria-selected={id === remote} onClick={() => { set({ remote: id }); }}>{NAMES[id]}</button>)}</div>}
      <div className="wardrobe">
        <ul className="stations" data-testid="stations">
          {stations.map((s, i) => (
            <li key={s.id}><button aria-pressed={now.on && s.id === station.id} onClick={() => { tune(s.id); }}><b>{i + 1}</b><span>{s.name}<small>{s.about}</small></span></button></li>
          ))}
        </ul>
      </div>
      <footer className="tuner">
        <div className="choices">
          {now.on ? <button onClick={off}>Turn it off</button> : <button className="primary" onClick={() => { tune(station.id); }}>Turn it on</button>}
          <button onClick={() => { by(-1); }}>Previous</button><button onClick={() => { by(1); }}>Next</button>
        </div>
        <Volume label="Volume for you" />
        <p className="quiet">{partner ? `${partner.name} sees and hears the same station.` : 'You will both see and hear the same station.'}{!touch && ' F puts the remote away.'}</p>
      </footer>
    </Sheet>
  );
}
