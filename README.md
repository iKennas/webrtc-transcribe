# webrtc-transcribe

WebRTC video call demo with a live transcription overlay. A small Node
signaling server relays SDP/ICE between peers; the React client renders
local and remote video with caption bars updated every few seconds.

I wanted to see captions on a call without sending audio to a cloud API,
so the default path uses a deterministic **Whisper stub** — swap in
`whisper.cpp` WASM or a local server when you have a model.

## Run

Terminal 1 — signaling server:

```bash
cd server
npm install
npm start
# listens on http://localhost:8080
```

Terminal 2 — React client:

```bash
cd client
npm install
npm run dev
# open http://localhost:5173 in two tabs (or two browsers) with the same room
```

Click **Start call** in each tab. The first peer creates an offer; the
second answers. Captions appear at the bottom of each video pane.

| Env var | Default | Purpose |
|---------|---------|---------|
| `PORT` | `8080` | Signaling port |
| `VITE_SIGNAL_URL` | `ws://localhost:8080` | Client WebSocket URL |

## Layout

```
webrtc-transcribe/
├── server/
│   ├── index.js          WebSocket signaling + stubTranscribe()
│   └── index.test.js
├── client/
│   └── src/App.jsx       WebRTC + caption overlay
├── .github/workflows/ci.yml
└── README.md
```

## Tests

```bash
cd server && npm test
```

Client build is checked in CI (`npm run build`).

## License

MIT — see [LICENSE](LICENSE).
