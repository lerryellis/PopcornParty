'use client';

import { useCallback, useRef, useState } from 'react';

const CHUNK_SIZE = 256 * 1024; // 256KB
const CHUNK_DELAY_MS = 5;

interface UseVideoStreamParams {
  sendVideoChunk: (chunk: ArrayBuffer) => void;
  onProgress?: (percent: number) => void;
}

export function useVideoStream({ sendVideoChunk, onProgress }: UseVideoStreamParams) {
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef(false);

  const streamFile = useCallback(
    async (file: File) => {
      abortRef.current = false;
      setIsStreaming(true);

      const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
      let chunkIndex = 0;

      const readChunk = (offset: number): Promise<ArrayBuffer> => {
        return new Promise((resolve, reject) => {
          const blob = file.slice(offset, offset + CHUNK_SIZE);
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as ArrayBuffer);
          reader.onerror = () => reject(reader.error);
          reader.readAsArrayBuffer(blob);
        });
      };

      while (chunkIndex < totalChunks && !abortRef.current) {
        const offset = chunkIndex * CHUNK_SIZE;
        try {
          const chunk = await readChunk(offset);
          sendVideoChunk(chunk);
          chunkIndex++;
          onProgress?.(Math.round((chunkIndex / totalChunks) * 100));
        } catch {
          break;
        }

        // Pace the stream — yield to the event loop
        await new Promise((r) => setTimeout(r, CHUNK_DELAY_MS));
      }

      setIsStreaming(false);
    },
    [sendVideoChunk, onProgress]
  );

  const stopStream = useCallback(() => {
    abortRef.current = true;
    setIsStreaming(false);
  }, []);

  return { streamFile, stopStream, isStreaming };
}
