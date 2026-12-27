import { Router } from "express";
import { balls, matches, predictions, users, nextSequence } from "../config/db";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { bucketToIndex } from "../services/scoring.service";

export const predictionRouter = Router();

async function getPredictionWindow(matchId: string, innings: number) {
  const legalBalls = await balls().countDocuments({ match_id: matchId, innings });
  const open = legalBalls < 120 && legalBalls % 6 === 0;
  return {
    innings,
    open,
    locked: !open,
    openOver: open ? Math.floor(legalBalls / 6) + 1 : Math.floor(legalBalls / 6) + 1,
    legalBalls
  };
}

predictionRouter.get("/:id/predictions/status", async (req, res) => {
  const matchId = String(req.params.id);
  const innings = Number.isInteger(Number(req.query.innings)) ? Number(req.query.innings) : 1;
  if (innings < 1) return res.status(400).json({ error: "innings must be a positive integer" });
  if (!await matches().findOne({ id: matchId }, { projection: { id: 1 } })) {
    return res.status(404).json({ error: "Match not found" });
  }
  res.json(await getPredictionWindow(matchId, innings));
});

predictionRouter.post("/:id/predictions", requireAuth, async (req: AuthRequest, res) => {
  const matchId = String(req.params.id);
  const match = await matches().findOne({ id: matchId }, { projection: { id: 1 } });
  if (!match) return res.status(404).json({ error: "Match not found" });
  const { innings, over, bucket } = req.body || {};
  if (bucketToIndex(bucket) === null || !Number.isInteger(innings) || !Number.isInteger(over) || over < 1) {
    return res.status(400).json({ error: "Use innings, over, and a valid bucket" });
  }
  const window = await getPredictionWindow(matchId, innings);
  if (!window.open || over !== window.openOver) {
    return res.status(409).json({
      error: `Predictions are locked. Over ${window.openOver} is only open before its first ball.`,
      openOver: window.openOver
    });
  }
  try {
    await predictions().insertOne({
      id: await nextSequence("predictions"),
      match_id: matchId,
      user_id: req.user!.id,
      innings,
      over,
      bucket,
      score: null
    });
  } catch {
    return res.status(409).json({ error: "You already predicted this over" });
  }
  res.status(201).json({ innings, over, bucket });
});

predictionRouter.get("/:id/leaderboard", async (_req, res) => {
  const matchId = String(_req.params.id);
  const allUsers = await users().find({}, { projection: { id: 1, name: 1, _id: 0 } }).toArray();
  const rows = await Promise.all(allUsers.map(async (user) => {
    const userPredictions = await predictions().find({ match_id: matchId, user_id: user.id }).toArray();
    const points = userPredictions.reduce((sum, prediction) => sum + (prediction.score ?? 0), 0);
    return {
      id: user.id,
      name: user.name,
      points,
      predictions: userPredictions.length,
      scoredPredictions: userPredictions.filter((prediction) => prediction.score !== null).length
    };
  }));
  rows.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  res.json({ leaderboard: rows });
});
