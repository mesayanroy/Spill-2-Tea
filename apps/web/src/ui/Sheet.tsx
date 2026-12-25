import { useEffect, useRef, type ReactNode } from 'react';
import { set } from '../store';

export const close = (): void => { set({ panel: null, result: null, unwrapped: null, rate: null }); };

export function Sheet({ title, children, onClose = close, wide, side, plan, bar }: { /** Choices next to the title. */ bar?: ReactNode; /** As wide as the window allows. */ plan?: boolean; title: string; children: ReactNode; onClose?: (() => void) | null; wide?: boolean; /** Leaves the picture free on the left. */ side?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <section ref={ref} className={`sheet${wide ? ' wide' : ''}${side ? ' side' : ''}${plan ? ' whole' : ''}`} role="dialog" aria-label={title} tabIndex={-1}>
      <header><h2>{title}</h2>{bar}{onClose && <button onClick={onClose}>Close</button>}</header>
      {children}
    </section>
  );
}
