'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// Common MIME types for MSE — MP4/H.264 has broadest support
const MIME_CODEC = 'video/mp4; codecs="avc1.42E01E, mp4a.40.2"';

export function useMediaSource() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaSourceRef = useRef<MediaSource | null>(null);
  const sourceBufferRef = useRef<SourceBuffer | null>(null);
  const queueRef = useRef<ArrayBuffer[]>([]);
  const [ready, setReady] = useState(false);

  const flushQueue = useCallback(() => {
    const sb = sourceBufferRef.current;
    if (!sb || sb.updating || queueRef.current.length === 0) return;

    const chunk = queueRef.current.shift()!;
    try {
      sb.appendBuffer(chunk);
    } catch (err) {
      console.warn('SourceBuffer append error', err);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!MediaSource.isTypeSupported(MIME_CODEC)) {
      console.warn('MSE codec not supported:', MIME_CODEC);
    }

    const ms = new MediaSource();
    mediaSourceRef.current = ms;

    ms.addEventListener('sourceopen', () => {
      try {
        const sb = ms.addSourceBuffer(MIME_CODEC);
        sourceBufferRef.current = sb;
        sb.addEventListener('updateend', flushQueue);
        setReady(true);
      } catch (err) {
        console.error('Failed to add SourceBuffer', err);
      }
    });

    const url = URL.createObjectURL(ms);

    return () => {
      URL.revokeObjectURL(url);
      sourceBufferRef.current = null;
      mediaSourceRef.current = null;
      setReady(false);
    };
  }, [flushQueue]);

  // Attach the MediaSource URL to the video element once both exist
  const attachVideo = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (el && mediaSourceRef.current) {
      el.src = URL.createObjectURL(mediaSourceRef.current);
    }
  }, []);

  const appendChunk = useCallback(
    (chunk: ArrayBuffer) => {
      queueRef.current.push(chunk);
      flushQueue();
    },
    [flushQueue]
  );

  return { attachVideo, appendChunk, videoRef, ready };
}
