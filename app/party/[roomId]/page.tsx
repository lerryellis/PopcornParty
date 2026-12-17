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

  const { socket } = useSocket();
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
    setUseR2(resolvedR2);
    setUsername(name);
    setJoined(true);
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
    router.push('/');
  };

  // === Join screen ===
  if (!joined) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4 bg-[#0F172A]">
        <div className="w-full max-w-sm">
          <div className="text-center mb-8">
            <span className="text-4xl">🍿</span>
            <h1 className="text-2xl font-black text-white mt-2">
              {isHost ? 'Start Your Party' : 'Join the Party'}
            </h1>
            <p className="text-[#94A3B8] text-sm mt-1">
              Room <span className="text-[#FACC15] font-mono">{roomId}</span>
            </p>
          </div>

          <div className="space-y-3">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !isEllis && handleJoin()}
              placeholder="Your name..."
              maxLength={30}
              autoFocus
              className="w-full px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-[#475569] focus:outline-none focus:border-[#FACC15] transition-colors"
            />

            {/* Ellis (host only) gets a transport picker */}
            {isHost && isEllis && nameInput.trim() ? (
              <div className="space-y-2">
                <p className="text-xs text-[#94A3B8] text-center pt-1">Choose streaming mode</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleJoin(false)}
                    className="py-3.5 rounded-xl font-bold text-white border border-white/20 hover:border-[#38BDF8]/60 hover:bg-[#38BDF8]/10 transition-all text-sm"
                  >
                    🔗 P2P
                    <span className="block text-[10px] font-normal text-[#94A3B8] mt-0.5">Direct · stays local</span>
                  </button>
                  <button
                    onClick={() => handleJoin(true)}
                    className="py-3.5 rounded-xl font-bold text-white border border-white/20 hover:border-[#FACC15]/60 hover:bg-[#FACC15]/10 transition-all text-sm"
                  >
                    ☁️ Cloudflare R2
                    <span className="block text-[10px] font-normal text-[#94A3B8] mt-0.5">Upload · scales to 10+</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => handleJoin()}
                disabled={!nameInput.trim()}
                className="w-full py-3.5 rounded-xl font-bold text-black bg-[#FACC15] hover:bg-yellow-300 disabled:opacity-40 transition-all"
              >
                {isHost ? '🎬 Open the Projector' : '🎫 Take My Seat'}
              </button>
            )}
          </div>

          {/* Mode hint for non-Ellis hosts */}
          {isHost && !isEllis && nameInput.trim() && R2_CONFIGURED && (
            <p className="text-center text-[10px] text-[#475569] mt-3">
              ☁️ Will stream via Cloudflare R2
            </p>
          )}
        </div>
      </main>
    );
  }

  const hostReady = isHost && !!file;
  const guestReady = !isHost && (R2_ENABLED ? !!guestVideoUrl : true);
  const showPlayer = hostReady || guestReady;
  const uploadActive = isHost && R2_ENABLED && uploading;

  // === Main party room ===
  return (
    <div className="h-screen flex flex-col bg-[#0F172A] overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 bg-[#0F172A]/80 backdrop-blur-sm flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-xl">🍿</span>
          <span className="font-black text-white hidden sm:block">
            Popcorn<span className="text-[#FACC15]">Party</span>
          </span>
          <span className="text-[#475569] text-sm hidden sm:block">·</span>
          <span className="font-mono text-xs text-[#94A3B8] bg-white/5 px-2 py-1 rounded-md">
            {roomId}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-[#94A3B8]">👥 {participants.length + 1}</span>
          <button
            onClick={() => setShowTicket(true)}
            className="text-xs px-3 py-1.5 rounded-full border border-[#FACC15]/40 text-[#FACC15] hover:bg-[#FACC15]/10 transition-colors"
          >
            🎫 Ticket
          </button>
          <button
            onClick={handleLeave}
            className="text-xs px-3 py-1.5 rounded-full border border-white/20 text-[#94A3B8] hover:border-[#EF4444]/50 hover:text-[#EF4444] transition-colors"
          >
            Leave
          </button>
        </div>
      </header>

      {/* Theater workspace */}
      <main className="flex-1 w-full px-2 sm:px-3 pb-2.5 pt-1 flex flex-col min-h-0 overflow-hidden">
        <section className="w-full flex-1 flex flex-col min-h-0 bg-black/60 backdrop-blur-xl border border-slate-700/80 rounded-[24px] p-2 sm:p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.45)] overflow-hidden">

          {/* Video stage */}
          <div className="flex-1 min-h-0 relative">
            {isHost && !file ? (
              <div
                onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleDrop}
                className={`h-full rounded-[18px] border-2 border-dashed flex flex-col items-center justify-center gap-4 cursor-pointer transition-all ${
                  isDragOver ? 'border-[#FACC15] bg-[#FACC15]/5' : 'border-[#FACC15]/30 hover:border-[#FACC15]/60 bg-black/30'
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
                <div className="text-5xl">{isDragOver ? '🎬' : '🍿'}</div>
                <div className="text-center px-4">
                  <p className="text-white font-semibold mb-1">Drop your movie here</p>
                  <p className="text-[#475569] text-sm">or click to browse · any video file</p>
                </div>
                {R2_ENABLED ? (
                  <span className="text-xs text-[#FACC15]/60 border border-dashed border-[#FACC15]/30 px-4 py-1.5 rounded-full">
                    Uploads to Cloudflare R2 · streams to everyone
                  </span>
                ) : (
                  <span className="text-xs text-[#FACC15]/60 border border-dashed border-[#FACC15]/30 px-4 py-1.5 rounded-full">
                    File stays on your computer
                  </span>
                )}
              </div>
            ) : uploadActive ? (
              <div className="h-full rounded-[18px] bg-black/30 flex flex-col items-center justify-center gap-6 px-8">
                <div className="text-4xl">📡</div>
                <div className="w-full max-w-sm">
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-white font-medium">{file?.name}</span>
                    <span className="text-[#FACC15]">{progress}%</span>
                  </div>
                  <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#FACC15] rounded-full transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="text-[#94A3B8] text-xs mt-3 text-center">
                    Uploading to Cloudflare R2 · your crew will start streaming once done
                  </p>
                </div>
                {uploadError && <p className="text-[#EF4444] text-sm">{uploadError}</p>}
              </div>
            ) : showPlayer ? (
              <div className="h-full rounded-[18px] overflow-hidden">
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
              <div className="h-full rounded-[18px] overflow-hidden">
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
          <div className="bg-[#0F172A]/75 backdrop-blur-xl border border-slate-700/80 rounded-[18px] mt-2 shrink-0">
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
