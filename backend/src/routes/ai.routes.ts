import { Router } from "express";
import { db } from "../config/db";
import { getMatchStats } from "../services/stats.service";

export const aiRouter = Router();

aiRouter.post("/:id/ask", (req, res) => {
  const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
  if (!question) return res.status(400).json({ error: "question is required" });
  const matchId = String(req.params.id);
  const match = db.prepare("SELECT * FROM matches WHERE id = ?").get(matchId) as any;
  if (!match) return res.status(404).json({ error: "Match not found" });
  const stats = getMatchStats(matchId);
  const q = question.toLowerCase();
  let answer: string;
  if (
    (q.includes("top") || q.includes("highest") || q.includes("most")) &&
    (q.includes("scorer") || q.includes("run") || q.includes("batter"))
  ) {
    answer = stats.topScorer
      ? `${stats.topScorer.name} is the top scorer with ${stats.topScorer.runs} runs.`
      : "No batting runs have been recorded yet.";
  } else if (
    q.includes("what is the score") ||
    q.includes("current score") ||
    q.includes("total score") ||
    q.includes("total runs") ||
    q === "score" ||
    q === "runs"
  ) {
    answer = `${match.team_a} are ${stats.score.runs}/${stats.score.wickets} after ${stats.score.overs} overs.`;
  } else if (q.includes("how many wickets") || q.includes("number of wickets") || q.includes("wicket count")) {
    answer = `There ${stats.score.wickets === 1 ? "is" : "are"} ${stats.score.wickets} wicket${stats.score.wickets === 1 ? "" : "s"} recorded.`;
  } else if (q.includes("run rate") || q === "rate") {
    answer = `The current run rate is ${stats.score.runRate}.`;
  } else if (q.includes("last ball") || q.includes("latest ball") || q.includes("latest delivery")) {
    const last = stats.balls.at(-1);
    answer = last ? last.commentary : "No ball has been recorded yet.";
  } else if (q.includes("boundary") || q.includes("fours") || q.includes("sixes")) {
    const boundaries = stats.balls.filter((ball) => ball.runs === 4 || ball.runs === 6).length;
    answer = `${boundaries} boundary${boundaries === 1 ? "" : "ies"} have been recorded.`;
  } else if (q.includes("balls") && (q.includes("played") || q.includes("bowled") || q.includes("delivered"))) {
    answer = `${stats.score.legalBalls} legal ball${stats.score.legalBalls === 1 ? "" : "s"} have been recorded.`;
  } else {
    answer = "I can answer only about the stored score, wickets, run rate, top scorer, or last ball.";
  }
  res.json({ answer });
});

aiRouter.get("/:id/summary", (req, res) => {
  const matchId = String(req.params.id);
  const match = db.prepare("SELECT * FROM matches WHERE id = ?").get(matchId) as any;
  if (!match) return res.status(404).json({ error: "Match not found" });
  const inningsParam = Number(req.query.innings);
  const inningsRow = Number.isInteger(inningsParam) && inningsParam > 0
    ? db.prepare(
        "SELECT innings, highlights FROM innings_summaries WHERE match_id = ? AND innings = ?"
      ).get(matchId, inningsParam) as { innings: number; highlights: string } | undefined
    : db.prepare(
        "SELECT innings, highlights FROM innings_summaries WHERE match_id = ? ORDER BY innings DESC LIMIT 1"
      ).get(matchId) as { innings: number; highlights: string } | undefined;
  if (!inningsRow) return res.json({ innings: null, summary: [] });
  let summary: string[] = [];
  try {
    summary = JSON.parse(inningsRow.highlights);
  } catch {
    summary = [];
  }
  res.json({
    innings: inningsRow.innings,
    summary
  });
});
