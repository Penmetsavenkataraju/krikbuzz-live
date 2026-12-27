import { Router } from "express";
import { matches, balls } from "../config/db";
import { requireAdmin } from "../middleware/auth";
import { getMatchStats, getScore } from "../services/stats.service";
import { simulateBall } from "../services/simulator.service";

export const matchRouter = Router();

matchRouter.get("/", async (_req, res) => {
  const rows = await matches().find().sort({ created_at: -1 }).toArray();
  const result = await Promise.all(rows.map(async (match) => ({ ...match, score: await getScore(match.id) })));
  res.json({ matches: result });
});

matchRouter.get("/:id/balls", async (req, res) => {
  const matchId = String(req.params.id);
  const match = await matches().findOne({ id: matchId }, { projection: { id: 1 } });
  if (!match) return res.status(404).json({ error: "Match not found" });
  const parsedSince = Number(req.query.since);
  const since = req.query.since !== undefined && Number.isInteger(parsedSince) && parsedSince >= 0
    ? parsedSince
    : 0;
  const rows = await balls().find(
    { match_id: matchId, seq: { $gt: since } },
    { projection: { _id: 0, match_id: 0 } }
  ).sort({ seq: 1 }).toArray();
  res.json({ balls: rows, score: await getScore(matchId) });
});

matchRouter.get("/:id/score", async (req, res) => {
  const matchId = String(req.params.id);
  const match = await matches().findOne({ id: matchId }, { projection: { id: 1 } });
  if (!match) return res.status(404).json({ error: "Match not found" });
  res.json({ score: await getScore(matchId) });
});

matchRouter.post("/:id/simulate", requireAdmin, async (req, res) => {
  const ball = await simulateBall(String(req.params.id));
  if (!ball) return res.status(404).json({ error: "Match not found" });
  res.status(201).json({ ball });
});
