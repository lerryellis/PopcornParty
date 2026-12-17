'use client';

import { useState, useRef } from 'react';

interface UseR2UploadResult {
  upload: (file: File, sessionId: string) => Promise<string>;
  publicUrl: string | null;
  r2Key: string | null;
  progress: number;
  uploading: boolean;
  error: string | null;
}

export function useR2Upload(): UseR2UploadResult {
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const [r2Key, setR2Key] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);

  const upload = async (file: File, sessionId: string): Promise<string> => {
    setUploading(true);
    setProgress(0);
    setError(null);

    // 1. Get presigned URL from our API
    const res = await fetch('/api/r2-upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: file.name, contentType: file.type || 'video/mp4', sessionId }),
    });

    if (!res.ok) {
      const err = 'Failed to get upload URL — is R2 configured?';
      setError(err);
      setUploading(false);
      throw new Error(err);
    }

    const { uploadUrl, publicUrl: url, key } = (await res.json()) as {
      uploadUrl: string;
      publicUrl: string;
      key: string;
    };

    // 2. Upload directly to R2 with XHR for progress tracking
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhrRef.current = xhr;

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          setProgress(Math.round((e.loaded / e.total) * 100));
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve();
        } else {
          reject(new Error(`Upload failed: ${xhr.status}`));
        }
      };

      xhr.onerror = () => reject(new Error('Network error during upload'));
      xhr.onabort = () => reject(new Error('Upload cancelled'));

      xhr.open('PUT', uploadUrl);
      xhr.setRequestHeader('Content-Type', file.type || 'video/mp4');
      xhr.send(file);
    });

    setPublicUrl(url);
    setR2Key(key);
    setUploading(false);
    setProgress(100);
    return url;
  };

  return { upload, publicUrl, r2Key, progress, uploading, error };
}
