'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import SpaceCanvas, { type Phase } from './SpaceCanvas';

type Theme = 'dark' | 'light';

interface FxApi {
  /** Fly through hyperspace, running `action` (navigation or state change) at full speed. */
  warp: (action: () => void) => void;
  setTheme: (theme: Theme) => void;
  /** Lower the background frame rate, e.g. while a movie is on screen. */
  setCalm: (calm: boolean) => void;
}

const FxContext = createContext<FxApi | null>(null);

export function useFx(): FxApi {
  const ctx = useContext(FxContext);
  if (!ctx) throw new Error('useFx must be used inside <FxProvider>');
  return ctx;
}

const WARP_OUT_MS = 800;
const WARP_IN_MS = 900;

export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function FxProvider({ children }: { children: React.ReactNode }) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [theme, setTheme] = useState<Theme>('dark');
  const [calm, setCalm] = useState(false);
  const [acted, setActed] = useState(false);
  const [isPending, startTransition] = useTransition();
  const busyRef = useRef(false);

  const warp = useCallback((action: () => void) => {
    if (busyRef.current) return;
    if (prefersReducedMotion()) {
      action();
      return;
    }
    busyRef.current = true;
    setPhase('out');
    setTimeout(() => {
      setActed(true);
      startTransition(action);
    }, WARP_OUT_MS);
  }, []);

  // Slow down only once the destination has actually rendered
  useEffect(() => {
    if (!acted || isPending) return;
    setPhase('in');
    const t = setTimeout(() => {
      setPhase('idle');
      setActed(false);
      busyRef.current = false;
    }, WARP_IN_MS);
    return () => clearTimeout(t);
  }, [acted, isPending]);

  const api = useMemo(() => ({ warp, setTheme, setCalm }), [warp]);

  return (
    <FxContext.Provider value={api}>
      <div className="fx-root" data-theme={theme} data-phase={phase}>
        <div className="fx-bg" aria-hidden />
        <div className="fx-bg-light" aria-hidden />
        <SpaceCanvas phase={phase} light={theme === 'light'} calm={calm} />
        <div className="fx-content">{children}</div>
      </div>
    </FxContext.Provider>
  );
}
