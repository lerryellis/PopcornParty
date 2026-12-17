import { Server as SocketServer, Socket } from 'socket.io';
import { Server as HttpServer } from 'http';

interface Participant {
  userId: string;
  username: string;
  socketId: string;
}

interface PlayState {
  playing: boolean;
  currentTime: number;
  updatedAt: number;
}

interface Room {
  hostSocketId: string;
  participants: Map<string, Participant>;
  playState: PlayState;
}

const rooms = new Map<string, Room>();

export function initSocket(httpServer: HttpServer) {
  const io = new SocketServer(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
    maxHttpBufferSize: 1e7, // 10MB for video chunks
  });

  io.on('connection', (socket: Socket) => {
    let currentRoomId: string | null = null;
    let currentUserId: string | null = null;

    socket.on('join-room', (roomId: string, userId: string, username: string, isHost: boolean) => {
      currentRoomId = roomId;
      currentUserId = userId;

      socket.join(roomId);

      if (!rooms.has(roomId)) {
        rooms.set(roomId, {
          hostSocketId: isHost ? socket.id : '',
          participants: new Map(),
          playState: { playing: false, currentTime: 0, updatedAt: Date.now() },
        });
      }

      const room = rooms.get(roomId)!;
      if (isHost) room.hostSocketId = socket.id;

      room.participants.set(socket.id, { userId, username, socketId: socket.id });

      // Tell everyone else who joined
      socket.to(roomId).emit('user-joined', { userId, username, socketId: socket.id });

      // Send the new user the current participant list
      const participantList = Array.from(room.participants.values()).filter(
        (p) => p.socketId !== socket.id
      );
      socket.emit('room-state', {
        participants: participantList,
        playState: room.playState,
        hostSocketId: room.hostSocketId,
      });
    });

    socket.on('leave-room', () => {
      if (!currentRoomId) return;
      handleLeave(socket, currentRoomId, currentUserId);
      currentRoomId = null;
      currentUserId = null;
    });

    socket.on('disconnect', () => {
      if (currentRoomId) handleLeave(socket, currentRoomId, currentUserId);
    });

    // WebRTC signaling relay
    socket.on('offer', (to: string, offer: RTCSessionDescriptionInit) => {
      io.to(to).emit('offer', socket.id, offer);
    });

    socket.on('answer', (to: string, answer: RTCSessionDescriptionInit) => {
      io.to(to).emit('answer', socket.id, answer);
    });

    socket.on('ice-candidate', (to: string, candidate: RTCIceCandidateInit) => {
      io.to(to).emit('ice-candidate', socket.id, candidate);
    });

    // Chat
    socket.on('chat-message', (roomId: string, msg: { text: string; username: string; timestamp: number }) => {
      io.to(roomId).emit('chat-message', msg);
    });

    // Playback sync (host → guests)
    socket.on('sync-event', (roomId: string, event: { type: 'play' | 'pause' | 'seek'; currentTime: number }) => {
      const room = rooms.get(roomId);
      if (!room) return;

      room.playState = {
        playing: event.type === 'play',
        currentTime: event.currentTime,
        updatedAt: Date.now(),
      };

      socket.to(roomId).emit('sync-event', event);
    });

    // Guest requesting current sync state
    socket.on('request-sync', (roomId: string) => {
      const room = rooms.get(roomId);
      if (!room) return;
      socket.emit('sync-response', room.playState);
    });
  });

  function handleLeave(socket: Socket, roomId: string, userId: string | null) {
    socket.leave(roomId);
    const room = rooms.get(roomId);
    if (!room) return;

    room.participants.delete(socket.id);
    socket.to(roomId).emit('user-left', { userId, socketId: socket.id });

    if (room.participants.size === 0) {
      rooms.delete(roomId);
    }
  }

  return io;
}
