import { Router } from "express";
import { matches, chatMessages, users, nextSequence } from "../config/db";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { consumeChatSlot } from "../middleware/rateLimit";
import { broadcastChat } from "../ws/hub";
import { moderateChatText } from "../services/ai.service";

export const chatRouter = Router();
chatRouter.get("/:id/chat", async (req, res) => {
  const matchId = String(req.params.id);
  if (!await matches().findOne({ id: matchId }, { projection: { id: 1 } })) {
    return res.status(404).json({ error: "Match not found" });
  }
  const rows = await chatMessages().find({ match_id: matchId }).sort({ id: 1 }).limit(100).toArray();
  const messages = await Promise.all(rows.map(async (row) => {
    const user = await users().findOne({ id: row.user_id }, { projection: { name: 1 } });
    return { id: row.id, text: row.text, createdAt: row.created_at, user: user?.name || "Unknown" };
  }));
  res.json({ messages });
});

chatRouter.post("/:id/chat", requireAuth, async (req: AuthRequest, res) => {
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!text) return res.status(400).json({ error: "Chat text is required" });
  if (text.length > 500) return res.status(400).json({ error: "Chat text is too long" });
  const matchId = String(req.params.id);
  const match = await matches().findOne({ id: matchId }, { projection: { id: 1 } });
  if (!match) return res.status(404).json({ error: "Match not found" });
  const moderation = await moderateChatText(text);
  if (!moderation.allowed) {
    return res.status(422).json({ error: moderation.reason || "Message blocked by AI moderation" });
  }
  if (!consumeChatSlot(req, res)) return;
  const id = await nextSequence("chatMessages");
  const createdAt = new Date().toISOString();
  await chatMessages().insertOne({
    id,
    match_id: matchId,
    user_id: req.user!.id,
    text,
    created_at: createdAt
  });
  const message = {
    id,
    matchId,
    user: req.user!.name,
    text,
    createdAt: new Date().toISOString()
  };
  broadcastChat(matchId, message);
  res.status(201).json({ message });
});
