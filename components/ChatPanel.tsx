'use client';

import { useEffect, useRef, useState, useCallback } from 'react';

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

const MIN_W = 260;
const MIN_H = 260;
const DEFAULT_W = 330;
const DEFAULT_H = 520;
const DEFAULT_TOP = 72;
const DEFAULT_RIGHT = 16;

export default function ChatPanel({ messages, onSend, username }: ChatPanelProps) {
  const [text, setText] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [, forceRender] = useState(0);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const posRef = useRef({ top: DEFAULT_TOP, right: DEFAULT_RIGHT, left: -1, width: DEFAULT_W, height: DEFAULT_H });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    const id = setInterval(() => forceRender((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  const applyPos = useCallback(() => {
    const el = panelRef.current;
    if (!el) return;
    const p = posRef.current;
    el.style.width = `${p.width}px`;
    el.style.height = `${p.height}px`;
    el.style.top = `${p.top}px`;
    if (p.left >= 0) {
      el.style.left = `${p.left}px`;
      el.style.right = 'auto';
    } else {
      el.style.right = `${p.right}px`;
      el.style.left = 'auto';
    }
  }, []);

  const clamp = useCallback(() => {
    const el = panelRef.current;
    if (!el) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = el.getBoundingClientRect();
    const w = Math.min(Math.max(rect.width, MIN_W), vw - 16);
    const h = Math.min(Math.max(rect.height, MIN_H), vh - 16);
    const left = Math.max(8, Math.min(rect.left, vw - w - 8));
    const top = Math.max(8, Math.min(rect.top, vh - h - 8));
    posRef.current = { top, left, right: -1, width: w, height: h };
    applyPos();
  }, [applyPos]);

  const reset = useCallback(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    posRef.current = {
      top: DEFAULT_TOP,
      right: DEFAULT_RIGHT,
      left: -1,
      width: Math.min(DEFAULT_W, vw - 24),
      height: Math.min(DEFAULT_H, vh - DEFAULT_TOP - 16),
    };
    applyPos();
  }, [applyPos]);

  const dragState = useRef({ active: false, ox: 0, oy: 0 });

  const onDragDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const el = panelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    posRef.current.left = rect.left;
    posRef.current.right = -1;
    applyPos();
    dragState.current = { active: true, ox: e.clientX - rect.left, oy: e.clientY - rect.top };
    e.currentTarget.setPointerCapture(e.pointerId);
  }, [applyPos]);

  const onDragMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.active) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const { width, height } = posRef.current;
    const left = Math.max(8, Math.min(e.clientX - dragState.current.ox, vw - width - 8));
    const top = Math.max(8, Math.min(e.clientY - dragState.current.oy, vh - height - 8));
    posRef.current.left = left;
    posRef.current.top = top;
    applyPos();
  }, [applyPos]);

  const onDragUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    dragState.current.active = false;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch (_) {}
  }, []);

  const resizeState = useRef({ active: false, sx: 0, sy: 0, sw: 0, sh: 0, sl: 0, st: 0 });

  const onResizeDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const el = panelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    posRef.current.left = rect.left;
    posRef.current.right = -1;
    applyPos();
    resizeState.current = { active: true, sx: e.clientX, sy: e.clientY, sw: rect.width, sh: rect.height, sl: rect.left, st: rect.top };
    e.currentTarget.setPointerCapture(e.pointerId);
  }, [applyPos]);

  const onResizeMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizeState.current.active) return;
    const { sx, sy, sw, sh, sl, st } = resizeState.current;
    const maxW = Math.max(MIN_W, window.innerWidth - sl - 8);
    const maxH = Math.max(MIN_H, window.innerHeight - st - 8);
    posRef.current.width = Math.min(Math.max(sw + (e.clientX - sx), MIN_W), maxW);
    posRef.current.height = Math.min(Math.max(sh + (e.clientY - sy), MIN_H), maxH);
    applyPos();
  }, [applyPos]);

  const onResizeUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    resizeState.current.active = false;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch (_) {}
  }, []);

  useEffect(() => {
    window.addEventListener('resize', clamp);
    return () => window.removeEventListener('resize', clamp);
  }, [clamp]);

  const send = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setText('');
  };

  return (
    <div
      ref={panelRef}
      style={{
        position: 'fixed',
        top: DEFAULT_TOP,
        right: DEFAULT_RIGHT,
        width: DEFAULT_W,
        height: DEFAULT_H,
        zIndex: 40,
        minWidth: MIN_W,
        minHeight: MIN_H,
      }}
      className="flex flex-col bg-[#0F172A]/95 backdrop-blur-xl border border-slate-600/80 rounded-[24px] shadow-[0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden"
    >
      {/* Drag handle header */}
      <div
        onPointerDown={onDragDown}
        onPointerMove={onDragMove}
        onPointerUp={onDragUp}
        onPointerCancel={onDragUp}
        className="px-3.5 py-2.5 border-b border-slate-700/70 flex items-center justify-between gap-2 bg-[#0F172A]/80 shrink-0 cursor-grab active:cursor-grabbing select-none touch-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <svg className="w-4 h-4 text-slate-400 shrink-0" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="3.5" r="1.3" /><circle cx="11" cy="3.5" r="1.3" />
            <circle cx="5" cy="8" r="1.3" /><circle cx="11" cy="8" r="1.3" />
            <circle cx="5" cy="12.5" r="1.3" /><circle cx="11" cy="12.5" r="1.3" />
          </svg>
          <span className="font-semibold text-sm text-white truncate">💬 Live Chat</span>
        </div>
        <button
          onClick={reset}
          className="px-2 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-[11px] font-semibold text-slate-300 hover:text-[#FACC15] border border-slate-600/70 transition cursor-pointer"
        >
          Reset
        </button>
      </div>

      {/* Message list */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3" style={{ scrollbarWidth: 'none' }}>
        {messages.length === 0 && (
          <p className="text-center text-[#475569] text-sm mt-6">The peanut gallery is quiet… for now 🍿</p>
        )}
        {messages.map((msg) => (
          <div key={msg.id} className={`flex flex-col ${msg.username === username ? 'items-end' : 'items-start'}`}>
            <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
              msg.username === username
                ? 'bg-[#FACC15] text-black rounded-br-sm'
                : 'bg-white/10 text-white rounded-bl-sm'
            }`}>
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
      <div className="p-2.5 bg-[#0F172A]/75 border-t border-slate-700/70 shrink-0 flex gap-2">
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
        >↑</button>
      </div>

      {/* Resize handle */}
      <div
        onPointerDown={onResizeDown}
        onPointerMove={onResizeMove}
        onPointerUp={onResizeUp}
        onPointerCancel={onResizeUp}
        className="absolute bottom-0 right-0 w-6 h-6 cursor-nwse-resize touch-none flex items-end justify-end p-1 z-10 group"
      >
        <svg className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#FACC15] transition" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M14 6L6 14M14 10.5L10.5 14" />
        </svg>
      </div>
    </div>
  );
}
