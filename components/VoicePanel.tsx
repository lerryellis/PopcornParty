'use client';

export interface Participant {
  userId: string;
  username: string;
  socketId: string;
  isHost?: boolean;
  isMuted?: boolean;
}

const EMOJIS = ['🎬', '🍿', '🎥', '🎭', '🌟', '🦁', '🐸', '🎩', '🦊', '🐧', '🦄', '🌈'];

function getEmoji(username: string): string {
  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = username.charCodeAt(i) + ((hash << 5) - hash);
  }
  return EMOJIS[Math.abs(hash) % EMOJIS.length];
}

interface VoicePanelProps {
  participants: Participant[];
  localMuted: boolean;
  onToggleMute: () => void;
  localUsername: string;
  isHost: boolean;
}

export default function VoicePanel({
  participants,
  localMuted,
  onToggleMute,
  localUsername,
  isHost,
}: VoicePanelProps) {
  const allParticipants: Participant[] = [
    { userId: 'local', username: localUsername, socketId: 'local', isHost, isMuted: localMuted },
    ...participants,
  ];

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <h2 className="text-sm font-bold text-[#FACC15] uppercase tracking-wider">🎙 Voice</h2>
        <button
          onClick={onToggleMute}
          className={`text-xs px-3 py-1.5 rounded-full font-medium transition-all ${
            localMuted
              ? 'bg-[#EF4444]/20 text-[#EF4444] border border-[#EF4444]/40 hover:bg-[#EF4444]/30'
              : 'bg-[#22C55E]/20 text-[#22C55E] border border-[#22C55E]/40 hover:bg-[#22C55E]/30'
          }`}
        >
          {localMuted ? '🔇 Shushed' : '🎙 Live'}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-hide p-3 space-y-2">
        {allParticipants.map((p) => (
          <ParticipantCard key={p.socketId} participant={p} isLocal={p.socketId === 'local'} />
        ))}
      </div>
    </div>
  );
}

function ParticipantCard({ participant, isLocal }: { participant: Participant; isLocal: boolean }) {
  const emoji = getEmoji(participant.username);
  const isMuted = participant.isMuted ?? false;

  return (
    <div
      className={`flex items-center gap-3 p-2.5 rounded-xl transition-all ${
        isLocal ? 'bg-white/10' : 'bg-white/5 hover:bg-white/8'
      }`}
    >
      {/* Avatar with optional speaking ring */}
      <div
        className={`relative w-9 h-9 rounded-full flex items-center justify-center text-lg bg-[#1E293B] flex-shrink-0 ${
          !isMuted ? 'ring-2 ring-[#22C55E]/40' : ''
        }`}
      >
        {emoji}
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-white truncate">
          {participant.username}
          {isLocal && <span className="text-[#94A3B8] text-xs ml-1">(you)</span>}
        </p>
        {participant.isHost && (
          <p className="text-xs text-[#FACC15]">Projectionist</p>
        )}
      </div>

      <span className="text-base flex-shrink-0" title={isMuted ? 'Shushed' : 'Mic on'}>
        {isMuted ? '🔇' : '🎙'}
      </span>
    </div>
  );
}
