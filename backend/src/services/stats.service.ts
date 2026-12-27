import { balls } from "../config/db";

export type BallRow = {
  seq: number; innings: number; over: number; ball: number; runs: number;
  wicket: number; striker: string; bowler: string; commentary: string; timestamp: string;
};

export function formatOvers(legalBalls: number): string {
  if (!Number.isInteger(legalBalls) || legalBalls < 0) return "0.0";
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function formatRunRate(runs: number, legalBalls: number): string {
  if (!Number.isFinite(runs) || runs < 0 || !Number.isInteger(legalBalls) || legalBalls <= 0) return "0.00";
  return (runs * 6 / legalBalls).toFixed(2);
}

export async function getScore(matchId: string, innings = 1) {
  const rows = await balls().find({ match_id: matchId, innings }).sort({ seq: 1 }).toArray();
  const runs = rows.reduce((sum, ball) => sum + ball.runs, 0);
  const wickets = rows.reduce((sum, ball) => sum + ball.wicket, 0);
  const legalBalls = rows.length;
  const overs = formatOvers(legalBalls);
  const runRate = formatRunRate(runs, legalBalls);
  return { runs, wickets, legalBalls, overs, runRate };
}

export async function getMatchStats(matchId: string) {
  const rows = await balls().find({ match_id: matchId }).sort({ seq: 1 }).toArray();
  const score = await getScore(matchId);
  const batters = new Map<string, number>();
  for (const ball of rows) {
    batters.set(ball.striker, (batters.get(ball.striker) || 0) + ball.runs);
  }
  const topScorer = [...batters.entries()].sort((a, b) => b[1] - a[1])[0];
  return { score, balls: rows as BallRow[], topScorer: topScorer ? { name: topScorer[0], runs: topScorer[1] } : null };
}
