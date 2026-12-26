import { Router } from "express";
import { db } from "../config/db";
import { requireAdmin } from "../middleware/auth";
import { getMatchStats, getScore } from "../services/stats.service";
import { simulateBall } from "../services/simulator.service";

export const matchRouter = Router();

matchRouter.get("/", (_req, res) => {
  const matches = (db.prepare("SELECT * FROM matches ORDER BY created_at DESC").all() as any[])
    .map((match) => ({ ...match, score: getScore(match.id) }));
  res.json({ matches });
});

matchRouter.get("/:id/balls", (req, res) => {
  const matchId = String(req.params.id);
  const match = db.prepare("SELECT id FROM matches WHERE id = ?").get(matchId);
  if (!match) return res.status(404).json({ error: "Match not found" });
  const parsedSince = Number(req.query.since);
  const since = req.query.since !== undefined && Number.isInteger(parsedSince) && parsedSince >= 0
    ? parsedSince
    : 0;
  const balls = db.prepare(
    "SELECT seq, innings, over, ball, runs, wicket, striker, bowler, commentary, timestamp FROM balls WHERE match_id = ? AND seq > ? ORDER BY seq ASC"
  ).all(matchId, since);
  res.json({ balls, score: getScore(matchId) });
});

matchRouter.get("/:id/score", (req, res) => {
  const matchId = String(req.params.id);
  const match = db.prepare("SELECT id FROM matches WHERE id = ?").get(matchId);
  if (!match) return res.status(404).json({ error: "Match not found" });
  res.json({ score: getScore(matchId) });
});

matchRouter.post("/:id/simulate", requireAdmin, (req, res) => {
  const ball = simulateBall(String(req.params.id));
  if (!ball) return res.status(404).json({ error: "Match not found" });
  res.status(201).json({ ball });
});
