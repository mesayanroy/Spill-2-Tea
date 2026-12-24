import { AVATARS, CODE_LENGTH, normaliseCode } from '@s2t/shared';
import { useState, type FormEvent } from 'react';
import { createHome, enter, joinHome } from '../net/session';
import { useStore } from '../store';

export function Start() {
  const lost = useStore((s) => s.error);
  const [mode, setMode] = useState<'create' | 'join' | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [avatar, setAvatar] = useState('');
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(lost);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!avatar) { setError('Choose who you want to be.'); return; }
    if (!adult) { setError('Please confirm that you are 18 or over.'); return; }
    setBusy(true); setError(null);
    try { await (mode === 'create' ? createHome(name, avatar) : joinHome(code, name, avatar)); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  };

  return (
    <main className="start">
      <header>
        <h1>Spill 2 Tea</h1>
        <p>One house. Two cities.</p>
      </header>
      {error && <p className="error" role="alert">{error}</p>}
      {!mode ? (
        <div className="choices">
          <button className="primary" onClick={() => setMode('create')}>Create our home</button>
          <button onClick={() => setMode('join')}>I have a room code</button>
        </div>
      ) : (
        <form onSubmit={(e) => void submit(e)}>
          {mode === 'join' && (
            <label>Room code
              <input className="code" value={code} onChange={(e) => setCode(normaliseCode(e.target.value).slice(0, CODE_LENGTH))} required minLength={CODE_LENGTH} autoFocus autoComplete="off" spellCheck={false} placeholder="ABC234" />
            </label>
          )}
          <label>Your name
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={24} autoFocus={mode === 'create'} autoComplete="nickname" />
          </label>
          <fieldset>
            <legend>Who are you in the house?</legend>
            <div className="people">
              {AVATARS.map((a) => (
                <label key={a.id} className={a.id === avatar ? 'person on' : 'person'}>
                  <input type="radio" name="avatar" value={a.id} checked={a.id === avatar} onChange={() => setAvatar(a.id)} />
                  <span className="pic"><img src={`/avatars/thumbs/${a.id}.webp`} alt="" loading="lazy" /></span>
                  <span>{a.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="check"><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} /> I am 18 or over</label>
          <div className="choices">
            <button className="primary" disabled={busy}>{busy ? 'Opening the door…' : mode === 'create' ? 'Create our home' : 'Come home'}</button>
            <button type="button" onClick={() => { setMode(null); setError(null); }}>Back</button>
          </div>
        </form>
      )}
    </main>
  );
}

export function Notice() {
  const { phase, error } = useStore();
  return (
    <main className="start notice">
      {phase === 'entering' && <p>Opening the door…</p>}
      {phase === 'replaced' && <><h1>You are home in another window</h1><p>The house is open somewhere else with your key.</p><button className="primary" onClick={() => void enter()}>Use this window</button></>}
      {phase === 'lost' && <><h1>The connection dropped</h1><p>{error ?? 'Your place in the house is kept.'}</p><button className="primary" onClick={() => void enter()}>Go back in</button></>}
    </main>
  );
}
