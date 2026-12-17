'use client';

import { useEffect, useRef, useState } from 'react';

export interface ChatMessage {
  id: string;
  text: string;
  username: string;
  timestamp: number;
}

interface ChatPanelProps {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  username: string;
}

const USER_COLORS = ['#FACC15','#38BDF8','#FB7185','#4ADE80','#C084FC','#F97316','#2DD4BF'];

function userColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return USER_COLORS[Math.abs(h) % USER_COLORS.length];
}

const FADE_AFTER_MS = 4000;
const GONE_AFTER_MS = 5200;

export default function ChatPanel({ messages, onSend, username }: ChatPanelProps) {
  const [text, setText] = useState('');
  const [logOpen, setLogOpen] = useState(false);
  // Track which message ids have faded
  const [fadedIds, setFadedIds] = useState<Set<string>>(new Set());
  const [goneIds, setGoneIds] = useState<Set<string>>(new Set());
  const logRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, logOpen]);

  // Start fade timer for each new message
  useEffect(() => {
    messages.forEach((msg) => {
      if (timersRef.current.has(msg.id)) return;
      const t1 = setTimeout(() => {
        setFadedIds((prev) => new Set(prev).add(msg.id));
      }, FADE_AFTER_MS);
      const t2 = setTimeout(() => {
        setGoneIds((prev) => new Set(prev).add(msg.id));
      }, GONE_AFTER_MS);
      // store both; just reuse key with t2 since t1 fires first
      timersRef.current.set(msg.id, t2);
      // keep t1 alive — no cleanup needed, it's fire-and-forget
      void t1;
    });
  }, [messages]);

  const send = () => {
    const t = text.trim();
    if (!t) return;
    onSend(t);
    setText('');
  };

  const setFocused = (focused: boolean) => {
    const panel = document.getElementById('floatingChatPanel');
    if (!panel) return;
    panel.style.backgroundColor = focused ? 'rgba(2,6,23,0.92)' : 'rgba(15,23,42,0.72)';
    panel.style.boxShadow = focused ? '0 18px 48px rgba(0,0,0,0.75)' : '0 14px 40px rgba(0,0,0,0.45)';
  };

  // Only show messages that haven't been fully removed yet
  const visibleCaptions = messages.filter((m) => !goneIds.has(m.id)).slice(-6);

  return (
    <>
      {/* Fading cinema captions above bar */}
      <div
        className="fixed bottom-20 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-2xl z-30 flex flex-col gap-1.5 pointer-events-none"
        style={{ scrollbarWidth: 'none' }}
      >
        {visibleCaptions.map((msg) => (
          <div
            key={msg.id}
            className="self-start flex items-baseline gap-1.5 px-3 py-1.5 rounded-2xl text-sm leading-snug"
            style={{
              backgroundColor: 'rgba(0,0,0,0.78)',
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255,255,255,0.08)',
              opacity: fadedIds.has(msg.id) ? 0 : 1,
              transition: fadedIds.has(msg.id) ? 'opacity 1.2s ease' : 'opacity 0.2s ease',
            }}
          >
            <span className="font-extrabold shrink-0 text-xs" style={{ color: userColor(msg.username) }}>
              {msg.username === username ? 'You' : msg.username}:
            </span>
            <span className="text-white break-words">{msg.text}</span>
          </div>
        ))}
      </div>

      {/* Full chat log — slides up when open */}
      <div
        className="fixed left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-2xl z-30"
        style={{
          bottom: logOpen ? '76px' : '76px',
          maxHeight: logOpen ? '260px' : '0px',
          overflow: 'hidden',
          transition: 'max-height 0.3s ease',
          pointerEvents: logOpen ? 'auto' : 'none',
        }}
      >
        <div
          ref={logRef}
          className="flex flex-col gap-1 p-3 overflow-y-auto"
          style={{
            maxHeight: '260px',
            backgroundColor: 'rgba(2,6,23,0.88)',
            backdropFilter: 'blur(16px)',
            borderRadius: '16px 16px 0 0',
            scrollbarWidth: 'none',
          }}
        >
          {messages.length === 0 && (
            <p className="text-slate-500 text-xs text-center py-4">No messages yet</p>
          )}
          {messages.map((msg) => (
            <div key={msg.id} className="flex items-baseline gap-1.5 text-sm">
              <span className="font-extrabold shrink-0 text-xs" style={{ color: userColor(msg.username) }}>
                {msg.username === username ? 'You' : msg.username}:
              </span>
              <span className="text-slate-200 break-words">{msg.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom pill bar */}
      <aside
        id="floatingChatPanel"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-2xl z-40 backdrop-blur-xl overflow-hidden"
        style={{
          backgroundColor: 'rgba(15,23,42,0.72)',
          border: 'none',
          borderRadius: logOpen ? '0 0 999px 999px' : '999px',
          boxShadow: '0 14px 40px rgba(0,0,0,0.45)',
          transition: 'background-color 0.25s ease, box-shadow 0.25s ease, border-radius 0.3s ease',
        }}
        onMouseEnter={() => setFocused(true)}
        onMouseLeave={(e) => { if (!e.currentTarget.matches(':focus-within')) setFocused(false); }}
      >
        <form
          className="p-1.5 sm:p-2 flex items-center gap-2"
          onSubmit={(e) => { e.preventDefault(); send(); }}
        >
          {/* Log toggle */}
          <button
            type="button"
            onClick={() => setLogOpen((o) => !o)}
            className="shrink-0 w-9 h-9 flex items-center justify-center rounded-full transition active:scale-95"
            style={{ backgroundColor: 'rgba(255,255,255,0.08)', color: logOpen ? '#FACC15' : '#94A3B8' }}
            title={logOpen ? 'Hide chat log' : 'Show chat log'}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path d="M2 3h12a1 1 0 0 1 0 2H2a1 1 0 0 1 0-2zm0 4h9a1 1 0 0 1 0 2H2a1 1 0 0 1 0-2zm0 4h7a1 1 0 0 1 0 2H2a1 1 0 0 1 0-2z"/>
            </svg>
          </button>

          <input
            id="chatInput"
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Say something…"
            autoComplete="off"
            maxLength={220}
            aria-label="Live message input"
            className="flex-1 min-w-0 focus:outline-none rounded-full px-4 sm:px-5 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-400"
            style={{ backgroundColor: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', transition: 'background-color 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease' }}
            onFocus={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.98)';
              e.currentTarget.style.borderColor = '#FACC15';
              e.currentTarget.style.boxShadow = '0 0 0 2px rgba(250,204,21,0.2)';
              setFocused(true);
            }}
            onBlur={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.07)';
              e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)';
              e.currentTarget.style.boxShadow = '';
              setFocused(false);
            }}
          />
          <button
            type="submit"
            disabled={!text.trim()}
            className="px-5 py-2.5 rounded-full font-extrabold text-xs sm:text-sm shadow-md active:scale-95 transition cursor-pointer shrink-0 disabled:opacity-40"
            style={{ backgroundColor: '#FACC15', color: '#0F172A' }}
          >
            Send
          </button>
        </form>
      </aside>
    </>
  );
}
