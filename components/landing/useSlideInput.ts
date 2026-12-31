import { useEffect, useRef } from 'react';

const INTERACTIVE = 'a, button, input';
const DRAG_PX = 70;

/** Turns wheel, drag, swipe and arrow keys into next / previous. */
export function useSlideInput(enabled: boolean, onStep: (dir: 1 | -1) => void) {
  const stepRef = useRef(onStep);
  useEffect(() => { stepRef.current = onStep; });

  useEffect(() => {
    if (!enabled) return;
    let lockedUntil = 0;
    let lastWheel = 0;
    let lastDelta = 0;
    let start: { x: number; y: number } | null = null;

    const step = (dir: 1 | -1) => {
      const now = performance.now();
      if (now < lockedUntil) return;
      lockedUntil = now + 900;
      stepRef.current(dir);
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // pinch zoom
      const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      const now = performance.now();
      // Trackpad momentum is a steady run of shrinking deltas: only a pause or a harder push is a new gesture
      const fresh = now - lastWheel > 120 || Math.abs(delta) > Math.abs(lastDelta) * 1.4;
      lastWheel = now;
      lastDelta = delta;
      if (fresh && Math.abs(delta) > 6) step(delta > 0 ? 1 : -1);
    };
    const onDown = (e: PointerEvent) => {
      start = (e.target as Element).closest?.(INTERACTIVE) ? null : { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      start = null;
      const d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      if (Math.abs(d) > DRAG_PX) step(d < 0 ? 1 : -1);
    };
    const onCancel = () => { start = null; };
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as Element).closest?.('input')) return;
      if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key)) step(1);
      else if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) step(-1);
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey);
    };
  }, [enabled]);
}
