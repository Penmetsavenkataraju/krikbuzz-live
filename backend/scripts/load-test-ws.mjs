import WebSocket from "ws";

const url = process.env.WS_URL || "ws://localhost:3001/ws?matchId=demo&since=0";
const clients = Number(process.env.CLIENTS || 50);
let received = 0;
let errors = 0;
let outOfOrder = 0;
const lastSeq = new Map();

const sockets = Array.from({ length: clients }, () => {
  const socket = new WebSocket(url);
  socket.on("message", (data) => {
    const message = JSON.parse(data.toString());
    if (message.type === "ball") {
      received++;
      const previous = lastSeq.get(socket) || 0;
      if (Number.isInteger(message.seq) && message.seq <= previous) outOfOrder++;
      if (Number.isInteger(message.seq)) lastSeq.set(socket, message.seq);
    }
  });
  socket.on("error", () => { errors++; });
  return socket;
});

setTimeout(() => {
  console.log(JSON.stringify({ clients, received, errors, outOfOrder }));
  sockets.forEach((socket) => socket.close());
}, 7000);
