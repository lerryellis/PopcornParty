'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useFx } from '@/components/fx/Fx';
import { GlitchLabel, GlitchText, GlitchTitle } from '@/components/fx/Glitch';
import Logo from '@/components/fx/Logo';
import DragCursor from '@/components/landing/DragCursor';
import Screen, { type ScreenPos } from '@/components/landing/Screen';
import { FEATURES, LAST, NAV_LABELS } from '@/components/landing/slides';
import { useSlideInput } from '@/components/landing/useSlideInput';
import { funRoomId } from '@/lib/roomId';

const LEAVE_MS = 400;
const CENTER_MS = 1300; // how long the screen holds centre before docking

export default function HomePage() {
  const router = useRouter();
  const { warp, setTheme } = useFx();

  const [index, setIndex] = useState(0);
  const [target, setTarget] = useState(0);
  const [docked, setDocked] = useState(false);
  const [detail, setDetail] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [ticketCode, setTicketCode] = useState('');
  const dockTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const leaveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const leaving = target !== index;
  const feature = FEATURES[index - 1] ?? null;
  const light = detail || index === LAST;

  useEffect(() => {
    setTheme(light ? 'light' : 'dark');
    return () => setTheme('dark');
  }, [light, setTheme]);

  useEffect(() => () => {
    clearTimeout(dockTimer.current);
    clearTimeout(leaveTimer.current);
  }, []);

  const go = useCallback((next: number) => {
    setMenuOpen(false);
    if (next < 0 || next > LAST || next === target) return;
    clearTimeout(dockTimer.current);
    clearTimeout(leaveTimer.current);
    setTarget(next);
    leaveTimer.current = setTimeout(() => {
      setDetail(false);
      setDocked(false);
      setIndex(next);
      dockTimer.current = setTimeout(() => setDocked(true), CENTER_MS);
    }, LEAVE_MS);
  }, [target]);

  useSlideInput(!menuOpen, (dir) => go(target + dir));

  const toggleDetail = useCallback(() => warp(() => setDetail((d) => !d)), [warp]);

  useEffect(() => {
    if (!menuOpen && !detail) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (menuOpen) setMenuOpen(false);
      else toggleDetail();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen, detail, toggleDetail]);

  const startParty = () => {
    const url = `/party/${funRoomId()}?host=true`;
    warp(() => router.push(url));
  };

  const joinParty = (e: FormEvent) => {
    e.preventDefault();
    // Accept a bare room code or a pasted Ticket link
    const code = ticketCode.trim().toLowerCase().replace(/[?#].*$/, '').split('/').filter(Boolean).pop();
    if (code) warp(() => router.push(`/party/${encodeURIComponent(code)}`));
  };

  let screenPos: ScreenPos = 'hidden';
  if (index === LAST) screenPos = 'faint';
  else if (feature) screenPos = !docked || leaving ? 'center' : feature.side === 'left' ? 'right' : 'left';

  return (
    <main className="landing">
      <Screen pos={screenPos} scene={leaving ? null : feature?.key ?? null} />

      <section key={`${index}-${detail}`} className={`slide ${leaving ? 'is-leaving' : ''}`} aria-live="polite">
        {index === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 pb-[6vh]">
            <GlitchTitle as="h1" lines={['Your movies. Your crew.', 'Mics on.']}
              className="text-[clamp(30px,4.6vw,76px)] tracking-[.05em] sm:tracking-[.2em] mb-7" />
            <GlitchText className="text-soft text-base sm:text-xl leading-relaxed mb-[6vh]"
              lines={['Drop in any video file, send a Ticket link,', 'and watch in sync with live voice and chat.']} />
            <div className="rise flex flex-col sm:flex-row gap-3 sm:gap-8" style={{ '--d': '.9s' } as CSSProperties}>
              <button type="button" onClick={startParty} className="btn btn-red gl-hover"><GlitchLabel text="Start a party" /><Chevron /></button>
              <button type="button" onClick={() => go(LAST)} className="btn gl-hover"><GlitchLabel text="I have a ticket" /><Chevron /></button>
            </div>
            <button type="button" onClick={() => go(1)}
              className="gl-hover absolute bottom-0 left-1/2 -translate-x-1/2 flex flex-col items-center gap-3 font-display uppercase tracking-[.15em] text-sm cursor-pointer">
              <GlitchLabel text="Discover PopcornParty" />
              <span className="discover-line block w-px h-[7vh] bg-current" />
            </button>
          </div>
        )}

        {feature && docked && (
          <div className="slide-copy" data-side={feature.side}>
            <p className="rise inline-block font-display uppercase tracking-[.15em] text-accent text-base border-b-4 border-accent mb-4" style={{ '--d': '.1s' } as CSSProperties}>
              Feature 0{index}
            </p>
            <GlitchTitle lines={feature.title} stagger className="text-[clamp(38px,4.4vw,68px)] tracking-[.06em]" />
            {detail && <GlitchText lines={feature.detail} className="text-soft text-base sm:text-lg leading-relaxed mt-5" />}
            <button type="button" onClick={toggleDetail}
              className="rise gl-hover mt-7 sm:mt-9 flex items-center gap-5 font-display uppercase tracking-[.15em] text-base cursor-pointer" style={{ '--d': '.7s' } as CSSProperties}>
              <span className="explore-ring grid place-items-center w-14 h-14 rounded-full border-2 border-accent">
                {detail ? <Cross /> : <Chevron />}
              </span>
              <GlitchLabel text={detail ? 'Close' : 'Explore'} />
            </button>
          </div>
        )}

        {index === LAST && (
          <div className="h-full flex flex-col items-center justify-center text-center pl-12 pr-6 sm:px-16">
            <GlitchTitle lines={['Take your seat']} className="text-[clamp(38px,4.6vw,76px)] tracking-[.14em] mb-5" />
            <GlitchText className="text-soft text-base sm:text-xl leading-relaxed mb-10"
              lines={['Start a room of your own,', 'or enter the code from your Ticket.']} />
            <button type="button" onClick={startParty} className="rise btn btn-solid" style={{ '--d': '.6s' } as CSSProperties}>
              <GlitchLabel text="Start a party" />
            </button>
            <form onSubmit={joinParty} className="rise flex items-end gap-4 mt-10 w-full max-w-md" style={{ '--d': '.75s' } as CSSProperties}>
              <input type="text" value={ticketCode} onChange={(e) => setTicketCode(e.target.value)} aria-label="Ticket code or link"
                placeholder="wobbly-popcorn-47" autoCapitalize="none" autoComplete="off" spellCheck={false} className="field select-text" />
              <button type="submit" disabled={!ticketCode.trim()} className="btn btn-red btn-sm gl-hover"><GlitchLabel text="Join" /></button>
            </form>
          </div>
        )}
      </section>

      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 md:px-[8%] h-20 pointer-events-none">
        <button type="button" onClick={() => go(0)} aria-label="PopcornParty, back to start" className="pointer-events-auto cursor-pointer"><Logo /></button>
        <div className="flex items-center gap-5 pointer-events-auto">
          {target > 0 && target < LAST && (
            <button type="button" onClick={startParty} className="rise btn btn-solid btn-sm" style={{ '--d': '.2s' } as CSSProperties}><GlitchLabel text="Start a party" /></button>
          )}
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Open menu" className="p-3 -mr-3 cursor-pointer">
            <svg width="4" height="18" fill="currentColor"><circle cx="2" cy="2" r="1.8" /><circle cx="2" cy="9" r="1.8" /><circle cx="2" cy="16" r="1.8" /></svg>
          </button>
        </div>
      </header>

      {target > 0 && <Rail target={target} onGo={go} />}
      <DragCursor used={target > 1} />

      {menuOpen && (
        <div className="menu flex flex-col justify-center px-10 md:px-[18%]" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" autoFocus onClick={() => setMenuOpen(false)} aria-label="Close menu" className="absolute top-7 right-5 md:right-[8%] p-2 cursor-pointer"><Cross /></button>
          <ul className="space-y-1">
            {NAV_LABELS.map((label, i) => (
              <li key={label} className="rise" style={{ '--d': `${0.25 + i * 0.07}s` } as CSSProperties}>
                <button type="button" onClick={() => go(i)} aria-current={i === target}
                  className="gl-hover flex items-baseline gap-5 font-display uppercase tracking-[.08em] text-[clamp(28px,6.5vh,56px)] leading-tight cursor-pointer">
                  <span className="text-accent text-base tracking-[.15em]">0{i}</span><GlitchLabel text={label} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </main>
  );
}

function Rail({ target, onGo }: { target: number; onGo: (i: number) => void }) {
  return (
    <nav aria-label="Sections" className="rise absolute z-20 left-5 md:left-[8%] top-1/2 -mt-[23vh] h-[46vh] w-3">
      <span className="absolute left-1/2 inset-y-0 w-px -translate-x-1/2 bg-line" />
      <span className="rail-fill absolute left-1/2 inset-y-0 w-px -ml-px bg-current" style={{ transform: `scaleY(${(target - 1) / (LAST - 1)})` }} />
      {NAV_LABELS.slice(1).map((label, i) => {
        const active = i + 1 === target;
        return (
          <button key={label} type="button" onClick={() => onGo(i + 1)} aria-label={label} aria-current={active}
            className="group absolute -left-2 w-7 h-7 -mt-3.5 grid place-items-center cursor-pointer" style={{ top: `${(i / (LAST - 1)) * 100}%` }}>
            <span className={`w-2 h-2 rounded-full border transition-all duration-300 ${active ? 'bg-accent border-accent scale-125' : i + 1 < target ? 'bg-current border-current' : 'border-current group-hover:scale-150'}`} />
            <span className="hidden md:block pointer-events-none absolute left-9 whitespace-nowrap font-display uppercase tracking-[.15em] text-sm opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="text-accent mr-2">0{i + 1}</span>{label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

function Chevron() {
  return <svg width="6" height="9" viewBox="0 0 6 9" fill="none" stroke="currentColor" strokeWidth="1.4" className="-mt-0.5" aria-hidden><path d="m1 1 3.5 3.5L1 8" /></svg>;
}

function Cross() {
  return <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="m2 2 12 12M14 2 2 14" /></svg>;
}
