const test = require("node:test");
const assert = require("node:assert/strict");
const WebSocket = require("ws");
const { createServer, stubTranscribe } = require("./index");

test("stubTranscribe returns deterministic text", () => {
  const a = stubTranscribe("hello world");
  const b = stubTranscribe("hello world");
  assert.equal(a, b);
  assert.match(a, /\[stub\]/);
});

test("signaling relays offer between peers", async () => {
  const { server } = createServer();
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  const a = new WebSocket(`ws://127.0.0.1:${port}`);
  const b = new WebSocket(`ws://127.0.0.1:${port}`);

  await Promise.all([
    new Promise((r) => a.once("open", r)),
    new Promise((r) => b.once("open", r)),
  ]);

  a.send(JSON.stringify({ type: "join", roomId: "test-room" }));
  b.send(JSON.stringify({ type: "join", roomId: "test-room" }));

  await Promise.all([
    new Promise((r) => a.once("message", r)),
    new Promise((r) => b.once("message", r)),
  ]);

  const offer = { sdp: "fake-offer" };
  const got = new Promise((resolve) => {
    b.once("message", (data) => resolve(JSON.parse(data.toString())));
  });

  a.send(JSON.stringify({ type: "signal", from: "alice", data: offer }));
  const relayed = await got;

  assert.equal(relayed.type, "signal");
  assert.equal(relayed.from, "alice");
  assert.deepEqual(relayed.data, offer);

  a.close();
  b.close();
  server.close();
});
