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
    <div className="flex items-center gap-2 py-2 px-0.5 w-full overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
      {allParticipants.map((p) => (
        <ParticipantChip key={p.socketId} participant={p} isLocal={p.socketId === 'local'} />
      ))}
      <div className="ml-auto shrink-0 pl-2">
        <button
          onClick={onToggleMute}
          aria-pressed={localMuted}
          className={`btn btn-sm ${
            localMuted
              ? 'btn-red text-accent'
              : ''
          }`}
        >
          {!localMuted && <span className="live-badge w-2 h-2 rounded-full bg-accent -mt-0.5" />}
          {localMuted ? 'Shushed' : 'Mic live'}
        </button>
      </div>
    </div>
  );
}

function ParticipantChip({ participant, isLocal }: { participant: Participant; isLocal: boolean }) {
  const emoji = getEmoji(participant.username);
  const isMuted = participant.isMuted ?? false;

  return (
    <div className={`rise flex items-center gap-2 pl-2 pr-3 h-9 rounded-full border shrink-0 transition-colors ${
      isLocal ? 'border-[#CABAC0]' : 'border-line'
    }`}>
      <span className="text-base">{emoji}</span>
      <span className="text-sm max-w-[96px] truncate">{participant.username}</span>
      {participant.isHost && <span className="font-display uppercase tracking-[.12em] text-xs text-accent pt-0.5">Host</span>}
      <span className={`w-1.5 h-1.5 rounded-full ${isMuted ? 'bg-line' : 'bg-accent live-badge'}`} title={isMuted ? 'Muted' : 'Mic on'} />
    </div>
  );
}
