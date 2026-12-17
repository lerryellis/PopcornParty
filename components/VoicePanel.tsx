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
    <div className="flex items-center gap-2 px-3 py-2 w-full overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
      {allParticipants.map((p) => (
        <ParticipantChip key={p.socketId} participant={p} isLocal={p.socketId === 'local'} />
      ))}
      <div className="ml-auto shrink-0 pl-2">
        <button
          onClick={onToggleMute}
          className={`text-xs px-3 py-1.5 rounded-full font-semibold transition-all whitespace-nowrap ${
            localMuted
              ? 'bg-[#EF4444]/20 text-[#EF4444] border border-[#EF4444]/40 hover:bg-[#EF4444]/30'
              : 'bg-[#22C55E]/20 text-[#22C55E] border border-[#22C55E]/40 hover:bg-[#22C55E]/30'
          }`}
        >
          {localMuted ? '🔇 Shushed' : '🎙 Live'}
        </button>
      </div>
    </div>
  );
}

function ParticipantChip({ participant, isLocal }: { participant: Participant; isLocal: boolean }) {
  const emoji = getEmoji(participant.username);
  const isMuted = participant.isMuted ?? false;

  return (
    <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full shrink-0 transition-all ${
      isLocal ? 'bg-white/15' : 'bg-white/[0.08] hover:bg-white/[0.12]'
    } ${!isMuted ? 'ring-1 ring-[#22C55E]/50' : ''}`}>
      <span className="text-base">{emoji}</span>
      <span className="text-xs font-medium text-white max-w-[72px] truncate">{participant.username}</span>
      {participant.isHost && <span className="text-[9px] text-[#FACC15] font-bold uppercase">🎬</span>}
      <span className="text-xs">{isMuted ? '🔇' : '🎙'}</span>
    </div>
  );
}
