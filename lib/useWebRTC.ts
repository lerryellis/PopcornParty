'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { SocketWrapper } from './types';

const STUN_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

interface UseWebRTCParams {
  roomId: string;
  userId: string;
  isHost: boolean;
  socket: SocketWrapper;
  onVideoChunk?: (chunk: ArrayBuffer) => void;
}

export function useWebRTC({ roomId, userId, isHost, socket, onVideoChunk }: UseWebRTCParams) {
  const peerConnections = useRef<Map<string, RTCPeerConnection>>(new Map());
  const dataChannels = useRef<Map<string, RTCDataChannel>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(new Map());
  const [isMuted, setIsMuted] = useState(false);

  const getLocalStream = useCallback(async (): Promise<MediaStream | null> => {
    if (localStreamRef.current) return localStreamRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      localStreamRef.current = stream;
      setLocalStream(stream);
      return stream;
    } catch {
      console.warn('Microphone not available');
      return null;
    }
  }, []);

  const createPeerConnection = useCallback(
    async (peerId: string): Promise<RTCPeerConnection> => {
      const pc = new RTCPeerConnection(STUN_SERVERS);
      peerConnections.current.set(peerId, pc);

      // Add local audio track
      const stream = await getLocalStream();
      if (stream) {
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      }

      // Handle incoming audio from remote peer
      pc.ontrack = (event) => {
        setRemoteStreams((prev) => {
          const next = new Map(prev);
          next.set(peerId, event.streams[0]);
          return next;
        });
      };

      // ICE candidate relay
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit('ice-candidate', peerId, event.candidate);
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          peerConnections.current.delete(peerId);
          dataChannels.current.delete(peerId);
          setRemoteStreams((prev) => {
            const next = new Map(prev);
            next.delete(peerId);
            return next;
          });
        }
      };

      // Host creates data channels for video streaming
      if (isHost) {
        const videoCh = pc.createDataChannel('video-stream', {
          ordered: true,
          maxRetransmits: 0, // fire and forget for speed
        });
        videoCh.binaryType = 'arraybuffer';
        dataChannels.current.set(peerId, videoCh);

        // Sync channel (small messages)
        pc.createDataChannel('sync', { ordered: true });
      } else {
        // Guest listens for data channels from host
        pc.ondatachannel = (event) => {
          if (event.channel.label === 'video-stream') {
            event.channel.binaryType = 'arraybuffer';
            event.channel.onmessage = (e) => {
              if (onVideoChunk && e.data instanceof ArrayBuffer) {
                onVideoChunk(e.data);
              }
            };
          }
        };
      }

      return pc;
    },
    [socket, isHost, getLocalStream, onVideoChunk]
  );

  // Host initiates offer when a new user joins
  useEffect(() => {
    const handleUserJoined = async ({ socketId }: { socketId: string }) => {
      if (!isHost) return;
      try {
        const pc = await createPeerConnection(socketId);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('offer', socketId, offer);
      } catch (err) {
        console.error('Failed to create offer', err);
      }
    };

    const handleOffer = async (fromSocketId: string, offer: RTCSessionDescriptionInit) => {
      if (isHost) return;
      try {
        const pc = await createPeerConnection(fromSocketId);
        await pc.setRemoteDescription(offer);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('answer', fromSocketId, answer);
      } catch (err) {
        console.error('Failed to handle offer', err);
      }
    };

    const handleAnswer = async (fromSocketId: string, answer: RTCSessionDescriptionInit) => {
      const pc = peerConnections.current.get(fromSocketId);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(answer);
      } catch (err) {
        console.error('Failed to set remote description', err);
      }
    };

    const handleIceCandidate = async (fromSocketId: string, candidate: RTCIceCandidateInit) => {
      const pc = peerConnections.current.get(fromSocketId);
      if (!pc) return;
      try {
        await pc.addIceCandidate(candidate);
      } catch (err) {
        console.error('Failed to add ICE candidate', err);
      }
    };

    const handleUserLeft = ({ socketId }: { socketId: string }) => {
      const pc = peerConnections.current.get(socketId);
      if (pc) {
        pc.close();
        peerConnections.current.delete(socketId);
        dataChannels.current.delete(socketId);
        setRemoteStreams((prev) => {
          const next = new Map(prev);
          next.delete(socketId);
          return next;
        });
      }
    };

    socket.on('user-joined', handleUserJoined);
    socket.on('offer', handleOffer);
    socket.on('answer', handleAnswer);
    socket.on('ice-candidate', handleIceCandidate);
    socket.on('user-left', handleUserLeft);

    return () => {
      socket.off('user-joined', handleUserJoined);
      socket.off('offer', handleOffer);
      socket.off('answer', handleAnswer);
      socket.off('ice-candidate', handleIceCandidate);
      socket.off('user-left', handleUserLeft);
    };
  }, [socket, isHost, createPeerConnection]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      peerConnections.current.forEach((pc) => pc.close());
      peerConnections.current.clear();
      dataChannels.current.clear();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    };
  }, []);

  const sendVideoChunk = useCallback((chunk: ArrayBuffer) => {
    dataChannels.current.forEach((ch) => {
      if (ch.readyState === 'open') {
        try {
          ch.send(chunk);
        } catch {
          // channel might be closing
        }
      }
    });
  }, []);

  const toggleMute = useCallback(() => {
    if (!localStreamRef.current) return;
    const enabled = !isMuted;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = enabled;
    });
    setIsMuted(!enabled);
  }, [isMuted]);

  return { sendVideoChunk, localStream, remoteStreams, isMuted, toggleMute };
}
