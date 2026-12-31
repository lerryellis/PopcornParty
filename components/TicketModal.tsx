'use client';

import { useCallback, useEffect, useState } from 'react';
import { GlitchLabel, GlitchTitle } from '@/components/fx/Glitch';

interface TicketModalProps {
  roomId: string;
  onClose: () => void;
}

export default function TicketModal({ roomId, onClose }: TicketModalProps) {
  const [copied, setCopied] = useState(false);
  const [closing, setClosing] = useState(false);
  const url = typeof window !== 'undefined' ? `${window.location.origin}/party/${roomId}` : '';

  // Let the exit transition finish before unmounting
  const close = useCallback(() => {
    setClosing(true);
    setTimeout(onClose, 250);
  }, [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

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
      className={`modal-back fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 ${closing ? 'is-closing' : ''}`}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div role="dialog" aria-modal="true" aria-label="Your party Ticket"
        className="modal-card relative w-full max-w-lg px-6 sm:px-10 py-9 rounded-2xl border border-line bg-[#12172E] text-center">
        <button type="button" onClick={close} aria-label="Close" className="absolute top-4 right-4 p-2 text-soft hover:text-accent transition-colors cursor-pointer">
          <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="m2 2 12 12M14 2 2 14" /></svg>
        </button>

        <p className="font-display uppercase tracking-[.15em] text-accent">Room {roomId}</p>
        <GlitchTitle lines={['Your party ticket']} className="text-3xl sm:text-4xl tracking-[.12em] mt-1 mb-4" />
        <p className="text-sm text-soft mb-6">
          Share this link with your crew. They&apos;ll join as guests and their mics will go live.
        </p>

        <div className="border-y border-dashed border-line py-4 mb-7 break-all text-sm select-all">{url}</div>

        <button type="button" onClick={copy} className="btn btn-solid" aria-live="polite">
          <GlitchLabel key={String(copied)} text={copied ? 'Copied' : 'Copy Ticket link'} />
        </button>

        <p className="text-xs text-soft mt-6">No sign-up needed. Links expire when the party ends.</p>
      </div>
    </div>
  );
}
