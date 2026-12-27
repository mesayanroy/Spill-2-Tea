import { AVATARS, CODE_LENGTH, normaliseCode } from '@s2t/shared';
import { useState, type FormEvent } from 'react';
import { earlier, isGuest, isLocal, signIn, signInWithGoogle, signOut, takeBack } from '../net/account';
import { anotherHome, arrive, createHome, enter, joinHome, leaveAndSignOut } from '../net/session';
import { set, useStore } from '../store';

export function SignIn() {
  const phase = useStore((s) => s.phase), lost = useStore((s) => s.error);
  const [email, setEmail] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(lost);
  const run = async (f: () => Promise<unknown>) => { setBusy(true); setError(null); try { await f(); } catch (e) { setError((e as Error).message); } setBusy(false); };
  return (
    <main className="start">
      <header><h1>Spill 2 Tea</h1><p>One house. Two cities.</p></header>
      {error && <p className="error" role="alert">{error}</p>}
      {phase === 'link_sent' ? <p>We sent a link to {email || 'your address'}. Open it on this device to come in.</p> : (
        <form onSubmit={(e) => { e.preventDefault(); void run(async () => { if ((await signIn(email)) === 'in') await arrive(); else set({ phase: 'link_sent' }); }); }}>
          <label>Your email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus autoComplete="email" /></label>
          {isLocal && <p className="quiet">This is a private test server. It signs you in without checking the address.</p>}
          <div className="choices">
            <button className="primary" disabled={busy}>{isLocal ? 'Sign in' : 'Send me a link'}</button>
            {!isLocal && <button type="button" onClick={() => void run(signInWithGoogle)}>Continue with Google</button>}
          </div>
        </form>
      )}
    </main>
  );
}

export function Start() {
  const lost = useStore((s) => s.error);
  const [invited] = useState(() => { const c = normaliseCode(new URLSearchParams(location.search).get('code') ?? ''); return c.length === CODE_LENGTH ? c : ''; });
  const [mode, setMode] = useState<'create' | 'join' | null>(invited ? 'join' : null);
  const [name, setName] = useState('');
  const [code, setCode] = useState(invited);
  const [avatar, setAvatar] = useState('');
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(lost);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!avatar) { setError('Choose who you want to be.'); return; }
    if (!adult) { setError('Please confirm that you are 18 or over.'); return; }
    setBusy(true); setError(null);
    try { await (mode === 'create' ? createHome({ name, avatar }) : joinHome(code, { name, avatar })); }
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
          {isGuest && earlier().map((k) => <button key={k.key} onClick={() => { takeBack(k); set({ phase: 'checking', error: null }); void arrive(); }}>Back to the home of {k.name}</button>)}
          {!isGuest && <button onClick={() => void signOut().then(() => { set({ phase: 'sign_in', error: null }); })}>Sign out</button>}
          {isGuest && <p className="quiet">One of you creates the home and gets a room code. The other enters it, on any device. Your home stays with this browser, so come back in the same one. To try both people on one computer, open a private window for the second.</p>}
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
  const { phase, error, homeOf, gone } = useStore();
  return (
    <main className="start notice">
      {(phase === 'entering' || phase === 'checking') && <p>Opening the door…</p>}
      {phase === 'asking' && <><h1>You are at the door</h1><p>Your partner has been asked to let you in. This page opens by itself.</p></>}
      {phase === 'replaced' && <><h1>You are home in another window</h1><p>The house is open somewhere else with your key.{isGuest && ' To be your partner on this same computer, open this page in a private window.'}</p><button className="primary" onClick={() => void enter()}>Use this window</button></>}
      {phase === 'left' && (
        <>
          <h1>{gone === 'room' ? 'You have left the room' : 'You are taking a break'}</h1>
          <p>{gone === 'room' ? 'Your partner is still in it, so you can come back. If they leave as well, the home ends and everything in it is lost.' : 'Everything stays as it is, and you are asleep in bed until you come back.'}</p>
          <div className="choices"><button className="primary" onClick={() => void enter()}>Go back in</button>{isGuest ? <button onClick={anotherHome}>Open another home</button> : <button onClick={() => void leaveAndSignOut()}>Sign out</button>}</div>
          {isGuest && <p className="quiet">Another home is for a new start, or for a room code from your partner. The key to the home of {homeOf} stays in this browser.</p>}
        </>
      )}
      {phase === 'lost' && <><h1>The connection dropped</h1><p>{error ?? 'Your place in the house is kept.'}</p><button className="primary" onClick={() => void enter()}>Go back in</button></>}
    </main>
  );
}
