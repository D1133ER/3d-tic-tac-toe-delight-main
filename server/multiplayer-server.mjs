import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const PORT = Number(process.env.PORT || 8787);

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [6, 4, 2],
];

const rooms = new Map();

function emptyBoard() {
  return Array(9).fill(null);
}

function initialState() {
  return {
    board: emptyBoard(),
    turn: "X",
    status: { kind: "playing" },
    scores: { X: 0, O: 0, draws: 0 },
    moveHistory: [],
  };
}

function other(player) {
  return player === "X" ? "O" : "X";
}

function getWinner(board) {
  for (const line of LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  return null;
}

function isDraw(board) {
  return !getWinner(board) && board.every((cell) => cell !== null);
}

function applyMove(state, index, player) {
  if (state.status.kind !== "playing") return false;
  if (state.turn !== player) return false;
  if (state.board[index]) return false;

  const board = state.board.slice();
  board[index] = player;
  const win = getWinner(board);
  const draw = !win && isDraw(board);

  state.board = board;
  if (win) {
    state.status = { kind: "win", winner: win.winner, line: win.line };
    state.scores[win.winner] += 1;
  } else if (draw) {
    state.status = { kind: "draw" };
    state.scores.draws += 1;
  } else {
    state.status = { kind: "playing" };
  }

  state.turn = state.status.kind === "playing" ? other(player) : player;
  state.moveHistory = [...state.moveHistory, { index, player, ts: Date.now() }];
  return true;
}

function createRoomId() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

function connectedPlayers(room) {
  const ids = new Set();
  for (const stream of room.streams) ids.add(stream.playerId);
  return ids.size;
}

function roomSnapshot(room) {
  return {
    type: "state",
    roomId: room.id,
    playersConnected: connectedPlayers(room),
    state: room.state,
  };
}

function writeSse(res, payload) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function broadcastRoom(room) {
  const payload = roomSnapshot(room);
  for (const stream of room.streams) {
    writeSse(stream.res, payload);
  }
}

function sendJson(res, statusCode, body) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.end(JSON.stringify(body));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function ensureRoom(roomId, res) {
  const room = rooms.get(roomId);
  if (!room) {
    sendJson(res, 404, { error: "Room not found" });
    return null;
  }
  return room;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host}`);
  const parts = url.pathname.split("/").filter(Boolean);

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.end();
    return;
  }

  if (req.method === "GET" && url.pathname === "/health") {
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "POST" && url.pathname === "/rooms/create") {
    let roomId = createRoomId();
    while (rooms.has(roomId)) roomId = createRoomId();
    const playerId = randomUUID();

    const room = {
      id: roomId,
      state: initialState(),
      slots: { X: playerId, O: null },
      players: new Map([[playerId, "X"]]),
      streams: new Set(),
    };

    rooms.set(roomId, room);
    sendJson(res, 200, { roomId, playerId, player: "X" });
    return;
  }

  if (req.method === "POST" && parts.length === 3 && parts[0] === "rooms" && parts[2] === "join") {
    const room = ensureRoom(parts[1], res);
    if (!room) return;

    if (room.slots.O) {
      sendJson(res, 409, { error: "Room is full" });
      return;
    }

    const playerId = randomUUID();
    room.slots.O = playerId;
    room.players.set(playerId, "O");
    sendJson(res, 200, { roomId: room.id, playerId, player: "O" });
    return;
  }

  if (req.method === "GET" && parts.length === 3 && parts[0] === "rooms" && parts[2] === "events") {
    const room = ensureRoom(parts[1], res);
    if (!room) return;

    const playerId = url.searchParams.get("playerId");
    if (!playerId || !room.players.has(playerId)) {
      sendJson(res, 403, { error: "Invalid player" });
      return;
    }

    res.statusCode = 200;
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.flushHeaders?.();

    const stream = { res, playerId };
    room.streams.add(stream);
    writeSse(res, roomSnapshot(room));
    broadcastRoom(room);

    req.on("close", () => {
      room.streams.delete(stream);
      broadcastRoom(room);
    });
    return;
  }

  if (req.method === "POST" && parts.length === 3 && parts[0] === "rooms" && parts[2] === "action") {
    const room = ensureRoom(parts[1], res);
    if (!room) return;

    let body;
    try {
      body = await parseBody(req);
    } catch (err) {
      sendJson(res, 400, { error: err.message });
      return;
    }

    const { playerId, type, index, startingPlayer } = body;
    const symbol = room.players.get(playerId);
    if (!symbol) {
      sendJson(res, 403, { error: "Invalid player" });
      return;
    }

    if (type === "move") {
      if (typeof index !== "number" || index < 0 || index > 8) {
        sendJson(res, 400, { error: "Invalid move index" });
        return;
      }
      if (!applyMove(room.state, index, symbol)) {
        sendJson(res, 409, { error: "Illegal move" });
        return;
      }
      broadcastRoom(room);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (type === "new_round") {
      const starter = startingPlayer === "O" ? "O" : "X";
      room.state = {
        ...room.state,
        board: emptyBoard(),
        turn: starter,
        status: { kind: "playing" },
        moveHistory: [],
      };
      broadcastRoom(room);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (type === "reset_match") {
      room.state = initialState();
      broadcastRoom(room);
      sendJson(res, 200, { ok: true });
      return;
    }

    sendJson(res, 400, { error: "Unknown action type" });
    return;
  }

  if (req.method === "POST" && parts.length === 3 && parts[0] === "rooms" && parts[2] === "leave") {
    const room = ensureRoom(parts[1], res);
    if (!room) return;

    let body;
    try {
      body = await parseBody(req);
    } catch (err) {
      sendJson(res, 400, { error: err.message });
      return;
    }

    const { playerId } = body;
    if (!playerId || !room.players.has(playerId)) {
      sendJson(res, 200, { ok: true });
      return;
    }

    const symbol = room.players.get(playerId);
    room.players.delete(playerId);
    if (symbol === "X") room.slots.X = null;
    if (symbol === "O") room.slots.O = null;

    for (const stream of room.streams) {
      if (stream.playerId === playerId) {
        stream.res.end();
        room.streams.delete(stream);
      }
    }

    if (!room.slots.X && !room.slots.O) {
      rooms.delete(room.id);
      sendJson(res, 200, { ok: true });
      return;
    }

    broadcastRoom(room);
    sendJson(res, 200, { ok: true });
    return;
  }

  sendJson(res, 404, { error: "Not found" });
});

server.listen(PORT, () => {
  console.log(`Multiplayer server listening on http://localhost:${PORT}`);
});
