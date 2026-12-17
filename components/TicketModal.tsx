'use client';

import { useState } from 'react';

interface TicketModalProps {
  roomId: string;
  onClose: () => void;
}

export default function TicketModal({ roomId, onClose }: TicketModalProps) {
  const [copied, setCopied] = useState(false);
  const url = typeof window !== 'undefined' ? `${window.location.origin}/party/${roomId}` : '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback: select the text
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-[#0F172A] rounded-2xl w-full max-w-md p-6 ticket-dashed relative">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[#475569] hover:text-white transition-colors text-xl"
        >
          ✕
        </button>

        {/* Ticket tear line decoration */}
        <div className="flex items-center gap-2 mb-5">
          <div className="w-8 h-8 rounded-full bg-[#FACC15]/20 flex items-center justify-center text-xl">
            🎫
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Your Party Ticket</h2>
            <p className="text-xs text-[#94A3B8]">Room · {roomId}</p>
          </div>
        </div>

        <p className="text-sm text-[#94A3B8] mb-4">
          Share this link with your crew. They&apos;ll join as guests and their mics will go live.
        </p>

        {/* URL display */}
        <div className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 mb-4 break-all text-sm text-[#FACC15] font-mono">
          {url}
        </div>

        {/* Copy button */}
        <button
          onClick={copy}
          className={`w-full py-3 rounded-xl font-bold text-base transition-all ${
            copied
              ? 'bg-[#22C55E] text-white'
              : 'bg-[#FACC15] text-black hover:bg-yellow-300 glow-gold'
          }`}
        >
          {copied ? '✓ Copied to clipboard!' : '📋 Copy Ticket Link'}
        </button>

        <p className="text-center text-xs text-[#475569] mt-4">
          No sign-up needed · Links expire when the party ends
        </p>
      </div>
    </div>
  );
}
