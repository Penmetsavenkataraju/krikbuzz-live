import { Router } from "express";
import { db } from "../config/db";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { bucketToIndex } from "../services/scoring.service";

export const predictionRouter = Router();

function getPredictionWindow(matchId: string, innings: number) {
  const row = db.prepare(
    "SELECT COUNT(*) AS count FROM balls WHERE match_id = ? AND innings = ?"
  ).get(matchId, innings) as { count: number };
  const legalBalls = row.count;
  const open = legalBalls < 120 && legalBalls % 6 === 0;
  return {
    innings,
    open,
    locked: !open,
    openOver: open ? Math.floor(legalBalls / 6) + 1 : Math.floor(legalBalls / 6) + 1,
    legalBalls
  };
}

predictionRouter.get("/:id/predictions/status", (req, res) => {
  const matchId = String(req.params.id);
  const innings = Number.isInteger(Number(req.query.innings)) ? Number(req.query.innings) : 1;
  if (innings < 1) return res.status(400).json({ error: "innings must be a positive integer" });
  if (!db.prepare("SELECT id FROM matches WHERE id = ?").get(matchId)) {
    return res.status(404).json({ error: "Match not found" });
  }
  res.json(getPredictionWindow(matchId, innings));
});

predictionRouter.post("/:id/predictions", requireAuth, (req: AuthRequest, res) => {
  const matchId = String(req.params.id);
  const match = db.prepare("SELECT id FROM matches WHERE id = ?").get(matchId);
  if (!match) return res.status(404).json({ error: "Match not found" });
  const { innings, over, bucket } = req.body || {};
  if (bucketToIndex(bucket) === null || !Number.isInteger(innings) || !Number.isInteger(over) || over < 1) {
    return res.status(400).json({ error: "Use innings, over, and a valid bucket" });
  }
  const window = getPredictionWindow(matchId, innings);
  if (!window.open || over !== window.openOver) {
    return res.status(409).json({
      error: `Predictions are locked. Over ${window.openOver} is only open before its first ball.`,
      openOver: window.openOver
    });
  }
  try {
    db.prepare(
      "INSERT INTO predictions (match_id, user_id, innings, over, bucket) VALUES (?, ?, ?, ?, ?)"
    ).run(matchId, req.user!.id, innings, over, bucket);
  } catch {
    return res.status(409).json({ error: "You already predicted this over" });
  }
  res.status(201).json({ innings, over, bucket });
});

predictionRouter.get("/:id/leaderboard", (_req, res) => {
  const matchId = String(_req.params.id);
  const rows = db.prepare(`
    SELECT u.id, u.name, COALESCE(SUM(p.score), 0) AS points,
      COUNT(p.id) AS predictions,
      COUNT(CASE WHEN p.score IS NOT NULL THEN 1 END) AS scoredPredictions
    FROM users u LEFT JOIN predictions p ON p.user_id = u.id AND p.match_id = ?
    GROUP BY u.id, u.name ORDER BY points DESC, u.name ASC
  `).all(matchId);
  res.json({ leaderboard: rows });
});
