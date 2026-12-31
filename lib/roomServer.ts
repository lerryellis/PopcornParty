// Room state and signalling, shared by the Vercel route (app/api/ws) and the local server (server/index.ts).

/** The part of the WebSocket API that both runtimes provide. */
export interface RoomSocket {
  readyState: number;
  send(data: string): void;
  addEventListener(type: 'message', listener: (evt: { data: unknown }) => void): void;
  addEventListener(type: 'close', listener: () => void): void;
}

const OPEN = 1;

interface Participant {
  userId: string;
  username: string;
  ws: RoomSocket;
}

interface PlayState {
  playing: boolean;
  currentTime: number;
  updatedAt: number;
}

interface Room {
  hostSocketId: string | null;
  sockets: Map<string, Participant>;
  playState: PlayState;
  videoUrl: string | null;
}

// In-memory state — works with Fluid Compute's instance reuse
const rooms = new Map<string, Room>();
const socketToRoom = new Map<string, string>();

function send(ws: RoomSocket, msg: object) {
  if (ws.readyState === OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcast(roomId: string, msg: object, excludeId?: string) {
  const room = rooms.get(roomId);
  if (!room) return;
  for (const [id, p] of room.sockets) {
    if (id !== excludeId) send(p.ws, msg);
  }
}

function getOrCreateRoom(roomId: string): Room {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      hostSocketId: null,
      sockets: new Map(),
      playState: { playing: false, currentTime: 0, updatedAt: Date.now() },
      videoUrl: null,
    });
  }
  return rooms.get(roomId)!;
}

export function handleRoomSocket(ws: RoomSocket) {
  const socketId = crypto.randomUUID();

  send(ws, { type: 'connected', socketId });

  ws.addEventListener('message', (evt: { data: unknown }) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(evt.data as string) as Record<string, unknown>;
      } catch {
        return;
      }

      switch (msg.type) {
        case 'join-room': {
          const { roomId, userId, username, isHost } = msg as {
            roomId: string; userId: string; username: string; isHost: boolean;
          };
          const room = getOrCreateRoom(roomId);

          room.sockets.set(socketId, { userId, username, ws });
          socketToRoom.set(socketId, roomId);

          if (isHost) room.hostSocketId = socketId;

          // Tell others who joined
          broadcast(roomId, { type: 'user-joined', userId, username, socketId }, socketId);

          // Send new joiner the current room state
          const participantList = Array.from(room.sockets.entries())
            .filter(([id]) => id !== socketId)
            .map(([id, p]) => ({ userId: p.userId, username: p.username, socketId: id }));

          send(ws, {
            type: 'room-state',
            participants: participantList,
            playState: room.playState,
            hostSocketId: room.hostSocketId,
            videoUrl: room.videoUrl,
          });
          break;
        }

        case 'leave-room': {
          const roomId = socketToRoom.get(socketId);
          if (!roomId) break;
          const room = rooms.get(roomId);
          if (room) {
            const p = room.sockets.get(socketId);
            room.sockets.delete(socketId);
            if (p) broadcast(roomId, { type: 'user-left', userId: p.userId, socketId });
            if (room.sockets.size === 0) rooms.delete(roomId);
          }
          socketToRoom.delete(socketId);
          break;
        }

        case 'offer': {
          const { to, offer } = msg as { to: string; offer: unknown };
          const targetRoom = socketToRoom.get(socketId);
          if (!targetRoom) break;
          const room = rooms.get(targetRoom);
          if (!room) break;
          const target = room.sockets.get(to as string);
          if (target) send(target.ws, { type: 'offer', from: socketId, offer });
          break;
        }

        case 'answer': {
          const { to, answer } = msg as { to: string; answer: unknown };
          const targetRoom = socketToRoom.get(socketId);
          if (!targetRoom) break;
          const room = rooms.get(targetRoom);
          if (!room) break;
          const target = room.sockets.get(to as string);
          if (target) send(target.ws, { type: 'answer', from: socketId, answer });
          break;
        }

        case 'ice-candidate': {
          const { to, candidate } = msg as { to: string; candidate: unknown };
          const targetRoom = socketToRoom.get(socketId);
          if (!targetRoom) break;
          const room = rooms.get(targetRoom);
          if (!room) break;
          const target = room.sockets.get(to as string);
          if (target) send(target.ws, { type: 'ice-candidate', from: socketId, candidate });
          break;
        }

        case 'chat-message': {
          const { roomId, text, username, timestamp } = msg as {
            roomId: string; text: string; username: string; timestamp: number;
          };
          // The sender already shows their own message
          broadcast(roomId, { type: 'chat-message', text, username, timestamp }, socketId);
          break;
        }

        case 'sync-event': {
          const { roomId, eventType, currentTime } = msg as {
            roomId: string; eventType: string; currentTime: number;
          };
          const room = rooms.get(roomId);
          if (!room) break;
          room.playState = { playing: eventType === 'play', currentTime, updatedAt: Date.now() };
          broadcast(roomId, { type: 'sync-event', eventType, currentTime }, socketId);
          break;
        }

        case 'request-sync': {
          const { roomId } = msg as { roomId: string };
          const room = rooms.get(roomId);
          if (!room) break;
          send(ws, { type: 'sync-response', playState: room.playState, videoUrl: room.videoUrl });
          break;
        }

        case 'video-ready': {
          const { roomId, videoUrl } = msg as { roomId: string; videoUrl: string };
          const room = rooms.get(roomId);
          if (!room) break;
          room.videoUrl = videoUrl;
          broadcast(roomId, { type: 'video-ready', videoUrl }, socketId);
          break;
        }
      }
  });

  ws.addEventListener('close', () => {
    const roomId = socketToRoom.get(socketId);
    if (roomId) {
      const room = rooms.get(roomId);
      if (room) {
        const p = room.sockets.get(socketId);
        room.sockets.delete(socketId);
        if (p) broadcast(roomId, { type: 'user-left', userId: p.userId, socketId });
        if (room.sockets.size === 0) rooms.delete(roomId);
      }
      socketToRoom.delete(socketId);
    }
  });
}
