import { Response, NextFunction } from "express";
import { AuthRequest } from "./auth";

const events = new Map<string, number[]>();
const WINDOW_MS = 10_000;
const LIMIT = 5;

export function chatRateLimit(req: AuthRequest, res: Response, next: NextFunction) {
  const matchId = String(req.params.id);
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: "Authentication required" });
  const key = `${matchId}:${userId}`;
  const now = Date.now();
  const recent = (events.get(key) || []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= LIMIT) {
    const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - (now - recent[0])) / 1000));
    res.set("Retry-After", String(retryAfterSeconds));
    return res.status(429).json({
      error: "Rate limit exceeded. Maximum 5 messages per 10 seconds.",
      retryAfterSeconds
    });
  }
  res.set("X-RateLimit-Limit", String(LIMIT));
  res.set("X-RateLimit-Remaining", String(LIMIT - recent.length - 1));
  res.set("X-RateLimit-Reset", String(Math.ceil((now + WINDOW_MS) / 1000)));
  recent.push(now);
  events.set(key, recent);
  next();
}

export function consumeChatSlot(req: AuthRequest, res: Response): boolean {
  const matchId = String(req.params.id);
  const userId = req.user?.id;
  if (!userId) {
    res.status(401).json({ error: "Authentication required" });
    return false;
  }
  const key = `${matchId}:${userId}`;
  const now = Date.now();
  const recent = (events.get(key) || []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= LIMIT) {
    const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - (now - recent[0])) / 1000));
    res.set("Retry-After", String(retryAfterSeconds));
    res.status(429).json({
      error: "Rate limit exceeded. Maximum 5 messages per 10 seconds.",
      retryAfterSeconds
    });
    return false;
  }
  res.set("X-RateLimit-Limit", String(LIMIT));
  res.set("X-RateLimit-Remaining", String(LIMIT - recent.length - 1));
  res.set("X-RateLimit-Reset", String(Math.ceil((now + WINDOW_MS) / 1000)));
  recent.push(now);
  events.set(key, recent);
  return true;
}
