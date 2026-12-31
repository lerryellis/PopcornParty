import { upgradeWebSocket } from '@vercel/functions';
import { handleRoomSocket, type RoomSocket } from '@/lib/roomServer';

export function GET() {
  return upgradeWebSocket((ws) => handleRoomSocket(ws as unknown as RoomSocket));
}
