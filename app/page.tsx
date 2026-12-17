"use client";

import { useState, useEffect, FormEvent } from "react";
import { useRouter } from "next/navigation";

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
function funRoomId() {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(Math.random() * 90) + 10;
  return `${adj}-${noun}-${num}`;
}

const SAMPLE_CAPTIONS = [
  { user: "Kofi", color: "#FACC15", text: "WAIT did you see the background?!" },
  { user: "Ama",  color: "#38BDF8", text: "NO WAY that plot twist was wild 😂" },
  { user: "Jay",  color: "#FB7185", text: "Hold up pause it I missed the clue!" },
  { user: "Naa",  color: "#4ADE80", text: "Best movie night ever 🍿🔥" },
];

const CREW = [
  { name: "You",  initials: "YO", bg: "#FACC15", fg: "#0F172A", speaking: true  },
  { name: "Kofi", initials: "KF", bg: "#38BDF8", fg: "#0F172A", speaking: false },
  { name: "Ama",  initials: "AM", bg: "#FB7185", fg: "#FFFFFF", speaking: true  },
  { name: "Jay",  initials: "JY", bg: "#4ADE80", fg: "#0F172A", speaking: false },
];

export default function HomePage() {
  const router = useRouter();
  const [ticketCode, setTicketCode] = useState("");
  const [captionIndex, setCaptionIndex] = useState(0);
  const [reactions, setReactions] = useState<{ id: number; emoji: string; left: string }[]>([]);

  useEffect(() => {
    const timer = setInterval(() => setCaptionIndex((p) => (p + 1) % SAMPLE_CAPTIONS.length), 3200);
    return () => clearInterval(timer);
  }, []);

  const triggerReaction = (emoji: string) => {
    const id = Date.now() + Math.random();
    const left = `${15 + Math.floor(Math.random() * 70)}%`;
    setReactions((prev) => [...prev, { id, emoji, left }]);
    setTimeout(() => setReactions((prev) => prev.filter((r) => r.id !== id)), 1800);
  };

  const handleStartParty = () => router.push(`/party/${funRoomId()}?host=true`);

  const handleJoinParty = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = ticketCode.trim().toLowerCase();
    if (cleaned) router.push(`/party/${cleaned}`);
  };

  const activeCaption = SAMPLE_CAPTIONS[captionIndex];

  return (
    <main className="min-h-screen w-full bg-[#0F172A] text-white relative overflow-hidden">
      {/* Spotlight glow */}
      <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[900px] h-[520px] rounded-full blur-2xl"
        style={{ background: "radial-gradient(ellipse at center, rgba(250,204,21,0.14) 0%, transparent 70%)" }} />

      {/* Nav */}
      <header className="relative z-20 max-w-6xl mx-auto px-6 py-5 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🍿</span>
          <span className="text-xl font-black tracking-tight">
            Popcorn<span className="text-[#FACC15]">Party</span>
          </span>
        </div>
        <span className="hidden sm:flex items-center gap-2 text-xs font-medium text-[#94A3B8] bg-white/5 border border-white/10 px-3 py-1.5 rounded-full">
          <span className="h-2 w-2 rounded-full bg-[#EF4444] live-badge" />
          No uploads · Files stay local
        </span>
      </header>

      {/* Hero grid */}
      <section className="relative z-10 max-w-6xl mx-auto px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">

        {/* Left: copy + CTAs */}
        <div className="lg:col-span-5 space-y-6">
          <p className="inline-block text-xs font-bold uppercase tracking-widest text-[#FACC15] bg-[#FACC15]/10 border border-[#FACC15]/30 px-3 py-1 rounded-full">
            Private Movie Nights
          </p>

          <h1 className="text-4xl sm:text-5xl font-black tracking-tight leading-tight">
            Your movies.<br />
            Your crew.<br />
            <span className="text-[#FACC15]">Mics on.</span>
          </h1>

          <p className="text-[#94A3B8] text-base leading-relaxed">
            Drop any video file from your computer, send a Ticket link, and watch in sync with live voice and chat.
          </p>

          <div className="space-y-3">
            <button type="button" onClick={handleStartParty}
              className="w-full py-3.5 px-5 rounded-xl font-extrabold text-base text-[#0F172A] bg-[#FACC15] hover:bg-yellow-300 transition-colors cursor-pointer active:scale-[0.98]">
              🎬 Start a Party
            </button>
            <form onSubmit={handleJoinParty} className="flex gap-2">
              <input type="text" value={ticketCode} onChange={(e) => setTicketCode(e.target.value)}
                placeholder="wobbly-popcorn-47..."
                className="flex-1 px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-[#475569] focus:outline-none focus:border-[#FACC15] transition-colors" />
              <button type="submit"
                className="px-5 py-3 rounded-xl font-bold text-[#FACC15] bg-[#FACC15]/10 border border-[#FACC15]/40 hover:bg-[#FACC15]/20 transition-colors cursor-pointer">
                Join
              </button>
            </form>
          </div>

          <div className="flex flex-wrap gap-2 text-xs text-[#CBD5E1]">
            {["🎙 Live voice","💬 Live chat","🔄 Synced playback","🎫 Invite by ticket"].map((f) => (
              <span key={f} className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10">{f}</span>
            ))}
          </div>
        </div>

        {/* Right: live preview card */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl bg-[#111827] border border-white/15 overflow-hidden shadow-2xl hover:scale-[1.01] transition-transform duration-500">

            {/* Window chrome */}
            <div className="px-4 py-3 bg-[#0B1220] border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-[#EF4444]" />
                <span className="h-3 w-3 rounded-full bg-[#FACC15]" />
                <span className="h-3 w-3 rounded-full bg-[#22C55E]" />
                <span className="ml-2 text-xs font-semibold text-[#94A3B8]">
                  Room: <span className="text-white">soggy-cliffhanger-42</span>
                </span>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#EF4444]/20 text-[#FCA5A5] border border-[#EF4444]/40 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444] live-badge" />
                LIVE · 4 Watching
              </span>
            </div>

            {/* Video stage */}
            <div className="relative h-72 sm:h-80 flex flex-col items-center justify-center p-6 text-center overflow-hidden"
              style={{ background: "linear-gradient(135deg, #1E293B 0%, #0F172A 50%, #172554 100%)" }}>
              <div className="text-5xl mb-3 animate-bounce">🎬</div>
              <p className="text-lg font-bold text-white">Now Playing: local_movie_file.mp4</p>
              <p className="text-xs text-[#94A3B8] mt-1">Synced directly from host device · 0:42:18</p>

              {/* Floating reactions */}
              {reactions.map((r) => (
                <span key={r.id} style={{ left: r.left }}
                  className="pointer-events-none absolute bottom-14 text-2xl animate-bounce">{r.emoji}</span>
              ))}

              {/* Live caption */}
              <div className="mt-5 px-4 py-2 rounded-lg border border-white/15 text-sm font-medium inline-flex items-center gap-2"
                style={{ backgroundColor: "#000000" }}>
                <span style={{ color: activeCaption.color }} className="font-bold shrink-0">{activeCaption.user}:</span>
                <span className="text-white">{activeCaption.text}</span>
              </div>
            </div>

            {/* Reactions + crew strip */}
            <div className="px-4 py-3 bg-[#0B1220] border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {["😂","🔥","🍿","😱"].map((emoji) => (
                  <button key={emoji} type="button" onClick={() => triggerReaction(emoji)}
                    className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm cursor-pointer transition-colors">
                    {emoji}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                {CREW.map((member) => (
                  <div key={member.name} className="flex items-center gap-1.5">
                    <span
                      style={{
                        backgroundColor: member.bg,
                        color: member.fg,
                        boxShadow: member.speaking ? `0 0 0 2px #0B1220, 0 0 0 4px #22C55E` : "none",
                      }}
                      className="w-7 h-7 rounded-full text-[11px] font-black inline-flex items-center justify-center transition-all">
                      {member.initials}
                    </span>
                    <span className="hidden sm:inline text-xs text-[#CBD5E1]">{member.name}</span>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>
      </section>
    </main>
  );
}
