import WebSocket from "ws";

const replay = await fetch("http://127.0.0.1:3001/api/matches/demo/balls?since=0").then((r) => r.json());
const latestSeq = replay.balls.at(-1)?.seq || 0;
const socket = new WebSocket(`ws://127.0.0.1:3001/ws?matchId=demo&since=${latestSeq}`);
const timestamps = [];
const timeout = setTimeout(() => {
  socket.close();
  console.error("Cadence test timed out");
  process.exitCode = 1;
}, 10000);

socket.on("message", (data) => {
  const message = JSON.parse(data.toString());
  if (message.type !== "ball") return;
  timestamps.push(Date.now());
  if (timestamps.length >= 2) {
    const interval = timestamps[1] - timestamps[0];
    clearTimeout(timeout);
    socket.close();
    if (interval > 3000) {
      console.error(JSON.stringify({ intervalMs: interval, requiredMaxMs: 3000, cadence: "failed" }));
      process.exit(1);
    } else {
      console.log(JSON.stringify({ intervalMs: interval, requiredMaxMs: 3000, cadence: "ok" }));
      process.exit(0);
    }
  }
});

socket.on("error", (error) => {
  clearTimeout(timeout);
  console.error(error.message);
  process.exitCode = 1;
});
