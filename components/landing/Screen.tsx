'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import type { FeatureKey } from './slides';

export type ScreenPos = 'hidden' | 'center' | 'left' | 'right' | 'faint';

/** Wireframe cinema screen that plays a small scene for each feature. */
export default function Screen({ pos, scene }: { pos: ScreenPos; scene: FeatureKey | null }) {
  const docked = pos === 'left' || pos === 'right';
  return (
    <div className="screen-wrap" data-pos={pos} aria-hidden={!docked}>
      <div className="screen">
        <svg className="screen-depth" viewBox="0 0 160 110" fill="none" stroke="currentColor" strokeWidth=".25">
          <rect x="1" y="1" width="158" height="96" rx="4" />
        </svg>
        <svg viewBox="0 0 160 110" fill="none" stroke="currentColor" strokeWidth=".3" opacity=".6">
          <rect x="1" y="1" width="158" height="96" rx="4" />
          <rect x="6" y="5" width="148" height="86" rx="1" />
          <circle cx="80" cy="94" r=".8" />
          <path d="M66 97 60 109h40l-6-12" />
        </svg>
        <div className="screen-body">
          {pos === 'center' && scene && <PlayPulse />}
          {docked && scene === 'sync' && <SyncScene />}
          {docked && scene === 'voice' && <VoiceScene />}
          {docked && scene === 'chat' && <ChatScene />}
          {docked && scene === 'ticket' && <TicketScene />}
        </div>
      </div>
    </div>
  );
}

function PlayPulse() {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <span className="halo absolute w-32 h-32 rounded-full bg-current [--halo:.12]" />
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle className="draw" pathLength={1} cx="32" cy="32" r="30" />
        <path className="draw" pathLength={1} d="M26 21v22l18-11z" />
      </svg>
    </div>
  );
}

function SyncScene() {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-[9%] px-[10%]">
      <svg className="w-[13%]" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2">
        <circle className="draw" pathLength={1} cx="32" cy="32" r="30" />
        <path className="draw" pathLength={1} d="M26 21v22l18-11z" />
      </svg>
      <Scrubber className="w-full" />
      <div className="grid grid-cols-3 gap-[6%] w-full">
        {['Kofi', 'Ama', 'Jay'].map((name, i) => (
          <div key={name} className="rise border border-line rounded-md p-[10%]" style={{ '--d': `${0.3 + i * 0.12}s` } as CSSProperties}>
            <p className="font-display uppercase tracking-widest text-xs mb-1.5">{name}</p>
            <Scrubber />
          </div>
        ))}
      </div>
    </div>
  );
}

function Scrubber({ className = '' }: { className?: string }) {
  return (
    <div className={`h-0.5 bg-line ${className}`}>
      <div className="scrub h-full bg-accent" />
    </div>
  );
}

const CREW = [
  { name: 'You', speaking: true },
  { name: 'Kofi', speaking: false },
  { name: 'Ama', speaking: true },
  { name: 'Jay', speaking: false },
];

function VoiceScene() {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-[12%] px-[8%]">
      <div className="flex items-center justify-between w-full h-[34%]">
        {Array.from({ length: 34 }, (_, i) => (
          <span key={i} className={`wave w-0.5 rounded-full ${i % 7 === 3 ? 'bg-accent' : 'bg-current'}`}
            style={{ height: `${28 + 72 * Math.abs(Math.sin(i * 0.63))}%`, '--d': `${-((i * 37) % 23) / 10}s` } as CSSProperties} />
        ))}
      </div>
      <div className="flex justify-center gap-[7%] w-full">
        {CREW.map((m, i) => (
          <div key={m.name} className="rise flex flex-col items-center gap-2" style={{ '--d': `${0.2 + i * 0.1}s` } as CSSProperties}>
            <span className={`relative grid place-items-center w-9 h-9 rounded-full border font-display pt-0.5 ${m.speaking ? 'border-accent' : 'border-line'}`}>
              {m.speaking && <span className="halo absolute inset-0 rounded-full border border-accent" style={{ animationDelay: `${i * 0.5}s` }} />}
              {m.name[0]}
            </span>
            <span className="font-display uppercase tracking-widest text-xs">{m.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const CAPTIONS = [
  { user: 'Kofi', text: 'WAIT did you see the background?!' },
  { user: 'Ama', text: 'NO WAY that plot twist was wild 😂' },
  { user: 'Jay', text: 'Hold up pause it I missed the clue!' },
  { user: 'Naa', text: 'Best movie night ever 🍿🔥' },
];

function ChatScene() {
  const [tick, setTick] = useState(0);
  const [reactions, setReactions] = useState<{ id: number; emoji: string; left: number }[]>([]);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 2200);
    return () => clearInterval(t);
  }, []);

  const react = (emoji: string) =>
    setReactions((prev) => [...prev, { id: Date.now() + Math.random(), emoji, left: 10 + Math.random() * 75 }]);

  const visible = Array.from({ length: Math.min(3, tick + 1) }, (_, i) => tick - Math.min(2, tick) + i);

  return (
    <div className="absolute inset-0 flex flex-col justify-end gap-2 p-[5%]">
      {visible.map((n) => {
        const c = CAPTIONS[n % CAPTIONS.length];
        return (
          <div key={n} className={`bubble max-w-[88%] border border-line rounded-lg px-3 py-1.5 text-xs sm:text-sm ${n % 2 ? 'self-end' : 'self-start'}`}>
            <span className="text-accent font-semibold">{c.user}</span> {c.text}
          </div>
        );
      })}
      <div className="flex justify-center gap-2 pt-1">
        {['😂', '🔥', '🍿', '😱'].map((e) => (
          <button key={e} type="button" onClick={() => react(e)} aria-label={`React with ${e}`}
            className="w-9 h-9 rounded-full border border-line hover:border-accent transition-colors cursor-pointer">{e}</button>
        ))}
      </div>
      {reactions.map((r) => (
        <span key={r.id} className="floaty absolute bottom-14 text-2xl pointer-events-none" style={{ left: `${r.left}%` }}
          onAnimationEnd={() => setReactions((prev) => prev.filter((x) => x.id !== r.id))}>{r.emoji}</span>
      ))}
    </div>
  );
}

function TicketScene() {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div className="relative w-[72%]">
        <svg className="w-full" viewBox="0 0 200 92" fill="none" stroke="currentColor" strokeWidth=".9">
          <path className="draw" pathLength={1} d="M4 2h192a2 2 0 0 1 2 2v30a12 12 0 0 0 0 24v30a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V58a12 12 0 0 0 0-24V4a2 2 0 0 1 2-2z" />
          <path d="M150 6v80" stroke="var(--red)" strokeDasharray="3 3" />
        </svg>
        <div className="rise absolute inset-y-0 left-[11%] flex flex-col justify-center font-display uppercase">
          <span className="text-accent tracking-[.2em] text-xs">Admit crew</span>
          <span className="tracking-[.08em] text-lg sm:text-2xl leading-tight">soggy-<br />cliffhanger-42</span>
        </div>
      </div>
    </div>
  );
}
