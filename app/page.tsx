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

function funRoomId(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(Math.random() * 90) + 10;
  return `${adj}-${noun}-${num}`;
}

const SAMPLE_CAPTIONS = [
  { user: "Kofi", color: "#FACC15", text: "WAIT did you see the background?!" },
  { user: "Ama", color: "#38BDF8", text: "NO WAY that plot twist was wild 😂" },
  { user: "Jay", color: "#FB7185", text: "Hold up pause it I missed the clue!" },
  { user: "Naa", color: "#4ADE80", text: "Best movie night ever 🍿🔥" },
];

const CREW = [
  { name: "You", initials: "YO", bg: "bg-[#FACC15] text-[#0F172A]", speaking: true },
  { name: "Kofi", initials: "KF", bg: "bg-[#38BDF8] text-[#0F172A]", speaking: false },
  { name: "Ama", initials: "AM", bg: "bg-[#FB7185] text-white", speaking: true },
  { name: "Jay", initials: "JY", bg: "bg-[#4ADE80] text-[#0F172A]", speaking: false },
];

export default function HomePage() {
  const router = useRouter();
  const [ticketCode, setTicketCode] = useState("");
  const [captionIndex, setCaptionIndex] = useState(0);
  const [reactions, setReactions] = useState<{ id: number; emoji: string; left: string }[]>([]);

  useEffect(() => {
    const captionTimer = setInterval(() => {
      setCaptionIndex((prev) => (prev + 1) % SAMPLE_CAPTIONS.length);
    }, 3200);
    return () => clearInterval(captionTimer);
  }, []);

  const triggerReaction = (emoji: string) => {
    const id = Date.now() + Math.random();
    const left = `${15 + Math.floor(Math.random() * 70)}%`;
    setReactions((prev) => [...prev, { id, emoji, left }]);
    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 1800);
  };

  const handleStartParty = () => {
    router.push(`/party/${funRoomId()}?host=true`);
  };

  const handleJoinParty = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = ticketCode.trim().toLowerCase();
    if (!cleaned) return;
    router.push(`/party/${cleaned}`);
  };

  const activeCaption = SAMPLE_CAPTIONS[captionIndex];

  return (
    <main className="relative min-h-screen w-full bg-[#0F172A] text-white overflow-hidden">
      {/* Ambient spotlight glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[900px] h-[520px] rounded-full bg-[radial-gradient(ellipse_at_center,_rgba(250,204,21,0.14)_0%,_transparent_70%)] blur-2xl"
      />

      {/* Top Nav */}
      <header className="relative z-20 max-w-7xl mx-auto px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1E293B] border border-[#FACC15]/30 text-2xl shadow-lg">
            🍿
          </span>
          <span className="text-2xl font-black tracking-tight">
            Popcorn<span className="text-[#FACC15]">Party</span>
          </span>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-[#CBD5E1]">
          <span className="h-2 w-2 rounded-full bg-[#EF4444] live-badge" />
          No uploads · Files stay local
        </div>
      </header>

      {/* Main Split Hero */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 pt-8 pb-20 grid lg:grid-cols-12 gap-12 items-center">
        {/* Left: Hero Copy & Actions */}
        <div className="lg:col-span-5 text-center lg:text-left flex flex-col items-center lg:items-start">
          <p className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FACC15]/10 border border-[#FACC15]/30 text-[#FACC15] text-xs font-bold uppercase tracking-widest mb-5">
            Private Movie Nights
          </p>

          <h1 className="text-5xl sm:text-6xl font-black tracking-tight leading-[1.05] mb-5">
            Your movies.
            <br />
            Your crew.
            <br />
            <span className="text-[#FACC15]">Mics on.</span>
          </h1>

          <p className="text-[#94A3B8] text-base sm:text-lg leading-relaxed max-w-md mb-8">
            Drop any video file from your computer, send a Ticket link, and watch in sync with live voice and chat.
          </p>

          {/* CTA Buttons */}
          <div className="w-full max-w-md space-y-3 mb-7">
            <button
              type="button"
              onClick={handleStartParty}
              className="w-full py-4 rounded-2xl font-extrabold text-lg text-[#0F172A] bg-[#FACC15] hover:bg-yellow-300 transition-all glow-gold cursor-pointer active:scale-[0.98]"
            >
              🎬 Start a Party
            </button>

            <form onSubmit={handleJoinParty} className="flex gap-2">
              <input
                type="text"
                value={ticketCode}
                onChange={(e) => setTicketCode(e.target.value)}
                placeholder="wobbly-popcorn-47..."
                className="flex-1 px-4 py-3.5 rounded-2xl bg-white/10 border border-white/20 text-white placeholder:text-[#475569] focus:outline-none focus:border-[#FACC15] transition-colors"
              />
              <button
                type="submit"
                className="px-6 py-3.5 rounded-2xl font-bold text-[#FACC15] border border-[#FACC15]/40 hover:bg-[#FACC15]/10 transition-colors cursor-pointer"
              >
                Join
              </button>
            </form>
          </div>

          {/* Feature Pills */}
          <div className="flex flex-wrap justify-center lg:justify-start gap-2 text-xs font-medium">
            {["🎙 Live voice", "💬 Live chat", "🔄 Synced playback", "🎫 Invite by ticket"].map((f) => (
              <span key={f} className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-[#CBD5E1]">
                {f}
              </span>
            ))}
          </div>
        </div>

        {/* Right: Live Interactive App Preview */}
        <div className="lg:col-span-7">
          <div className="relative rounded-3xl bg-[#111827] border border-white/15 shadow-2xl overflow-hidden transition-transform duration-500 hover:scale-[1.01]">
            {/* Window Top Bar */}
            <div className="flex items-center justify-between px-4 py-3 bg-[#0B1220] border-b border-white/10">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-[#EF4444]" />
                <span className="h-3 w-3 rounded-full bg-[#FACC15]" />
                <span className="h-3 w-3 rounded-full bg-[#22C55E]" />
                <span className="ml-2 text-xs font-semibold text-[#94A3B8]">
                  Room: <span className="text-white">soggy-cliffhanger-42</span>
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#EF4444]/20 text-[#FCA5A5] border border-[#EF4444]/40">
                <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444] live-badge" />
                LIVE · 4 Watching
              </div>
            </div>

            {/* Video Stage Preview */}
            <div className="relative aspect-video bg-gradient-to-br from-[#1E293B] via-[#0F172A] to-[#172554] flex items-center justify-center overflow-hidden">
              <div className="text-center px-6 opacity-90">
                <div className="text-6xl mb-3 animate-bounce">🎬</div>
                <p className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
                  Now Playing: local_movie_file.mp4
                </p>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Synced directly from host device · 0:42:18
                </p>
              </div>

              {/* Floating Emoji Reactions */}
              {reactions.map((r) => (
                <span
                  key={r.id}
                  style={{ left: r.left }}
                  className="pointer-events-none absolute bottom-16 text-3xl animate-bounce"
                >
                  {r.emoji}
                </span>
              ))}

              {/* Live caption overlay */}
              <div className="absolute bottom-14 left-1/2 -translate-x-1/2 w-[90%] max-w-md flex justify-center">
                <div
                  key={captionIndex}
                  className="px-4 py-2 rounded-xl bg-black border border-white/15 shadow-xl text-sm sm:text-base font-medium flex items-center gap-2"
                >
                  <span className="font-extrabold shrink-0" style={{ color: activeCaption.color }}>
                    {activeCaption.user}:
                  </span>
                  <span className="text-white">{activeCaption.text}</span>
                </div>
              </div>

              {/* Mini controls bar */}
              <div className="absolute bottom-0 inset-x-0 px-4 py-3 bg-gradient-to-t from-black/90 to-transparent flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {["😂", "🔥", "🍿", "😱"].map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => triggerReaction(emoji)}
                      className="h-8 w-8 rounded-full bg-white/10 hover:bg-white/25 transition-colors text-sm flex items-center justify-center cursor-pointer"
                      aria-label={`React with ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-black text-[#FACC15] border border-[#FACC15]/40">
                  CC: Live Text ON
                </span>
              </div>
            </div>

            {/* Active Voice Crew Strip */}
            <div className="px-4 py-3 bg-[#0B1220] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {CREW.map((member) => (
                  <div key={member.name} className="flex items-center gap-1.5">
                    <div
                      className={`h-8 w-8 rounded-full text-xs font-black flex items-center justify-center ${member.bg} ${
                        member.speaking ? "ring-2 ring-[#22C55E] ring-offset-2 ring-offset-[#0B1220]" : "opacity-75"
                      }`}
                    >
                      {member.initials}
                    </div>
                    <span className="hidden sm:inline text-xs font-semibold text-[#CBD5E1]">
                      {member.name}
                    </span>
                  </div>
                ))}
              </div>
              <span className="text-[11px] text-[#94A3B8] font-medium">
                Click an emoji above to test reactions
              </span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
