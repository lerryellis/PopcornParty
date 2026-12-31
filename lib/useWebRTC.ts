'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { LOCAL_TURN } from './localTurn';
import type { SocketWrapper } from './types';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function rtcConfig(): RTCConfiguration {
  const local = process.env.NODE_ENV === 'development' && ['localhost', '127.0.0.1'].includes(window.location.hostname);
  if (!local) return RTC_CONFIG;
  const { port, username, credential } = LOCAL_TURN;
  // Relay only: direct host candidates on this machine stall for late joiners. Dev-only.
  return { iceTransportPolicy: 'relay', iceServers: [{ urls: `turn:127.0.0.1:${port}`, username, credential }] };
}

const MOVIE_MAX_BITRATE = 8_000_000;

interface UseWebRTCParams {
  isHost: boolean;
  socket: SocketWrapper;
}

/**
 * The host connects to every guest and makes all offers. The first audio line carries
 * both mics; the movie is added as its own stream once the host has loaded a file.
 */
export function useWebRTC({ isHost, socket }: UseWebRTCParams) {
  const peers = useRef<Map<string, RTCPeerConnection>>(new Map());
  const earlyCandidates = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const micRef = useRef<Promise<MediaStream | null> | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const hostMovieRef = useRef<MediaStream | null>(null);
  const moviePeerRef = useRef<string | null>(null);

  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(new Map());
  const [movieStream, setMovieStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  const getMic = useCallback(() => {
    micRef.current ??= navigator.mediaDevices
      .getUserMedia({ audio: true, video: false })
      .then((stream) => (localStreamRef.current = stream))
      .catch(() => {
        console.warn('Microphone not available');
        return null;
      });
    return micRef.current;
  }, []);

  /** Attach the mic once allowed, so a pending permission prompt never holds up the movie. */
  const attachMic = useCallback(async (pc: RTCPeerConnection) => {
    const sender = pc.getTransceivers()[0]?.sender;
    const track = (await getMic())?.getAudioTracks()[0];
    if (sender && track && pc.signalingState !== 'closed') await sender.replaceTrack(track);
  }, [getMic]);

  const removePeer = useCallback((peerId: string) => {
    peers.current.get(peerId)?.close();
    peers.current.delete(peerId);
    earlyCandidates.current.delete(peerId);
    setRemoteStreams((prev) => {
      const next = new Map(prev);
      next.delete(peerId);
      return next;
    });
    if (moviePeerRef.current === peerId) {
      moviePeerRef.current = null;
      setMovieStream(null);
    }
  }, []);

  const createPeer = useCallback((peerId: string) => {
    const pc = new RTCPeerConnection(rtcConfig());
    peers.current.set(peerId, pc);

    pc.ontrack = ({ track, streams }) => {
      // Only the movie is sent as part of a stream; mics arrive as bare tracks
      if (streams[0]) {
        moviePeerRef.current = peerId;
        setMovieStream(streams[0]);
      } else {
        setRemoteStreams((prev) => new Map(prev).set(peerId, new MediaStream([track])));
      }
    };
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) socket.emit('ice-candidate', peerId, candidate);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') removePeer(peerId);
    };
    return pc;
  }, [socket, removePeer]);

  const addMovie = useCallback((pc: RTCPeerConnection, movie: MediaStream) => {
    const sent = new Set(pc.getSenders().map((s) => s.track));
    for (const track of movie.getTracks()) {
      if (sent.has(track)) continue;
      // Not addTrack: that would take over the mic line while the mic is still pending
      pc.addTransceiver(track, {
        direction: 'sendonly',
        streams: [movie],
        sendEncodings: track.kind === 'video' ? [{ maxBitrate: MOVIE_MAX_BITRATE }] : undefined,
      });
    }
  }, []);

  /** Host: send this stream to everyone here now and everyone who joins later. */
  const shareMovie = useCallback((movie: MediaStream) => {
    hostMovieRef.current = movie;
    peers.current.forEach((pc) => addMovie(pc, movie));
  }, [addMovie]);

  /** Apply an offer or answer, then any candidates that overtook it. */
  const applyRemote = useCallback(async (peerId: string, pc: RTCPeerConnection, desc: RTCSessionDescriptionInit) => {
    await pc.setRemoteDescription(desc);
    const early = earlyCandidates.current.get(peerId) ?? [];
    earlyCandidates.current.delete(peerId);
    for (const candidate of early) await pc.addIceCandidate(candidate);
  }, []);

  useEffect(() => {
    const connectToGuest = (peerId: string) => {
      if (!isHost || peers.current.has(peerId)) return;
      const pc = createPeer(peerId);
      // Fires for the first connection and again when the movie is added
      pc.onnegotiationneeded = async () => {
        try {
          await pc.setLocalDescription();
          socket.emit('offer', peerId, pc.localDescription);
        } catch (err) {
          console.error('Failed to create offer', err);
        }
      };
      pc.addTransceiver('audio', { direction: 'sendrecv' });
      if (hostMovieRef.current) addMovie(pc, hostMovieRef.current);
      void attachMic(pc);
    };

    const handleUserJoined = ({ socketId }: { socketId: string }) => connectToGuest(socketId);

    // Guests who arrived before the host, or stayed while the host reconnected
    const handleRoomState = ({ participants }: { participants: { socketId: string }[] }) =>
      participants.forEach((p) => connectToGuest(p.socketId));

    const handleOffer = async (from: string, offer: RTCSessionDescriptionInit) => {
      if (isHost) return;
      try {
        const existing = peers.current.get(from);
        const pc = existing ?? createPeer(from);
        await applyRemote(from, pc, offer);
        if (!existing) {
          pc.getTransceivers()[0].direction = 'sendrecv';
          void attachMic(pc);
        }
        await pc.setLocalDescription();
        socket.emit('answer', from, pc.localDescription);
      } catch (err) {
        console.error('Failed to handle offer', err);
      }
    };

    const handleAnswer = async (from: string, answer: RTCSessionDescriptionInit) => {
      try {
        const pc = peers.current.get(from);
        if (pc) await applyRemote(from, pc, answer);
      } catch (err) {
        console.error('Failed to set remote description', err);
      }
    };

    const handleIceCandidate = async (from: string, candidate: RTCIceCandidateInit) => {
      try {
        const pc = peers.current.get(from);
        if (pc?.remoteDescription) {
          await pc.addIceCandidate(candidate);
        } else {
          const early = earlyCandidates.current;
          early.set(from, [...(early.get(from) ?? []), candidate]);
        }
      } catch (err) {
        console.error('Failed to add ICE candidate', err);
      }
    };

    const handleUserLeft = ({ socketId }: { socketId: string }) => removePeer(socketId);

    socket.on('user-joined', handleUserJoined);
    socket.on('room-state', handleRoomState);
    socket.on('offer', handleOffer);
    socket.on('answer', handleAnswer);
    socket.on('ice-candidate', handleIceCandidate);
    socket.on('user-left', handleUserLeft);

    return () => {
      socket.off('user-joined', handleUserJoined);
      socket.off('room-state', handleRoomState);
      socket.off('offer', handleOffer);
      socket.off('answer', handleAnswer);
      socket.off('ice-candidate', handleIceCandidate);
      socket.off('user-left', handleUserLeft);
    };
  }, [socket, isHost, createPeer, removePeer, addMovie, attachMic, applyRemote]);

  // Cleanup on unmount
  useEffect(() => {
    const open = peers.current;
    return () => {
      open.forEach((pc) => pc.close());
      open.clear();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      micRef.current = null;
    };
  }, []);

  const toggleMute = useCallback(() => {
    if (!localStreamRef.current) return;
    const enabled = isMuted; // unmute if currently muted
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = enabled;
    });
    setIsMuted(!enabled);
  }, [isMuted]);

  return { shareMovie, movieStream, remoteStreams, isMuted, toggleMute };
}
