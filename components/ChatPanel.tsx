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

function relativeTime(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 10) return 'just now';
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

export default function ChatPanel({ messages, onSend, username }: ChatPanelProps) {
  const [text, setText] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [, forceRender] = useState(0);

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Tick relative times every 30s
  useEffect(() => {
    const id = setInterval(() => forceRender((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  const send = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setText('');
  };

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-white/10">
        <h2 className="text-sm font-bold text-[#FACC15] uppercase tracking-wider">💬 Chat</h2>
      </div>

      {/* Message list */}
      <div className="flex-1 overflow-y-auto scrollbar-hide p-3 space-y-3">
        {messages.length === 0 && (
          <p className="text-center text-[#475569] text-sm mt-6">
            The peanut gallery is quiet… for now 🍿
          </p>
        )}
        {messages.map((msg) => (
          <div key={msg.id} className={`flex flex-col ${msg.username === username ? 'items-end' : 'items-start'}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                msg.username === username
                  ? 'bg-[#FACC15] text-black rounded-br-sm'
                  : 'bg-white/10 text-white rounded-bl-sm'
              }`}
            >
              {msg.username !== username && (
                <p className="text-xs font-semibold mb-0.5 text-[#FACC15]">{msg.username}</p>
              )}
              <p className="break-words">{msg.text}</p>
            </div>
            <span className="text-[10px] text-[#475569] mt-1 px-1">{relativeTime(msg.timestamp)}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t border-white/10 flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder="Say something..."
          maxLength={500}
          className="flex-1 px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-sm placeholder:text-[#475569] focus:outline-none focus:border-[#FACC15] transition-colors"
        />
        <button
          onClick={send}
          disabled={!text.trim()}
          className="px-3 py-2 rounded-xl bg-[#FACC15] text-black font-bold text-sm hover:bg-yellow-300 transition-colors disabled:opacity-40"
        >
          ↑
        </button>
      </div>
    </div>
  );
}
