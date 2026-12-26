import { Router } from "express";
import { db } from "../config/db";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { consumeChatSlot } from "../middleware/rateLimit";
import { broadcastChat } from "../ws/hub";
import { moderateChatText } from "../services/ai.service";

export const chatRouter = Router();
chatRouter.get("/:id/chat", (req, res) => {
  const matchId = String(req.params.id);
  if (!db.prepare("SELECT id FROM matches WHERE id = ?").get(matchId)) {
    return res.status(404).json({ error: "Match not found" });
  }
  const messages = db.prepare(`
    SELECT cm.id, cm.text, cm.created_at AS createdAt, u.name AS user
    FROM chat_messages cm JOIN users u ON u.id = cm.user_id
    WHERE cm.match_id = ? ORDER BY cm.id ASC LIMIT 100
  `).all(matchId);
  res.json({ messages });
});

chatRouter.post("/:id/chat", requireAuth, async (req: AuthRequest, res) => {
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!text) return res.status(400).json({ error: "Chat text is required" });
  if (text.length > 500) return res.status(400).json({ error: "Chat text is too long" });
  const matchId = String(req.params.id);
  const match = db.prepare("SELECT id FROM matches WHERE id = ?").get(matchId);
  if (!match) return res.status(404).json({ error: "Match not found" });
  const moderation = await moderateChatText(text);
  if (!moderation.allowed) {
    return res.status(422).json({ error: moderation.reason || "Message blocked by AI moderation" });
  }
  if (!consumeChatSlot(req, res)) return;
  const result = db.prepare(
    "INSERT INTO chat_messages (match_id, user_id, text) VALUES (?, ?, ?)"
  ).run(matchId, req.user!.id, text);
  const message = {
    id: result.lastInsertRowid,
    matchId,
    user: req.user!.name,
    text,
    createdAt: new Date().toISOString()
  };
  broadcastChat(matchId, message);
  res.status(201).json({ message });
});
