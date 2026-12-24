import { useEffect, useState } from 'react';
import { Body } from './Body';

export function useBody(id: string | undefined, own: boolean): Body | null {
  const [body, setBody] = useState<Body | null>(null);
  useEffect(() => {
    if (!id) return;
    const stop = new AbortController();
    let mine: Body | null = null;
    Body.load(id, own, stop.signal).then((b) => {
      if (stop.signal.aborted) { b.dispose(); return; }
      mine = b; setBody(b);
    }).catch((e: Error) => { if (e.name !== 'AbortError') console.error('avatar failed to load', e); });
    return () => { stop.abort(); mine?.dispose(); setBody(null); };
  }, [id, own]);
  return body;
}
