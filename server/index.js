const http = require("http");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 8080;

/** In-memory room registry: roomId -> Set<WebSocket> */
const rooms = new Map();

function getRoom(id) {
  if (!rooms.has(id)) {
    rooms.set(id, new Set());
  }
  return rooms.get(id);
}

function broadcast(room, sender, payload) {
  const msg = JSON.stringify(payload);
  for (const peer of room) {
    if (peer !== sender && peer.readyState === 1) {
      peer.send(msg);
    }
  }
}

function createServer() {
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("webrtc-transcribe signaling server\n");
  });

  const wss = new WebSocketServer({ server });

  wss.on("connection", (ws) => {
    ws.roomId = null;

    ws.on("message", (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (msg.type === "join") {
        ws.roomId = msg.roomId || "default";
        getRoom(ws.roomId).add(ws);
        ws.send(JSON.stringify({ type: "joined", roomId: ws.roomId }));
        return;
      }

      if (!ws.roomId) return;
      const room = getRoom(ws.roomId);

      if (msg.type === "signal") {
        broadcast(room, ws, { type: "signal", from: msg.from, data: msg.data });
      } else if (msg.type === "transcript") {
        broadcast(room, ws, { type: "transcript", from: msg.from, text: msg.text });
      }
    });

    ws.on("close", () => {
      if (ws.roomId) {
        getRoom(ws.roomId).delete(ws);
      }
    });
  });

  return { server, wss, rooms };
}

/** Deterministic stub when no Whisper model is available. */
function stubTranscribe(audioHint) {
  const seed = (audioHint || "silence").slice(0, 32);
  return `[stub] heard: ${seed || "..."}`;
}

if (require.main === module) {
  const { server } = createServer();
  server.listen(PORT, () => {
    console.log(`signaling on http://localhost:${PORT}`);
  });
}

module.exports = { createServer, getRoom, stubTranscribe, broadcast };
