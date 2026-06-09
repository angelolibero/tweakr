import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import type { ViteDevServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  EditMessage,
  ServerMessage,
  TweakMap,
} from '../shared/types';

export interface Bridge {
  setMap(map: TweakMap): void;
  broadcast(map: TweakMap): void;
  onEdit(handler: (msg: EditMessage) => Promise<void> | void): void;
  close(): Promise<void>;
}

type EditHandler = (msg: EditMessage) => Promise<void> | void;

const WS_PATH = '/__vcl';

/**
 * Attach a WebSocket bridge to Vite's HTTP server at `/__vcl`.
 *
 * - Uses `noServer: true` and intercepts only the matching upgrade path so
 *   Vite's HMR upgrade path is left untouched.
 * - Holds the latest TweakMap so newly-connected clients receive it on open.
 * - Edit messages are dispatched sequentially to every registered handler.
 * - No AI calls. Deterministic only.
 */
export function createBridge(server: ViteDevServer): Bridge {
  const wss = new WebSocketServer({ noServer: true });
  const clients = new Set<WebSocket>();
  const handlers: EditHandler[] = [];
  let currentMap: TweakMap | null = null;
  let closed = false;

  const upgradeListener = (
    req: IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ) => {
    if (closed) return;
    let pathname: string;
    try {
      pathname = new URL(req.url ?? '', 'http://localhost').pathname;
    } catch {
      return;
    }
    if (pathname !== WS_PATH) return;
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  };

  const httpServer = server.httpServer;
  if (httpServer) {
    httpServer.on('upgrade', upgradeListener);
    httpServer.on('close', () => {
      void bridge.close();
    });
  }

  wss.on('connection', (ws) => {
    clients.add(ws);

    if (currentMap) sendTo(ws, { type: 'tweakMap', map: currentMap });

    ws.on('message', (raw) => {
      void handleMessage(ws, raw);
    });

    ws.on('close', () => {
      clients.delete(ws);
    });

    ws.on('error', () => {
      clients.delete(ws);
    });
  });

  async function handleMessage(
    ws: WebSocket,
    raw: WebSocket.RawData,
  ): Promise<void> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw.toString());
    } catch {
      sendTo(ws, { type: 'error', message: 'invalid JSON' });
      return;
    }
    const msg = validateEdit(parsed);
    if (!msg) {
      sendTo(ws, { type: 'error', message: 'invalid message shape' });
      return;
    }
    for (const handler of handlers) {
      try {
        await handler(msg);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        sendTo(ws, { type: 'error', message, id: msg.id });
        return;
      }
    }
  }

  const bridge: Bridge = {
    setMap(map) {
      currentMap = map;
    },
    broadcast(map) {
      currentMap = map;
      const payload: ServerMessage = { type: 'tweakMap', map };
      for (const ws of clients) sendTo(ws, payload);
    },
    onEdit(handler) {
      handlers.push(handler);
    },
    async close() {
      if (closed) return;
      closed = true;
      if (httpServer) httpServer.off('upgrade', upgradeListener);
      for (const ws of clients) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
      clients.clear();
      await new Promise<void>((resolve) => {
        wss.close(() => resolve());
      });
    },
  };

  return bridge;
}

function sendTo(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    // ignore send failures; connection lifecycle handles cleanup
  }
}

function validateEdit(value: unknown): EditMessage | null {
  if (typeof value !== 'object' || value === null) return null;
  const obj = value as Record<string, unknown>;
  if (obj.type !== 'edit') return null;
  if (typeof obj.id !== 'string' || obj.id.length === 0) return null;
  const nv = obj.newValue;
  const isPrimitive =
    typeof nv === 'string' || typeof nv === 'number' || typeof nv === 'boolean';
  if (!isPrimitive) return null;
  if (typeof nv === 'number' && !Number.isFinite(nv)) return null;

  // subKey is optional; if present it must be a non-empty string.
  let subKey: string | undefined;
  if (obj.subKey !== undefined) {
    if (typeof obj.subKey !== 'string' || obj.subKey.length === 0) return null;
    subKey = obj.subKey;
  }

  const msg: EditMessage = { type: 'edit', id: obj.id, newValue: nv };
  if (subKey !== undefined) msg.subKey = subKey;
  return msg;
}
