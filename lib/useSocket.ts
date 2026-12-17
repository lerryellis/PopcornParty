'use client';

import { useEffect, useRef, useState } from 'react';
import type { SocketWrapper } from './types';

// Outgoing event → JSON message shape
function buildMessage(event: string, args: unknown[]): object | null {
  switch (event) {
    case 'join-room': {
      const [roomId, userId, username, isHost] = args;
      return { type: 'join-room', roomId, userId, username, isHost };
    }
    case 'leave-room':
      return { type: 'leave-room' };
    case 'request-sync': {
      const [roomId] = args;
      return { type: 'request-sync', roomId };
    }
    case 'sync-event': {
      const [roomId, event] = args as [string, { type: string; currentTime: number }];
      return { type: 'sync-event', roomId, eventType: event.type, currentTime: event.currentTime };
    }
    case 'chat-message': {
      const [roomId, msg] = args as [string, { text: string; username: string; timestamp: number }];
      return { type: 'chat-message', roomId, ...msg };
    }
    case 'offer': {
      const [to, offer] = args;
      return { type: 'offer', to, offer };
    }
    case 'answer': {
      const [to, answer] = args;
      return { type: 'answer', to, answer };
    }
    case 'ice-candidate': {
      const [to, candidate] = args;
      return { type: 'ice-candidate', to, candidate };
    }
    case 'video-ready': {
      const [roomId, videoUrl] = args;
      return { type: 'video-ready', roomId, videoUrl };
    }
    default:
      console.warn('[socket] unknown emit event:', event);
      return null;
  }
}

// Incoming message → (event, ...callbackArgs)
function parseMessage(msg: Record<string, unknown>): { event: string; args: unknown[] } | null {
  switch (msg.type) {
    case 'connected':
      return { event: 'connected', args: [msg.socketId] };
    case 'user-joined':
      return { event: 'user-joined', args: [{ userId: msg.userId, username: msg.username, socketId: msg.socketId }] };
    case 'user-left':
      return { event: 'user-left', args: [{ userId: msg.userId, socketId: msg.socketId }] };
    case 'room-state':
      return { event: 'room-state', args: [{ participants: msg.participants, playState: msg.playState, hostSocketId: msg.hostSocketId }] };
    case 'chat-message':
      return { event: 'chat-message', args: [{ text: msg.text, username: msg.username, timestamp: msg.timestamp }] };
    case 'sync-event':
      return { event: 'sync-event', args: [{ type: msg.eventType, currentTime: msg.currentTime }] };
    case 'sync-response':
      return { event: 'sync-response', args: [msg.playState] };
    // WebRTC signaling: relay as (from, payload) to match useWebRTC handler signatures
    case 'offer':
      return { event: 'offer', args: [msg.from, msg.offer] };
    case 'answer':
      return { event: 'answer', args: [msg.from, msg.answer] };
    case 'ice-candidate':
      return { event: 'ice-candidate', args: [msg.from, msg.candidate] };
    case 'video-ready':
      return { event: 'video-ready', args: [msg.videoUrl] };
    default:
      return null;
  }
}

type Handler = (...args: unknown[]) => void;

class NativeSocketWrapper implements SocketWrapper {
  id: string | null = null;
  connected = false;

  private ws: WebSocket | null = null;
  private handlers = new Map<string, Set<Handler>>();
  private queue: string[] = [];
  private reconnectDelay = 1000;
  private destroyed = false;

  constructor() {
    if (typeof window !== 'undefined') this.connect();
  }

  private connect() {
    if (this.destroyed) return;
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const url = `${proto}://${window.location.host}/api/ws`;
    const ws = new WebSocket(url);
    ws.binaryType = 'arraybuffer';
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      this.reconnectDelay = 1000;
      // flush queued messages
      this.queue.forEach((m) => ws.send(m));
      this.queue = [];
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data as string) as Record<string, unknown>;
        const parsed = parseMessage(msg);
        if (!parsed) return;

        // Track our own socketId
        if (parsed.event === 'connected') {
          this.id = parsed.args[0] as string;
        }

        const set = this.handlers.get(parsed.event);
        if (set) set.forEach((h) => h(...parsed.args));
      } catch {
        // malformed message
      }
    };

    ws.onclose = () => {
      this.connected = false;
      this.ws = null;
      if (!this.destroyed) {
        setTimeout(() => {
          this.reconnectDelay = Math.min(this.reconnectDelay * 2, 30000);
          this.connect();
        }, this.reconnectDelay);
      }
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  on(event: string, handler: Handler) {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event)!.add(handler);
  }

  off(event: string, handler: Handler) {
    this.handlers.get(event)?.delete(handler);
  }

  emit(event: string, ...args: unknown[]) {
    const msg = buildMessage(event, args);
    if (!msg) return;
    const json = JSON.stringify(msg);
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(json);
    } else {
      this.queue.push(json);
    }
  }

  destroy() {
    this.destroyed = true;
    this.ws?.close();
    this.ws = null;
    this.handlers.clear();
    this.queue = [];
  }
}

// Singleton — one WS connection per browser session
let globalWrapper: NativeSocketWrapper | null = null;

export function useSocket(): { socket: SocketWrapper; socketId: string | null; connected: boolean } {
  const wrapperRef = useRef<NativeSocketWrapper | null>(null);
  const [socketId, setSocketId] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  if (typeof window !== 'undefined' && !globalWrapper) {
    globalWrapper = new NativeSocketWrapper();
  }
  if (!wrapperRef.current && globalWrapper) {
    wrapperRef.current = globalWrapper;
  }

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const onConnected = (id: unknown) => {
      setSocketId(id as string);
      setConnected(true);
    };

    wrapper.on('connected', onConnected);
    // Sync state if already connected
    if (wrapper.connected && wrapper.id) {
      setSocketId(wrapper.id);
      setConnected(true);
    }

    return () => {
      wrapper.off('connected', onConnected);
    };
  }, []);

  return { socket: wrapperRef.current!, socketId, connected };
}
