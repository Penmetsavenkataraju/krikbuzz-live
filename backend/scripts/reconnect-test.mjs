import WebSocket from "ws";

const baseUrl = process.env.WS_URL || "ws://127.0.0.1:3001/ws?matchId=demo";
const initial = await new Promise((resolve, reject) => {
  const socket = new WebSocket(`${baseUrl}&since=0`);
  const seqs = [];
  const timeout = setTimeout(() => {
    socket.close();
    reject(new Error("Initial replay timed out"));
  }, 7000);
  socket.on("message", (data) => {
    const message = JSON.parse(data.toString());
    if (message.type === "ball") seqs.push(message.seq);
  });
  socket.on("close", () => {
    clearTimeout(timeout);
  });
  socket.on("open", () => {
    setTimeout(() => {
      clearTimeout(timeout);
      socket.close();
      resolve(seqs);
    }, 1200);
  });
  socket.on("error", reject);
});

if (!initial.length) throw new Error("No replay sequence was received");
let lastSeq = initial[initial.length - 1];
const resumed = await new Promise((resolve, reject) => {
  const socket = new WebSocket(`${baseUrl}&since=${lastSeq}`);
  const seqs = [];
  let timeout;
  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    socket.close();
    resolve(seqs);
  };
  timeout = setTimeout(() => finish(), 3000);
  socket.on("message", (data) => {
    const message = JSON.parse(data.toString());
    if (message.type === "ball") seqs.push(message.seq);
  });
  socket.on("open", () => {
    setTimeout(() => finish(), 1200);
  });
  socket.on("error", (error) => {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    reject(error);
  });
});

for (let index = 1; index < initial.length; index++) {
  if (initial[index] !== initial[index - 1] + 1) {
    throw new Error(`Initial replay is not consecutive at ${initial[index]}`);
  }
}
for (const seq of resumed) {
  if (seq <= lastSeq) throw new Error(`Reconnect replay returned stale seq ${seq}`);
  if (seq !== lastSeq + 1) throw new Error(`Reconnect replay skipped or duplicated sequence ${seq}`);
  lastSeq++;
}
console.log(JSON.stringify({ initialLastSeq: initial.at(-1), reconnectReceived: resumed.length, reconnect: "ok" }));
