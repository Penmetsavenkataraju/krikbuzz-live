import WebSocket from "ws";

const instanceOne = process.env.INSTANCE_ONE_URL || "http://127.0.0.1:3001";
const instanceTwo = process.env.INSTANCE_TWO_URL || "http://127.0.0.1:3002";
const wsOne = process.env.INSTANCE_ONE_WS || "ws://127.0.0.1:3001";
const wsTwo = process.env.INSTANCE_TWO_WS || "ws://127.0.0.1:3002";

const login = await fetch(`${instanceOne}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    email: "admin@krikbuzz.live",
    password: process.env.ADMIN_PASSWORD || "admin123"
  })
}).then((response) => response.json());
if (!login.token) throw new Error("Admin login failed");

const openSocket = (wsBase) => new Promise((resolve, reject) => {
  const socket = new WebSocket(`${wsBase}/ws?matchId=demo&since=0`);
  const timeout = setTimeout(() => {
    socket.close();
    reject(new Error(`Timed out connecting to ${wsBase}`));
  }, 7000);
  socket.on("open", () => {
    clearTimeout(timeout);
    resolve(socket);
  });
  socket.on("error", reject);
});

const socketOne = await openSocket(wsOne);
const socketTwo = await openSocket(wsTwo);
const received = [[], []];

await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => {
    socketOne.close();
    socketTwo.close();
    reject(new Error("Cross-instance ball was not delivered to both sockets"));
  }, 7000);
  let remaining = 2;
  const receive = (index) => (data) => {
    const message = JSON.parse(data.toString());
    if (message.type !== "ball") return;
    received[index].push(message.seq);
    remaining--;
    if (remaining <= 0) {
      clearTimeout(timeout);
      resolve();
    }
  };
  socketOne.on("message", receive(0));
  socketTwo.on("message", receive(1));

  fetch(`${instanceOne}/api/matches/demo/simulate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${login.token}`
    },
    body: "{}"
  }).then((response) => {
    if (response.status !== 201) throw new Error(`Simulation returned ${response.status}`);
  }).catch(reject);
});

socketOne.close();
socketTwo.close();
console.log(JSON.stringify({
  instanceOne,
  instanceTwo,
  receivedOnInstanceOne: received[0].length,
  receivedOnInstanceTwo: received[1].length,
  redisCrossInstance: "ok"
}, null, 2));
