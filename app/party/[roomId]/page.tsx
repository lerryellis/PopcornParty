'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { v4 as uuidv4 } from 'uuid';
import { useSocket } from '@/lib/useSocket';
import { useWebRTC } from '@/lib/useWebRTC';
import { useR2Upload } from '@/lib/useR2Upload';
import VideoPlayer, { SyncEvent } from '@/components/VideoPlayer';
import VoicePanel, { Participant } from '@/components/VoicePanel';
import ChatPanel, { ChatMessage } from '@/components/ChatPanel';
import TicketModal from '@/components/TicketModal';
import { useFx } from '@/components/fx/Fx';
import { GlitchLabel, GlitchTitle } from '@/components/fx/Glitch';
import Logo from '@/components/fx/Logo';

const R2_CONFIGURED = process.env.NEXT_PUBLIC_R2_ENABLED === 'true';

export default function PartyRoom() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();

  const roomId = params.roomId as string;
  const isHost = searchParams.get('host') === 'true';

  const [username, setUsername] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [joined, setJoined] = useState(false);
  const [userId] = useState(() => uuidv4());

  // Transport mode: null = not yet chosen (Ellis gets to pick), true = R2, false = P2P
  const [useR2, setUseR2] = useState<boolean | null>(null);
  const isEllis = nameInput.trim().toLowerCase() === 'ellis';
  // Derived: true when we know the mode
  const R2_ENABLED = useR2 === true;

  const [file, setFile] = useState<File | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [guestVideoUrl, setGuestVideoUrl] = useState<string | null>(null);

  const [participants, setParticipants] = useState<Participant[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [syncEvents, setSyncEvents] = useState<SyncEvent[]>([]);

  const [showTicket, setShowTicket] = useState(false);
  const appendChunkRef = useRef<((chunk: ArrayBuffer) => void) | null>(null);

  const { warp, setCalm } = useFx();
  const { socket } = useSocket();

  useEffect(() => {
    setCalm(joined);
    return () => setCalm(false);
  }, [joined, setCalm]);
  const { upload, progress, uploading, error: uploadError, r2Key } = useR2Upload();

  const { sendVideoChunk, isMuted, toggleMute } = useWebRTC({
    roomId,
    userId,
    isHost,
    socket,
    onVideoChunk: (chunk) => appendChunkRef.current?.(chunk),
  });

  useEffect(() => {
    if (!joined || !socket) return;
    socket.emit('join-room', roomId, userId, username, isHost);
    if (isHost) setShowTicket(true);
    if (!isHost) socket.emit('request-sync', roomId);
    return () => { socket.emit('leave-room'); };
  }, [joined, socket, roomId, userId, username, isHost]);

  useEffect(() => {
    if (!socket) return;

    const handleUserJoined = ({ userId: uid, username: uname, socketId }: { userId: string; username: string; socketId: string }) => {
      setParticipants((prev) => {
        if (prev.find((p) => p.socketId === socketId)) return prev;
        return [...prev, { userId: uid, username: uname, socketId }];
      });
    };

    const handleUserLeft = ({ socketId }: { socketId: string }) => {
      setParticipants((prev) => prev.filter((p) => p.socketId !== socketId));
    };

    const handleRoomState = ({ participants: list, videoUrl }: { participants: Participant[]; playState: unknown; hostSocketId: string; videoUrl?: string }) => {
      setParticipants(list);
      if (!isHost && videoUrl) setGuestVideoUrl(videoUrl);
    };

    const handleChatMessage = (msg: Omit<ChatMessage, 'id'>) => {
      setMessages((prev) => [...prev, { ...msg, id: uuidv4() }]);
    };

    const handleSyncEvent = (event: SyncEvent) => {
      setSyncEvents((prev) => [...prev, event]);
    };

    const handleVideoReady = (videoUrl: unknown) => {
      if (!isHost) setGuestVideoUrl(videoUrl as string);
    };

    const handleSyncResponse = (data: { playState: { playing: boolean; currentTime: number }; videoUrl?: string }) => {
      if (!isHost && data?.videoUrl) setGuestVideoUrl(data.videoUrl);
      if (data?.playState?.currentTime) {
        setSyncEvents((prev) => [...prev, { type: data.playState.playing ? 'play' : 'pause', currentTime: data.playState.currentTime }]);
      }
    };

    socket.on('user-joined', handleUserJoined);
    socket.on('user-left', handleUserLeft);
    socket.on('room-state', handleRoomState);
    socket.on('chat-message', handleChatMessage);
    socket.on('sync-event', handleSyncEvent);
    socket.on('video-ready', handleVideoReady);
    socket.on('sync-response', handleSyncResponse);

    return () => {
      socket.off('user-joined', handleUserJoined);
      socket.off('user-left', handleUserLeft);
      socket.off('room-state', handleRoomState);
      socket.off('chat-message', handleChatMessage);
      socket.off('sync-event', handleSyncEvent);
      socket.off('video-ready', handleVideoReady);
      socket.off('sync-response', handleSyncResponse);
    };
  }, [socket, isHost]);

  useEffect(() => {
    return () => {
      if (r2Key) {
        fetch('/api/r2-delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: r2Key }),
        }).catch(() => {});
      }
    };
  }, [r2Key]);

  const handleJoin = (mode?: boolean) => {
    const name = nameInput.trim();
    if (!name) return;
    // Ellis (host) gets to choose; everyone else auto-uses R2 if configured
    const resolvedR2 = mode !== undefined ? mode : R2_CONFIGURED;
    warp(() => {
      setUseR2(resolvedR2);
      setUsername(name);
      setJoined(true);
    });
  };

  const handleSyncEvent = useCallback(
    (event: SyncEvent) => {
      if (!isHost || !socket) return;
      socket.emit('sync-event', roomId, event);
    },
    [isHost, socket, roomId]
  );

  const handleSendChat = useCallback(
    (text: string) => {
      if (!socket) return;
      const msg = { text, username, timestamp: Date.now() };
      socket.emit('chat-message', roomId, msg);
      setMessages((prev) => [...prev, { ...msg, id: uuidv4() }]);
    },
    [socket, roomId, username]
  );

  const handleFileSelect = async (f: File | null) => {
    if (!f) return;
    setFile(f);
    if (R2_ENABLED) {
      try {
        const url = await upload(f, roomId);
        socket.emit('video-ready', roomId, url);
      } catch {
        // uploadError state is set in useR2Upload
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f && f.type.startsWith('video/')) handleFileSelect(f);
  };

  const handleLeave = () => {
    socket?.emit('leave-room');
    warp(() => router.push('/'));
  };

  // === Join screen ===
  if (!joined) {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center px-6 py-24 text-center">
        <button type="button" onClick={() => warp(() => router.push('/'))} aria-label="Back to PopcornParty home"
          className="absolute top-0 left-5 md:left-[8%] h-20 cursor-pointer">
          <Logo />
        </button>

        <p className="rise font-display uppercase tracking-[.15em] text-accent text-base border-b-4 border-accent mb-5" style={{ '--d': '.1s' } as React.CSSProperties}>
          Room {roomId}
        </p>
        <GlitchTitle as="h1" lines={isHost ? ['Start your party'] : ['Join the party']}
          className="text-[clamp(36px,5vw,72px)] tracking-[.14em] mb-10" />

        <div className="rise w-full max-w-sm flex flex-col items-center gap-9" style={{ '--d': '.6s' } as React.CSSProperties}>
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !(isHost && isEllis) && handleJoin()}
            placeholder="Your name"
            aria-label="Your name"
            maxLength={30}
            autoFocus
            className="field text-center"
          />

          {/* Ellis (host only) gets a transport picker */}
          {isHost && isEllis ? (
            <div className="w-full">
              <p className="text-sm text-soft mb-4">Choose streaming mode</p>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { r2: false, name: 'P2P', note: 'Direct, stays local' },
                  { r2: true, name: 'Cloudflare R2', note: 'Upload, scales to 10+' },
                ].map((m, i) => (
                  <button key={m.name} type="button" onClick={() => handleJoin(m.r2)}
                    className="rise gl-hover rounded-xl border-2 border-line hover:border-accent transition-colors py-4 px-2 cursor-pointer" style={{ '--d': `${i * 0.1}s` } as React.CSSProperties}>
                    <span className="font-display uppercase tracking-[.1em] text-lg"><GlitchLabel text={m.name} /></span>
                    <span className="block text-xs text-soft">{m.note}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => handleJoin()} disabled={!nameInput.trim()} className="btn btn-solid">
              <GlitchLabel text={isHost ? 'Open the projector' : 'Take my seat'} />
            </button>
          )}
        </div>

        {/* Mode hint for non-Ellis hosts */}
        {isHost && !isEllis && nameInput.trim() && R2_CONFIGURED && (
          <p className="text-xs text-soft mt-5">Will stream via Cloudflare R2</p>
        )}
      </main>
    );
  }

  const hostReady = isHost && !!file;
  const guestReady = !isHost && (R2_ENABLED ? !!guestVideoUrl : true);
  const showPlayer = hostReady || guestReady;
  const uploadActive = isHost && R2_ENABLED && uploading;

  // === Main party room ===
  return (
    <div className="h-dvh flex flex-col">
      {/* Header */}
      <header className="rise flex items-center justify-between gap-3 px-4 sm:px-6 h-16 shrink-0" style={{ '--d': '.1s' } as React.CSSProperties}>
        <div className="flex items-center gap-5 min-w-0">
          <span className="hidden sm:block"><Logo /></span>
          <span className="font-display uppercase tracking-[.12em] text-base text-soft truncate pt-1">
            <span className="text-accent mr-2">Room</span>{roomId}
          </span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span className="font-display tracking-[.12em] uppercase text-base text-soft pt-1 mr-1">
            {participants.length + 1}<span className="hidden sm:inline"> watching</span>
          </span>
          <button type="button" onClick={() => setShowTicket(true)} className="btn btn-red btn-sm gl-hover"><GlitchLabel text="Ticket" /></button>
          <button type="button" onClick={handleLeave} className="btn btn-sm gl-hover"><GlitchLabel text="Leave" /></button>
        </div>
      </header>

      {/* Theater workspace: bottom padding keeps the crew strip clear of the chat bar */}
      <main className="flex-1 w-full px-3 sm:px-6 pb-[84px] flex flex-col min-h-0 overflow-hidden">
        <section className="rise w-full flex-1 flex flex-col min-h-0" style={{ '--d': '.25s' } as React.CSSProperties}>

          {/* Video stage */}
          <div className="flex-1 min-h-0 relative">
            {isHost && !file ? (
              <div
                onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleDrop}
                className={`relative h-full rounded-2xl border flex flex-col items-center justify-center gap-6 cursor-pointer transition-colors duration-300 ${
                  isDragOver ? 'border-accent bg-accent/10' : 'border-line hover:border-accent bg-black/20'
                }`}
                onClick={() => document.getElementById('file-input')?.click()}
              >
                <input
                  id="file-input"
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
                />
                <div className="relative grid place-items-center">
                  <span className="halo absolute w-28 h-28 rounded-full bg-accent [--halo:.2]" />
                  <svg width="72" height="72" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.4"
                    className={`transition-transform duration-500 ${isDragOver ? 'scale-125' : ''}`} aria-hidden>
                    <circle className="draw" pathLength={1} cx="32" cy="32" r="30" />
                    <path className="draw" pathLength={1} d="M26 21v22l18-11z" />
                  </svg>
                </div>
                <div className="text-center px-4">
                  <GlitchTitle lines={['Drop your movie here']} className="text-[clamp(26px,3.4vw,46px)] tracking-[.12em] mb-2" />
                  <p className="text-soft text-sm">
                    <button type="button" className="underline underline-offset-4 cursor-pointer">or browse for any video file</button>
                  </p>
                </div>
                <p className="text-xs text-soft">
                  {R2_ENABLED ? 'Uploads to Cloudflare R2 and streams to everyone' : 'The file stays on your computer'}
                </p>
              </div>
            ) : uploadActive ? (
              <div className="h-full rounded-2xl border border-line bg-black/20 flex flex-col items-center justify-center gap-8 px-8">
                <GlitchTitle lines={['Uploading']} className="text-4xl tracking-[.14em]" />
                <div className="w-full max-w-sm">
                  <div className="flex justify-between text-sm mb-2">
                    <span className="truncate mr-4">{file?.name}</span>
                    <span className="text-accent tabular-nums">{progress}%</span>
                  </div>
                  <div className="h-0.5 bg-line">
                    <div
                      className="h-full bg-accent transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="text-soft text-xs mt-4 text-center">
                    Your crew can start watching once this finishes
                  </p>
                </div>
                {uploadError && <p className="text-accent text-sm">{uploadError}</p>}
              </div>
            ) : showPlayer ? (
              <div className="h-full rounded-2xl border border-line overflow-hidden">
                <VideoPlayer
                  isHost={isHost}
                  file={(!R2_ENABLED && isHost) ? (file ?? undefined) : undefined}
                  videoUrl={R2_ENABLED ? (isHost ? undefined : (guestVideoUrl ?? undefined)) : undefined}
                  r2HostUrl={R2_ENABLED && isHost && !uploading ? (guestVideoUrl ?? undefined) : undefined}
                  onSyncEvent={handleSyncEvent}
                  syncEvents={syncEvents}
                  setAppendChunk={(fn) => { appendChunkRef.current = fn; }}
                  isLive={!!file && isHost}
                  sendVideoChunk={!R2_ENABLED ? sendVideoChunk : undefined}
                />
              </div>
            ) : (
              <div className="h-full rounded-2xl border border-line overflow-hidden">
                <VideoPlayer
                  isHost={false}
                  onSyncEvent={handleSyncEvent}
                  syncEvents={syncEvents}
                  setAppendChunk={(fn) => { appendChunkRef.current = fn; }}
                  isLive={false}
                />
              </div>
            )}
          </div>

          {/* Crew mics strip */}
          <div className="mt-2 shrink-0">
            <VoicePanel
              participants={participants}
              localMuted={isMuted}
              onToggleMute={toggleMute}
              localUsername={username}
              isHost={isHost}
            />
          </div>

        </section>
      </main>

      {showTicket && <TicketModal roomId={roomId} onClose={() => setShowTicket(false)} />}
      <ChatPanel messages={messages} onSend={handleSendChat} username={username} />
    </div>
  );
}
