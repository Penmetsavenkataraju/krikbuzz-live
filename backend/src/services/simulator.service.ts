import { db } from "../config/db";
import { broadcastBall, broadcastCommentary } from "../ws/hub";
import { enrichBallCommentary, generateBallCommentary, generateInningsHighlights } from "./ai.service";
import { broadcastInningsSummary } from "../ws/hub";
import { getPredictionPoints } from "./scoring.service";

const strikers = ["Virat Kohli", "Rohit Sharma", "KL Rahul", "Suryakumar Yadav"];
const bowlers = ["Jasprit Bumrah", "Pat Cummins", "Rashid Khan", "Mitchell Starc"];
let strikerIndex = 0;

export function simulateBall(matchId: string) {
  const insertBall = db.transaction(() => {
    const match = db.prepare("SELECT id FROM matches WHERE id = ?").get(matchId);
    if (!match) return null;
    const last = db.prepare(
      "SELECT seq FROM balls WHERE match_id = ? ORDER BY seq DESC LIMIT 1"
    ).get(matchId) as { seq: number } | undefined;
    const nextSeq = (last?.seq || 0) + 1;
    const legalBalls = db.prepare(
      "SELECT COUNT(*) AS count FROM balls WHERE match_id = ?"
    ).get(matchId) as { count: number };
    const innings = Math.floor(legalBalls.count / 120) + 1;
    const inningsBalls = legalBalls.count % 120;
    const ballNumber = inningsBalls % 6 + 1;
    const overNumber = Math.floor(inningsBalls / 6) + 1;
    const wicket = Math.random() < 0.055 ? 1 : 0;
    const outcomes = [0, 1, 1, 2, 3, 4, 6];
    const runs = wicket ? 0 : outcomes[Math.floor(Math.random() * outcomes.length)];
    const striker = strikers[strikerIndex++ % strikers.length];
    const bowler = bowlers[Math.floor(Math.random() * bowlers.length)];
    const commentary = generateBallCommentary({ striker, bowler, runs, wicket });
    const timestamp = new Date().toISOString();
    db.prepare(`
      INSERT INTO balls (match_id, seq, innings, over, ball, runs, wicket, striker, bowler, commentary, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(matchId, nextSeq, innings, overNumber, ballNumber, runs, wicket, striker, bowler, commentary, timestamp);
    const ball = { seq: nextSeq, innings, over: overNumber, ball: ballNumber, runs, wicket, striker, bowler, commentary, timestamp };
    if (ballNumber === 6) scoreOver(matchId, innings, overNumber);
    if (inningsBalls === 119) saveInningsSummary(matchId, innings);
    return ball;
  });
  const ball = insertBall();
  if (ball) {
    broadcastBall(matchId, ball);
    if (process.env.GROQ_API_KEY) {
      void enrichBallCommentary(ball).then((text) => {
        if (text === ball.commentary) return;
        db.prepare("UPDATE balls SET commentary = ? WHERE match_id = ? AND seq = ?")
          .run(text, matchId, ball.seq);
        broadcastCommentary(matchId, { seq: ball.seq, commentary: text });
      });
    }
  }
  return ball;
}

function scoreOver(matchId: string, innings: number, over: number) {
  const overBalls = db.prepare(
    "SELECT runs FROM balls WHERE match_id = ? AND innings = ? AND over = ?"
  ).all(matchId, innings, over) as { runs: number }[];
  const runs = overBalls.reduce((sum, ball) => sum + ball.runs, 0);
  const predictions = db.prepare(
    "SELECT id, bucket FROM predictions WHERE match_id = ? AND innings = ? AND over = ?"
  ).all(matchId, innings, over) as { id: number; bucket: string }[];
  for (const prediction of predictions) {
    const points = getPredictionPoints(prediction.bucket, runs);
    db.prepare("UPDATE predictions SET score = ? WHERE id = ?").run(points, prediction.id);
  }
}

function saveInningsSummary(matchId: string, innings: number) {
  const balls = db.prepare(
    "SELECT runs, wicket, striker FROM balls WHERE match_id = ? AND innings = ?"
  ).all(matchId, innings) as Array<{ runs: number; wicket: number; striker: string }>;
  const runs = balls.reduce((sum, ball) => sum + ball.runs, 0);
  const wickets = balls.reduce((sum, ball) => sum + ball.wicket, 0);
  const batterRuns = new Map<string, number>();
  let boundaries = 0;
  for (const ball of balls) {
    batterRuns.set(ball.striker, (batterRuns.get(ball.striker) || 0) + ball.runs);
    if (ball.runs === 4 || ball.runs === 6) boundaries++;
  }
  const top = [...batterRuns.entries()].sort((a, b) => b[1] - a[1])[0];
  const highlights = generateInningsHighlights({
    innings,
    runs,
    wickets,
    topScorer: top ? { name: top[0], runs: top[1] } : null,
    boundaries
  });
  db.prepare(
    "INSERT OR REPLACE INTO innings_summaries (match_id, innings, highlights) VALUES (?, ?, ?)"
  ).run(matchId, innings, JSON.stringify(highlights));
  broadcastInningsSummary(matchId, { innings, summary: highlights });
  return highlights;
}

export function startSimulator(matchId = "demo") {
  let timer: ReturnType<typeof setInterval> | undefined;
  const configuredInterval = Number(process.env.SIMULATOR_INTERVAL_MS);
  const intervalMs = Number.isInteger(configuredInterval) && configuredInterval > 0 && configuredInterval <= 3000
    ? configuredInterval
    : 2500;
  const start = () => {
    if (timer) clearInterval(timer);
    simulateBall(matchId);
    timer = setInterval(() => simulateBall(matchId), intervalMs);
  };
  start();
  return () => {
    if (timer) clearInterval(timer);
  };
}
