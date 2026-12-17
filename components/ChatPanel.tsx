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

export default function ChatPanel({ messages, onSend, username }: ChatPanelProps) {
  const [text, setText] = useState('');
  const feedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = feedRef.current;
    if (el) el.scrollTop = el.scrollHeight;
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
    if (focused) {
      panel.style.backgroundColor = 'rgba(2,6,23,0.98)';
      panel.style.borderColor = 'rgba(250,204,21,0.65)';
      panel.style.boxShadow = '0 18px 48px rgba(0,0,0,0.85)';
    } else {
      panel.style.backgroundColor = 'rgba(15,23,42,0.88)';
      panel.style.borderColor = 'rgba(148,163,184,0.35)';
      panel.style.boxShadow = '0 14px 40px rgba(0,0,0,0.55)';
    }
  };

  return (
    <>
      {/* Floating message feed above the bar */}
      <div
        ref={feedRef}
        className="fixed bottom-20 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-2xl z-30 flex flex-col gap-1.5 overflow-y-auto pointer-events-none"
        style={{ maxHeight: 220, scrollbarWidth: 'none' }}
      >
        {messages.slice(-12).map((msg) => (
          <div
            key={msg.id}
            className="self-start flex items-baseline gap-1.5 px-3 py-1.5 rounded-2xl text-sm leading-snug pointer-events-auto"
            style={{ backgroundColor: 'rgba(0,0,0,0.78)', backdropFilter: 'blur(8px)', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <span className="font-extrabold shrink-0 text-xs" style={{ color: userColor(msg.username) }}>
              {msg.username === username ? 'You' : msg.username}:
            </span>
            <span className="text-white break-words">{msg.text}</span>
          </div>
        ))}
      </div>

      {/* Bottom pill bar */}
      <aside
        id="floatingChatPanel"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-2xl z-40 rounded-full backdrop-blur-xl border overflow-hidden"
        style={{
          backgroundColor: 'rgba(15,23,42,0.88)',
          borderColor: 'rgba(148,163,184,0.35)',
          boxShadow: '0 14px 40px rgba(0,0,0,0.55)',
          transition: 'background-color 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease',
        }}
        onMouseEnter={() => setFocused(true)}
        onMouseLeave={(e) => { if (!e.currentTarget.matches(':focus-within')) setFocused(false); }}
      >
        <form
          className="p-1.5 sm:p-2 flex items-center gap-2"
          onSubmit={(e) => { e.preventDefault(); send(); }}
        >
          <input
            id="chatInput"
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a live message..."
            autoComplete="off"
            maxLength={220}
            aria-label="Live message input"
            className="flex-1 min-w-0 border border-slate-600/80 focus:outline-none rounded-full px-4 sm:px-5 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-400"
            style={{ backgroundColor: 'rgba(15,23,42,0.92)', transition: 'background-color 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease' }}
            onFocus={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.98)';
              e.currentTarget.style.borderColor = '#FACC15';
              e.currentTarget.style.boxShadow = '0 0 0 2px rgba(250,204,21,0.2)';
              setFocused(true);
            }}
            onBlur={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(15,23,42,0.92)';
              e.currentTarget.style.borderColor = '';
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
