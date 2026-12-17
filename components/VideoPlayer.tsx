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

function SampleCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const BARS = ['#FFFFFF', '#FFFF00', '#00FFFF', '#00FF00', '#FF00FF', '#FF0000', '#0000FF', '#000000'];
    let raf: number;

    const draw = () => {
      const w = (canvas.width = canvas.offsetWidth);
      const h = (canvas.height = canvas.offsetHeight);
      const bw = w / BARS.length;

      BARS.forEach((color, i) => {
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.18;
        ctx.fillRect(i * bw, 0, bw, h);
      });

      ctx.globalAlpha = 0.06;
      for (let y = 0; y < h; y += 2) {
        const brightness = Math.random() * 255;
        ctx.fillStyle = `rgb(${brightness},${brightness},${brightness})`;
        ctx.fillRect(0, y, w, 1);
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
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

  const { attachVideo, appendChunk } = useMediaSource();

  useEffect(() => {
    if (!isHost && setAppendChunk) {
      setAppendChunk(() => appendChunk);
    }
  }, [isHost, appendChunk, setAppendChunk]);

  useEffect(() => {
    if (!isHost || !file) return;
    const url = URL.createObjectURL(file);
    setHostSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [isHost, file]);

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
    if (!isHost && !videoUrl && el) attachVideo(el);
  };

  const effectiveSrc = videoUrl ?? (isHost ? (hostSrc ?? undefined) : undefined);
  const noVideo = !effectiveSrc && (!isHost || !file);

  return (
    <div className="relative w-full h-full bg-black flex flex-col rounded-[18px] overflow-hidden">
      {noVideo ? (
        <div className="flex-1 relative overflow-hidden">
          <SampleCanvas />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 pointer-events-none">
            <div className="text-5xl opacity-80">🎬</div>
            <p className="text-white/60 text-sm font-medium">Waiting for the Projectionist…</p>
          </div>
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

      {isLive && (
        <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-black/70 rounded-full px-2.5 py-1">
          <span className="live-badge w-2 h-2 rounded-full bg-[#EF4444] block" />
          <span className="text-xs font-bold text-white tracking-widest">LIVE</span>
        </div>
      )}

      {!noVideo && (
        <div className="bg-gradient-to-t from-black/90 to-transparent px-3 pb-3 pt-6 flex flex-col gap-2">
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

          <div className="flex items-center justify-between gap-3 text-white">
            <div className="flex items-center gap-3">
              <button
                onClick={togglePlay}
                disabled={!isHost}
                className="text-xl hover:text-[#FACC15] transition-colors disabled:opacity-40"
                title={playing ? 'Pause' : 'Play'}
              >
                {playing ? '⏸' : '▶️'}
              </button>
              <span className="text-xs text-[#94A3B8] tabular-nums">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            <div className="flex items-center gap-3">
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
