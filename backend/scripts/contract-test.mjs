import WebSocket from "ws";

const base = process.env.API_URL || "http://127.0.0.1:3001";

async function request(path, options = {}) {
  const response = await fetch(`${base}${path}`, options);
  let body = {};
  try { body = await response.json(); } catch {}
  return { status: response.status, body };
}

async function jsonRequest(path, method, token, body) {
  return request(path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
}

const health = await request("/api/health");
if (health.status !== 200 || health.body.status !== "ok") throw new Error("Health contract failed");

const email = `contract-${Date.now()}@test.com`;
const signup = await jsonRequest("/api/auth/signup", "POST", null, {
  email, password: "secret1", name: "Contract Fan", role: "admin"
});
if (signup.status !== 201 || !signup.body.token || signup.body.user?.role !== "fan") {
  throw new Error("Signup contract failed");
}

const login = await jsonRequest("/api/auth/login", "POST", null, {
  email, password: "secret1"
});
if (login.status !== 200 || !login.body.token) throw new Error("Login contract failed");

const me = await jsonRequest("/api/auth/me", "GET", login.body.token);
if (me.status !== 200 || me.body.user?.role !== "fan") {
  throw new Error("Authenticated user role contract failed");
}

const matches = await request("/api/matches");
if (matches.status !== 200 || !Array.isArray(matches.body.matches)) throw new Error("Matches contract failed");

const balls = await request("/api/matches/demo/balls?since=0");
if (balls.status !== 200 || !Array.isArray(balls.body.balls)) throw new Error("Replay contract failed");

const score = await request("/api/matches/demo/score");
if (score.status !== 200 || !Number.isInteger(score.body.score?.runs) ||
    !Number.isInteger(score.body.score?.wickets) ||
    typeof score.body.score?.overs !== "string") {
  throw new Error("Score contract failed");
}

const leaderboard = await request("/api/matches/demo/leaderboard");
if (leaderboard.status !== 200 || !Array.isArray(leaderboard.body.leaderboard)) {
  throw new Error("Leaderboard contract failed");
}

const predictionStatus = await request("/api/matches/demo/predictions/status?innings=1");
if (predictionStatus.status !== 200 ||
    !Number.isInteger(predictionStatus.body.openOver) ||
    typeof predictionStatus.body.open !== "boolean") {
  throw new Error("Prediction status contract failed");
}
if (predictionStatus.body.open) {
  const prediction = await jsonRequest("/api/matches/demo/predictions", "POST", login.body.token, {
    innings: 1,
    over: predictionStatus.body.openOver,
    bucket: "6-10"
  });
  if (prediction.status !== 201) throw new Error("Prediction contract failed");
  const duplicate = await jsonRequest("/api/matches/demo/predictions", "POST", login.body.token, {
    innings: 1,
    over: predictionStatus.body.openOver,
    bucket: "11+"
  });
  if (duplicate.status !== 409) throw new Error("Duplicate prediction was not rejected");
}

const ask = await jsonRequest("/api/matches/demo/ask", "POST", login.body.token, {
  question: "who is the top scorer?"
});
if (ask.status !== 200 || typeof ask.body.answer !== "string") throw new Error("Ask contract failed");

const summary = await request("/api/matches/demo/summary");
if (summary.status !== 200 || !Array.isArray(summary.body.summary) ||
    (summary.body.summary.length !== 0 && summary.body.summary.length !== 3)) {
  throw new Error("Innings summary contract failed");
}

const unsupportedAsk = await jsonRequest("/api/matches/demo/ask", "POST", login.body.token, {
  question: "what is the weather in Mumbai?"
});
if (unsupportedAsk.status !== 200 ||
    !unsupportedAsk.body.answer.toLowerCase().includes("can answer only")) {
  throw new Error("Unsupported Ask Match question was not refused");
}

const abuse = await jsonRequest("/api/matches/demo/chat", "POST", login.body.token, {
  text: "you are stupid"
});
if (abuse.status !== 422) throw new Error("Chat moderation contract failed");

for (let index = 1; index <= 5; index++) {
  const chat = await jsonRequest("/api/matches/demo/chat", "POST", login.body.token, {
    text: `Great shot ${index}`
  });
  if (chat.status !== 201) throw new Error(`Chat rate test accepted only ${index - 1} messages`);
}
const limited = await jsonRequest("/api/matches/demo/chat", "POST", login.body.token, {
  text: "This is the sixth message"
});
if (limited.status !== 429) throw new Error("Chat rate limit did not return 429");

const chatHistory = await request("/api/matches/demo/chat");
if (chatHistory.status !== 200 || !Array.isArray(chatHistory.body.messages)) {
  throw new Error("Chat history contract failed");
}

const unauthorizedSimulate = await jsonRequest("/api/matches/demo/simulate", "POST", login.body.token, {});
if (unauthorizedSimulate.status !== 403) throw new Error("Fan simulate authorization failed");

const adminLogin = await jsonRequest("/api/auth/login", "POST", null, {
  email: "admin@krikbuzz.live",
  password: process.env.ADMIN_PASSWORD || "admin123"
});
if (adminLogin.status !== 200 || adminLogin.body.user?.role !== "admin") {
  throw new Error("Admin login contract failed");
}
const adminSimulate = await jsonRequest(
  "/api/matches/demo/simulate",
  "POST",
  adminLogin.body.token,
  {}
);
if (adminSimulate.status !== 201 || !Number.isInteger(adminSimulate.body.ball?.seq)) {
  throw new Error("Admin simulate contract failed");
}

await new Promise((resolve, reject) => {
  const socket = new WebSocket("ws://127.0.0.1:3001/ws?matchId=demo&since=0");
  let seen = 0;
  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    socket.close();
    if (seen > 0) resolve();
    else reject(new Error("WebSocket contract received no balls"));
  };
  const timeout = setTimeout(() => {
    finish();
  }, 7000);
  socket.on("open", () => {
    setTimeout(() => finish(), 1500);
  });
  socket.on("message", (data) => {
    const message = JSON.parse(data.toString());
    if (message.type === "ball" && Number.isInteger(message.seq)) seen++;
  });
  socket.on("error", (error) => {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    reject(error);
  });
});

console.log(JSON.stringify({
  health: "ok",
  signupLogin: "ok",
  matches: "ok",
  replay: "ok",
  leaderboard: "ok",
  ask: "ok",
  moderation: "ok",
  adminRole: "ok",
  websocket: "ok"
}, null, 2));
