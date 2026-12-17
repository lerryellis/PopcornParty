'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const ADJECTIVES = [
  'wobbly','sneaky','cosmic','buttery','cursed','soggy','chaotic','haunted',
  'fuzzy','spooky','grumpy','slimy','bouncy','crunchy','zesty','wiggly',
  'dramatic','suspicious','invisible','electric','ancient','tiny','sleepy',
  'frantic','melted','crispy','fluffy','damp','magical','stinky',
];

const NOUNS = [
  'popcorn','projector','cinema','reel','curtain','usher','ticket','snack',
  'remote','couch','blanket','credits','sequel','reboot','cameo','spoiler',
  'cliffhanger','montage','director','subplot','flashback','jumpcut','blooper',
  'trailer','clapboard','dolby','intermission','matinee','screening','dimmer',
];

function funRoomId(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(Math.random() * 90) + 10;
  return `${adj}-${noun}-${num}`;
}

export default function Home() {
  const router = useRouter();
  const [joinCode, setJoinCode] = useState('');

  const startParty = () => {
    const roomId = funRoomId();
    router.push(`/party/${roomId}?host=true`);
  };

  const joinParty = () => {
    const code = joinCode.trim();
    if (code) router.push(`/party/${code}`);
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 relative overflow-hidden">
      {/* Background radial glow */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(250,204,21,0.08)_0%,_transparent_70%)]" />

      {/* Floating popcorn decorations */}
      <div className="absolute top-10 left-8 text-4xl opacity-20 rotate-[-12deg]">🍿</div>
      <div className="absolute top-24 right-12 text-3xl opacity-15 rotate-12">🎬</div>
      <div className="absolute bottom-16 left-16 text-3xl opacity-15 rotate-6">🎥</div>
      <div className="absolute bottom-24 right-8 text-4xl opacity-20 rotate-[-8deg]">🍿</div>

      <div className="relative z-10 w-full max-w-lg text-center">
        {/* Logo */}
        <div className="mb-2 flex items-center justify-center gap-2">
          <span className="text-5xl">🍿</span>
        </div>
        <h1 className="text-5xl font-black tracking-tight text-white mb-1">
          Popcorn<span className="text-[#FACC15]">Party</span>
        </h1>
        <p className="text-[#94A3B8] text-sm uppercase tracking-widest mb-8">
          Private Movie Nights
        </p>

        {/* Hero copy */}
        <div className="mb-10">
          <p className="text-2xl font-bold text-white leading-tight mb-2">
            Your movies. Your crew.<br />
            <span className="text-[#FACC15]">Mics on.</span>
          </p>
          <p className="text-[#94A3B8] text-base">
            Drop any video file. Send a Ticket. Watch in sync with live voice & chat.
          </p>
        </div>

        {/* CTA buttons */}
        <div className="space-y-3 mb-8">
          <button
            onClick={startParty}
            className="w-full py-4 rounded-xl font-bold text-lg text-black bg-[#FACC15] hover:bg-yellow-300 transition-all glow-gold active:scale-[0.98]"
          >
            🎬 Start a Party
          </button>

          <div className="flex gap-2">
            <input
              type="text"
              value={joinCode}
              onChange={e => setJoinCode(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && joinParty()}
              placeholder="Enter ticket code..."
              className="flex-1 px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-[#94A3B8] focus:outline-none focus:border-[#FACC15] transition-colors"
            />
            <button
              onClick={joinParty}
              className="px-5 py-3 rounded-xl font-bold text-[#FACC15] border border-[#FACC15]/40 hover:bg-[#FACC15]/10 transition-colors"
            >
              Join
            </button>
          </div>
        </div>

        {/* Feature pills */}
        <div className="flex flex-wrap justify-center gap-2 text-sm">
          {['🎙 Live voice', '💬 Live chat', '🔄 Synced playback', '🎫 Invite by ticket'].map(f => (
            <span key={f} className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[#94A3B8]">
              {f}
            </span>
          ))}
        </div>
      </div>

      {/* Footer */}
      <p className="absolute bottom-6 text-[#475569] text-xs">
        No uploads. Files stay on your computer.
      </p>
    </main>
  );
}
