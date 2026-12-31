'use client';

import { useEffect, useRef } from 'react';

/** Ring that trails the pointer; also publishes --mx/--my for the screen's tilt. */
export default function DragCursor({ used }: { used: boolean }) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    const root = el?.parentElement;
    if (!el || !root) return;
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0;

    const tick = () => {
      x += (tx - x) * 0.18;
      y += (ty - y) * 0.18;
      el.style.transform = `translate(${x}px, ${y}px)`;
      root.style.setProperty('--mx', (x / window.innerWidth - 0.5).toFixed(3));
      root.style.setProperty('--my', (y / window.innerHeight - 0.5).toFixed(3));
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (!el.classList.contains('is-on')) { x = e.clientX; y = e.clientY; }
      tx = e.clientX;
      ty = e.clientY;
      el.classList.add('is-on');
      el.classList.toggle('is-link', !!(e.target as Element).closest?.('a, button, input'));
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const down = () => el.classList.add('is-down');
    const up = () => el.classList.remove('is-down');
    const leave = () => el.classList.remove('is-on');

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, []);

  return (
    <div ref={ref} className={`cursor ${used ? 'is-used' : ''}`} aria-hidden>
      <div className="cursor-ring absolute -left-5 -top-5 w-10 h-10 rounded-full border border-current opacity-60 grid place-items-center">
        <svg width="4" height="12" fill="currentColor"><circle cx="2" cy="2" r="1.5" /><circle cx="2" cy="10" r="1.5" /></svg>
      </div>
      <p className="cursor-hint absolute top-7 -translate-x-1/2 whitespace-nowrap text-center font-display uppercase tracking-[.15em] text-xs leading-tight opacity-60">
        Drag and slide<br />to navigate
      </p>
    </div>
  );
}
