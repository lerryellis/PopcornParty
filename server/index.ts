import { createServer } from 'http';
import { parse } from 'url';
import next from 'next';
import { WebSocketServer } from 'ws';
import { LOCAL_TURN } from '../lib/localTurn';
import { handleRoomSocket, type RoomSocket } from '../lib/roomServer';

const dev = process.env.NODE_ENV !== 'production';
const port = parseInt(process.env.PORT || '3000', 10);

// Next attaches its own upgrade listener to `httpServer`, which would reject /api/ws.
// Give it an idle one and pass on only the upgrades meant for it (hot reload).
const nextUpgrades = createServer();
const app = next({ dev, httpServer: nextUpgrades });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const wss = new WebSocketServer({ noServer: true });
  wss.on('connection', (ws) => handleRoomSocket(ws as RoomSocket));

  const httpServer = createServer((req, res) => {
    handle(req, res, parse(req.url!, true));
  });

  httpServer.on('upgrade', (req, socket, head) => {
    if (parse(req.url!).pathname === '/api/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
    } else {
      nextUpgrades.emit('upgrade', req, socket, head);
    }
  });

  if (dev) void startLocalRelay();

  httpServer.listen(port, () => {
    console.log(`> PopcornParty ready on http://localhost:${port}`);
    console.log(`> Mode: ${dev ? 'development' : 'production'}`);
  });
});

/** Some machines block direct WebRTC between two local browser windows; relay it over loopback instead. */
async function startLocalRelay() {
  // @ts-expect-error node-turn ships no types
  const { default: Turn } = await import('node-turn');
  new Turn({
    listeningPort: LOCAL_TURN.port,
    listeningIps: ['127.0.0.1'],
    relayIps: ['127.0.0.1'],
    authMech: 'long-term',
    credentials: { [LOCAL_TURN.username]: LOCAL_TURN.credential },
  }).start();
}
