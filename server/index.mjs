import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT || 8787);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.ico': 'image/x-icon',
};

// Serve static production build from dist/ if present (for 1-click cloud deploy on Render/Railway)
const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }

  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('TMNT 2003 PvP WebSocket Server is running! Connect via /ws');
    return;
  }

  const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let filePath = path.join(DIST_DIR, reqPath === '/' ? 'index.html' : reqPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';
  const stat = fs.statSync(filePath);
  const total = stat.size;
  const isAsset = ext !== '.html';
  const cacheHeader = isAsset ? 'public, max-age=86400' : 'no-cache';

  // Full HTTP Range (206 Partial Content) support so MP3 audio plays & replays reliably in Chrome/Safari!
  const range = req.headers.range;
  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    const start = match && match[1] ? Number(match[1]) : 0;
    const end = match && match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
    if (start >= total || start > end) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      res.end();
      return;
    }
    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Type': contentType,
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Cache-Control': cacheHeader,
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': total,
    'Accept-Ranges': 'bytes',
    'Cache-Control': cacheHeader,
  });
  fs.createReadStream(filePath).pipe(res);
});

const wss = new WebSocketServer({ server, path: '/ws' });

/**
 * @typedef {Object} PlayerSlot
 * @property {import('ws').WebSocket} ws
 * @property {string} name
 * @property {string[] | null} deckIds
 * @property {Record<string, number> | null} cardLevels
 * @property {any | null} pendingTurn
 */

/**
 * @typedef {Object} Room
 * @property {string} code
 * @property {PlayerSlot} host
 * @property {PlayerSlot | null} guest
 * @property {'lobby' | 'deal' | 'battle' | 'finished'} phase
 */

/** @type {Map<string, Room>} */
const rooms = new Map();

function send(ws, msg) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(msg));
  }
}

function generateRoomCode() {
  for (let i = 0; i < 100; i++) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-4);
}

function getOpenRoomsList() {
  const list = [];
  for (const room of rooms.values()) {
    if (!room.guest && room.phase === 'lobby') {
      list.push({ code: room.code, hostName: room.host.name });
    }
  }
  return list;
}

function cleanupSocket(ws) {
  const code = ws._roomCode;
  if (!code) return;
  const room = rooms.get(code);
  if (!room) return;

  if (room.host.ws === ws) {
    if (room.guest) {
      send(room.guest.ws, { type: 'opponent_left', message: 'Создатель комнаты вышел из боя.' });
      room.guest.ws._roomCode = null;
    }
    rooms.delete(code);
  } else if (room.guest && room.guest.ws === ws) {
    room.guest = null;
    room.phase = 'lobby';
    room.host.deckIds = null;
    room.host.pendingTurn = null;
    send(room.host.ws, { type: 'opponent_left', message: 'Друг отключился от комнаты.' });
  }
  ws._roomCode = null;
}

