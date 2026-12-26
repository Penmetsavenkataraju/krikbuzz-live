import { WebSocketServer, WebSocket } from "ws";
import { Server } from "http";
import { URL } from "url";
import { db } from "../config/db";
import Redis from "ioredis";

type Client = {
  socket: WebSocket;
  matchId: string;
  replaying: boolean;
  replayQueue: any[];
};
const clients = new Set<Client>();
let redisPublisher: Redis | null = null;
let redisSubscriber: Redis | null = null;
const instanceId = process.env.INSTANCE_ID || `${process.pid}-${Math.random().toString(36).slice(2)}`;

function publishToRedis(channel: string, payload: string) {
  if (redisPublisher) void redisPublisher.publish(channel, payload);
}

export function setupWebSocket(server: Server) {
  if (process.env.REDIS_URL) {
    redisPublisher = new Redis(process.env.REDIS_URL);
    redisSubscriber = new Redis(process.env.REDIS_URL);
    redisPublisher.on("error", (error) => console.error("Redis publisher unavailable:", error.message));
    redisSubscriber.on("error", (error) => console.error("Redis subscriber unavailable:", error.message));
    redisSubscriber.subscribe("krikbuzz:balls", "krikbuzz:chat", "krikbuzz:summary");
    redisSubscriber.on("message", (channel, payload) => {
      try {
        const message = JSON.parse(payload);
        if (message.source === instanceId) return;
        if (channel === "krikbuzz:balls") broadcastLocal(message.matchId, message.payload);
        if (channel === "krikbuzz:chat") broadcastChatLocal(message.matchId, message.payload);
        if (channel === "krikbuzz:summary") broadcastSummaryLocal(message.matchId, message.payload);
      } catch {
        // Ignore malformed cross-instance events.
      }
    });
  }
  const wss = new WebSocketServer({ server, path: "/ws" });
  wss.on("connection", (socket, request) => {
    const url = new URL(request.url || "", "http://localhost");
    const matchId = url.searchParams.get("matchId") || "";
    const rawSince = url.searchParams.get("since");
    const parsedSince = rawSince === null ? 0 : Number(rawSince);
    const since = Number.isInteger(parsedSince) && parsedSince >= 0 ? parsedSince : 0;
    if (!matchId) {
      socket.close(1008, "matchId is required");
      return;
    }
    if (!db.prepare("SELECT id FROM matches WHERE id = ?").get(matchId)) {
      socket.close(1008, "Match not found");
      return;
    }
    const client: Client = { socket, matchId, replaying: true, replayQueue: [] };
    clients.add(client);
    const missed = db.prepare(
      "SELECT seq, innings, over, ball, runs, wicket, striker, bowler, commentary, timestamp FROM balls WHERE match_id = ? AND seq > ? ORDER BY seq ASC"
    ).all(matchId, since) as any[];
    let previousSeq = since;
    for (const ball of missed) {
      if (!Number.isInteger((ball as any).seq) || (ball as any).seq <= previousSeq) continue;
      socket.send(JSON.stringify({ type: "ball", ...(ball as object) }));
      previousSeq = (ball as any).seq;
    }
    client.replaying = false;
    const queued = client.replayQueue
      .sort((a, b) => (a.seq || 0) - (b.seq || 0))
      .filter((ball, index, all) => Number.isInteger(ball.seq) &&
        ball.seq > previousSeq &&
        (index === 0 || ball.seq !== all[index - 1]?.seq));
    for (const ball of queued) socket.send(JSON.stringify(ball));
    client.replayQueue = [];
    socket.on("close", () => clients.delete(client));
  });
  return wss;
}

export function broadcastBall(matchId: string, ball: any) {
  const payload = JSON.stringify({ ...ball, type: "ball" });
  broadcastLocal(matchId, JSON.parse(payload));
  if (redisPublisher) {
    publishToRedis("krikbuzz:balls", JSON.stringify({
      source: instanceId,
      matchId,
      payload: { ...ball, type: "ball" }
    }));
  }
}

function broadcastLocal(matchId: string, ball: any) {
  const payload = JSON.stringify(ball);
  for (const client of clients) {
    if (client.matchId !== matchId || client.socket.readyState !== WebSocket.OPEN) continue;
    if (client.replaying) {
      client.replayQueue.push(ball);
    } else {
      client.socket.send(payload);
    }
  }
}

export function broadcastChat(matchId: string, message: any) {
  const payload = JSON.stringify({ type: "chat", message });
  broadcastChatLocal(matchId, JSON.parse(payload));
  if (redisPublisher) {
    publishToRedis("krikbuzz:chat", JSON.stringify({
      source: instanceId,
      matchId,
      payload: { type: "chat", message }
    }));
  }
}

export function broadcastCommentary(matchId: string, ball: any) {
  const payload = { type: "commentary", seq: ball.seq, commentary: ball.commentary };
  broadcastSummaryLocal(matchId, payload);
  if (redisPublisher) {
    publishToRedis("krikbuzz:summary", JSON.stringify({
      source: instanceId,
      matchId,
      payload
    }));
  }
}

function broadcastChatLocal(matchId: string, message: any) {
  const payload = JSON.stringify(message);
  for (const client of clients) {
    if (client.matchId === matchId && client.socket.readyState === WebSocket.OPEN) {
      client.socket.send(payload);
    }
  }
}

export function broadcastInningsSummary(matchId: string, summary: any) {
  const payload = { type: "innings_summary", ...summary };
  broadcastSummaryLocal(matchId, payload);
  if (redisPublisher) {
    publishToRedis("krikbuzz:summary", JSON.stringify({
      source: instanceId,
      matchId,
      payload
    }));
  }
}

function broadcastSummaryLocal(matchId: string, summary: any) {
  const payload = JSON.stringify(summary);
  for (const client of clients) {
    if (client.matchId === matchId && client.socket.readyState === WebSocket.OPEN) {
      client.socket.send(payload);
    }
  }
}
