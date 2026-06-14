import { useCallback, useEffect, useRef, useState } from "react";

const SIGNAL_URL = import.meta.env.VITE_SIGNAL_URL || "ws://localhost:8080";

function stubTranscribe(textHint) {
  const words = (textHint || "listening").split(/\s+/).slice(0, 6);
  return `[stub] ${words.join(" ")}`;
}

export default function App() {
  const localVideo = useRef(null);
  const remoteVideo = useRef(null);
  const pcRef = useRef(null);
  const wsRef = useRef(null);

  const [room, setRoom] = useState("demo");
  const [name, setName] = useState("you");
  const [connected, setConnected] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [remoteTranscript, setRemoteTranscript] = useState("");

  const connectSignaling = useCallback(() => {
    const ws = new WebSocket(SIGNAL_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "join", roomId: room }));
      setConnected(true);
    };

    ws.onmessage = async (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === "signal" && pcRef.current) {
        if (msg.data?.sdp) {
          await pcRef.current.setRemoteDescription(msg.data);
          if (msg.data.type === "offer") {
            const answer = await pcRef.current.createAnswer();
            await pcRef.current.setLocalDescription(answer);
            ws.send(JSON.stringify({ type: "signal", from: name, data: answer }));
          }
        } else if (msg.data?.candidate) {
          await pcRef.current.addIceCandidate(msg.data);
        }
      }
      if (msg.type === "transcript") {
        setRemoteTranscript(msg.text);
      }
    };

    ws.onclose = () => setConnected(false);
  }, [room, name]);

  const startCall = async () => {
    connectSignaling();

    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    if (localVideo.current) localVideo.current.srcObject = stream;

    const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
    pcRef.current = pc;
    stream.getTracks().forEach((t) => pc.addTrack(t, stream));

    pc.ontrack = (ev) => {
      if (remoteVideo.current) remoteVideo.current.srcObject = ev.streams[0];
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate && wsRef.current?.readyState === 1) {
        wsRef.current.send(
          JSON.stringify({ type: "signal", from: name, data: ev.candidate })
        );
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    wsRef.current?.send(JSON.stringify({ type: "signal", from: name, data: offer }));

    // Stub transcription loop — swap for Whisper WASM/API when available
    const interval = setInterval(() => {
      const line = stubTranscribe(`room ${room} speaker ${name}`);
      setTranscript(line);
      wsRef.current?.send(JSON.stringify({ type: "transcript", from: name, text: line }));
    }, 3000);

    pc._transcriptInterval = interval;
  };

  useEffect(() => {
    return () => {
      pcRef.current?._transcriptInterval && clearInterval(pcRef.current._transcriptInterval);
      wsRef.current?.close();
      pcRef.current?.close();
    };
  }, []);

  return (
    <div className="app">
      <header>
        <h1>webrtc-transcribe</h1>
        <p>Peer video with a live caption overlay. Whisper stub runs offline.</p>
      </header>

      <div className="controls">
        <label>
          Room
          <input value={room} onChange={(e) => setRoom(e.target.value)} />
        </label>
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <button onClick={startCall} disabled={connected}>
          {connected ? "In call" : "Start call"}
        </button>
      </div>

      <div className="videos">
        <div className="pane">
          <video ref={localVideo} autoPlay muted playsInline />
          <div className="caption">{transcript}</div>
        </div>
        <div className="pane">
          <video ref={remoteVideo} autoPlay playsInline />
          <div className="caption remote">{remoteTranscript || "Waiting for remote…"}</div>
        </div>
      </div>
    </div>
  );
}
