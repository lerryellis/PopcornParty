'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useMediaSource } from '@/lib/useMediaSource';

export interface SyncEvent {
  type: 'play' | 'pause' | 'seek';
  currentTime: number;
}

interface VideoPlayerProps {
  isHost: boolean;
  file?: File;
  // R2 mode: direct URL for host preview or guest playback
  videoUrl?: string;
  r2HostUrl?: string;
  onSyncEvent?: (event: SyncEvent) => void;
  syncEvents?: SyncEvent[];
  setAppendChunk?: (fn: (chunk: ArrayBuffer) => void) => void;
  isLive?: boolean;
  sendVideoChunk?: (chunk: ArrayBuffer) => void;
}

function formatTime(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = Math.floor(secs % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function VideoPlayer({
  isHost,
  file,
  videoUrl,
  onSyncEvent,
  syncEvents = [],
  setAppendChunk,
  isLive = false,
}: VideoPlayerProps) {
  const hostVideoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [hostSrc, setHostSrc] = useState<string | null>(null);
  const suppressSyncRef = useRef(false);

  // Guest MediaSource
  const { attachVideo, appendChunk } = useMediaSource();

  // Give parent access to appendChunk so WebRTC can feed it
  useEffect(() => {
    if (!isHost && setAppendChunk) {
      setAppendChunk(() => appendChunk);
    }
  }, [isHost, appendChunk, setAppendChunk]);

  // Create object URL for host file
  useEffect(() => {
    if (!isHost || !file) return;
    const url = URL.createObjectURL(file);
    setHostSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [isHost, file]);

  // Apply incoming sync events (guests only)
  useEffect(() => {
    if (isHost) return;
    const latest = syncEvents[syncEvents.length - 1];
    if (!latest) return;

    const video = hostVideoRef.current;
    if (!video) return;

    suppressSyncRef.current = true;
    if (latest.type === 'seek' || Math.abs(video.currentTime - latest.currentTime) > 1) {
      video.currentTime = latest.currentTime;
    }
    if (latest.type === 'play') {
      video.play().catch(() => {});
    } else if (latest.type === 'pause') {
      video.pause();
    }
    setTimeout(() => { suppressSyncRef.current = false; }, 200);
  }, [syncEvents, isHost]);

  const handlePlay = useCallback(() => {
    setPlaying(true);
    if (isHost && onSyncEvent && !suppressSyncRef.current) {
      onSyncEvent({ type: 'play', currentTime: hostVideoRef.current?.currentTime ?? 0 });
    }
  }, [isHost, onSyncEvent]);

  const handlePause = useCallback(() => {
    setPlaying(false);
    if (isHost && onSyncEvent && !suppressSyncRef.current) {
      onSyncEvent({ type: 'pause', currentTime: hostVideoRef.current?.currentTime ?? 0 });
    }
  }, [isHost, onSyncEvent]);

  const handleSeeked = useCallback(() => {
    if (isHost && onSyncEvent && !suppressSyncRef.current) {
      onSyncEvent({ type: 'seek', currentTime: hostVideoRef.current?.currentTime ?? 0 });
    }
  }, [isHost, onSyncEvent]);

  const handleTimeUpdate = useCallback(() => {
    setCurrentTime(hostVideoRef.current?.currentTime ?? 0);
  }, []);

  const togglePlay = () => {
    const video = hostVideoRef.current;
    if (!video) return;
    if (video.paused) video.play();
    else video.pause();
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const t = parseFloat(e.target.value);
    if (hostVideoRef.current) hostVideoRef.current.currentTime = t;
    setCurrentTime(t);
  };

  const handleVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = parseFloat(e.target.value);
    if (hostVideoRef.current) hostVideoRef.current.volume = v;
    setVolume(v);
  };

  const handleFullscreen = () => {
    hostVideoRef.current?.requestFullscreen?.();
  };

  const setVideoRef = (el: HTMLVideoElement | null) => {
    hostVideoRef.current = el;
    // Use MSE for guest P2P mode only (no videoUrl means P2P chunks)
    if (!isHost && !videoUrl && el) attachVideo(el);
  };

  // Effective src: direct URL (R2) beats object URL beats MSE
  const effectiveSrc = videoUrl ?? (isHost ? (hostSrc ?? undefined) : undefined);
  const noVideo = !effectiveSrc && isHost && !file;

  return (
    <div className="relative w-full h-full bg-black flex flex-col rounded-lg overflow-hidden">
      {/* Video element */}
      {noVideo ? (
        <div className="flex-1 flex items-center justify-center text-[#475569]">
          <p>No file selected</p>
        </div>
      ) : (
        <video
          ref={setVideoRef}
          src={effectiveSrc}
          className="flex-1 w-full object-contain bg-black"
          onPlay={handlePlay}
          onPause={handlePause}
          onSeeked={handleSeeked}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={() => setDuration(hostVideoRef.current?.duration ?? 0)}
          playsInline
        />
      )}

      {/* LIVE badge */}
      {isLive && (
        <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-black/70 rounded-full px-2.5 py-1">
          <span className="live-badge w-2 h-2 rounded-full bg-[#EF4444] block" />
          <span className="text-xs font-bold text-white tracking-widest">LIVE</span>
        </div>
      )}

      {/* Controls */}
      {!noVideo && (
        <div className="bg-gradient-to-t from-black/90 to-transparent px-3 pb-3 pt-6 flex flex-col gap-2">
          {/* Scrubber */}
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={currentTime}
            onChange={handleSeek}
            disabled={!isHost}
            className="w-full h-1 accent-[#FACC15] cursor-pointer disabled:cursor-default"
          />

          {/* Controls row */}
          <div className="flex items-center justify-between gap-3 text-white">
            <div className="flex items-center gap-3">
              {/* Play/Pause */}
              <button
                onClick={togglePlay}
                disabled={!isHost}
                className="text-xl hover:text-[#FACC15] transition-colors disabled:opacity-40"
                title={playing ? 'Pause' : 'Play'}
              >
                {playing ? '⏸' : '▶️'}
              </button>

              {/* Time */}
              <span className="text-xs text-[#94A3B8] tabular-nums">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            <div className="flex items-center gap-3">
              {/* Volume */}
              <div className="flex items-center gap-1.5">
                <span className="text-sm">{volume === 0 ? '🔇' : '🔊'}</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={handleVolume}
                  className="w-16 h-1 accent-[#FACC15] cursor-pointer"
                />
              </div>

              {/* Fullscreen */}
              <button
                onClick={handleFullscreen}
                className="text-sm hover:text-[#FACC15] transition-colors"
                title="Fullscreen"
              >
                ⛶
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