wss.on('connection', (ws) => {
  ws._roomCode = null;
  ws._role = null;

  send(ws, { type: 'welcome', openRooms: getOpenRoomsList() });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }

    switch (msg.type) {
      case 'list_rooms': {
        send(ws, { type: 'rooms_list', openRooms: getOpenRoomsList() });
        break;
      }

      case 'create_room': {
        cleanupSocket(ws);
        const code = generateRoomCode();
        const name = String(msg.name || 'Черепашка').slice(0, 18);
        const room = {
          code,
          host: { ws, name, deckIds: null, cardLevels: null, pendingTurn: null },
          guest: null,
          phase: 'lobby',
        };
        rooms.set(code, room);
        ws._roomCode = code;
        ws._role = 'host';
        send(ws, { type: 'room_created', code, role: 'host', hostName: name });
        break;
      }

      case 'join_room': {
        cleanupSocket(ws);
        const code = String(msg.code || '').replace(/\D/g, '').slice(0, 4);
        const room = rooms.get(code);
        if (!room) {
          send(ws, { type: 'error', message: `Комната #${code || '????'} не найдена.` });
          return;
        }
        if (room.guest) {
          send(ws, { type: 'error', message: `В комнате #${code} уже играют двое.` });
          return;
        }
        const guestName = String(msg.name || 'Друг-ниндзя').slice(0, 18);
        room.guest = { ws, name: guestName, deckIds: null, cardLevels: null, pendingTurn: null };
        room.phase = 'deal';
        ws._roomCode = code;
        ws._role = 'guest';

        send(room.host.ws, {
          type: 'match_ready_to_deal',
          code,
          role: 'host',
          opponentName: guestName,
        });
        send(room.guest.ws, {
          type: 'match_ready_to_deal',
          code,
          role: 'guest',
          opponentName: room.host.name,
        });
        break;
      }

      case 'deck_ready': {
        const room = rooms.get(ws._roomCode);
        if (!room || !room.guest) return;
        const slot = ws._role === 'host' ? room.host : room.guest;
        const opp = ws._role === 'host' ? room.guest : room.host;

        slot.deckIds = msg.deckIds;
        slot.cardLevels = msg.cardLevels || {};

        if (room.host.deckIds && room.guest.deckIds) {
          room.phase = 'battle';
          // Host creates the authoritative initial GameState and sends sync_state
          send(room.host.ws, {
            type: 'both_decks_ready',
            guestDeckIds: room.guest.deckIds,
            guestCardLevels: room.guest.cardLevels,
          });
        } else {
          send(opp.ws, { type: 'opponent_deck_ready' });
        }
        break;
      }

      case 'sync_state': {
        const room = rooms.get(ws._roomCode);
        if (!room || !room.guest || ws._role !== 'host') return;
        room.host.pendingTurn = null;
        room.guest.pendingTurn = null;
        send(room.guest.ws, {
          type: 'state_update',
          state: msg.guestState,
          meta: msg.meta || null,
        });
        break;
      }

      case 'submit_turn': {
        const room = rooms.get(ws._roomCode);
        if (!room || !room.guest) return;
        const slot = ws._role === 'host' ? room.host : room.guest;
        const opp = ws._role === 'host' ? room.guest : room.host;

        slot.pendingTurn = {
          plays: msg.plays || [],
          snapped: Boolean(msg.snapped),
        };

        if (room.host.pendingTurn && room.guest.pendingTurn) {
          const guestTurn = room.guest.pendingTurn;
          room.host.pendingTurn = null;
          room.guest.pendingTurn = null;
          send(room.host.ws, {
            type: 'resolve_both_turns',
            guestPlays: guestTurn.plays,
            guestSnapped: guestTurn.snapped,
          });
        } else {
          send(opp.ws, { type: 'opponent_turn_ready' });
        }
        break;
      }

      case 'snap_notify': {
        const room = rooms.get(ws._roomCode);
        if (!room || !room.guest) return;
        const opp = ws._role === 'host' ? room.guest : room.host;
        send(opp.ws, { type: 'opponent_snapped' });
        break;
      }

      case 'retreat': {
        const room = rooms.get(ws._roomCode);
        if (!room || !room.guest) return;
        const opp = ws._role === 'host' ? room.guest : room.host;
        send(opp.ws, { type: 'opponent_retreated' });
        break;
      }

      case 'rematch_request': {
        const room = rooms.get(ws._roomCode);
        if (!room || !room.guest) return;
        room.phase = 'deal';
        room.host.deckIds = null;
        room.guest.deckIds = null;
        room.host.pendingTurn = null;
        room.guest.pendingTurn = null;
        send(room.host.ws, {
          type: 'match_ready_to_deal',
          code: room.code,
          role: 'host',
          opponentName: room.guest.name,
        });
        send(room.guest.ws, {
          type: 'match_ready_to_deal',
          code: room.code,
          role: 'guest',
          opponentName: room.host.name,
        });
        break;
      }

      case 'leave_room': {
        cleanupSocket(ws);
        break;
      }
    }
  });

  ws.on('close', () => cleanupSocket(ws));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`TMNT 2003 PvP WebSocket server listening on http://0.0.0.0:${PORT} (ws path: /ws)`);
});
