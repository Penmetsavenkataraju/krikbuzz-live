import { balls, matches, predictions, inningsSummaries, nextSequence } from "../config/db";
import { broadcastBall, broadcastCommentary, broadcastInningsSummary } from "../ws/hub";
import { enrichBallCommentary, generateBallCommentary, generateInningsHighlights } from "./ai.service";
import { getPredictionPoints } from "./scoring.service";

const strikers = ["Virat Kohli", "Rohit Sharma", "KL Rahul", "Suryakumar Yadav"];
const bowlers = ["Jasprit Bumrah", "Pat Cummins", "Rashid Khan", "Mitchell Starc"];
let strikerIndex = 0;

export async function simulateBall(matchId: string) {
  const match = await matches().findOne({ id: matchId });
  if (!match) return null;

  const last = await balls().find({ match_id: matchId }).sort({ seq: -1 }).limit(1).next();
  const nextSeq = (last?.seq || 0) + 1;
  const legalBalls = await balls().countDocuments({ match_id: matchId });
  const innings = Math.floor(legalBalls / 120) + 1;
  const inningsBalls = legalBalls % 120;
  const ballNumber = inningsBalls % 6 + 1;
  const overNumber = Math.floor(inningsBalls / 6) + 1;
  const wicket = Math.random() < 0.055 ? 1 : 0;
  const outcomes = [0, 1, 1, 2, 3, 4, 6];
  const runs = wicket ? 0 : outcomes[Math.floor(Math.random() * outcomes.length)];
  const striker = strikers[strikerIndex++ % strikers.length];
  const bowler = bowlers[Math.floor(Math.random() * bowlers.length)];
  const commentary = generateBallCommentary({ striker, bowler, runs, wicket });
  const timestamp = new Date().toISOString();
  const ball = { seq: nextSeq, innings, over: overNumber, ball: ballNumber, runs, wicket, striker, bowler, commentary, timestamp };

  await balls().insertOne({ id: await nextSequence("balls"), match_id: matchId, ...ball });
  if (ballNumber === 6) await scoreOver(matchId, innings, overNumber);
  if (inningsBalls === 119) await saveInningsSummary(matchId, innings);

  broadcastBall(matchId, ball);
  if (process.env.GROQ_API_KEY) {
    void enrichBallCommentary(ball).then(async (text) => {
      if (text === ball.commentary) return;
      await balls().updateOne({ match_id: matchId, seq: ball.seq }, { $set: { commentary: text } });
      broadcastCommentary(matchId, { seq: ball.seq, commentary: text });
    });
  }
  return ball;
}

async function scoreOver(matchId: string, innings: number, over: number) {
  const overBalls = await balls().find({ match_id: matchId, innings, over }).toArray();
  const runs = overBalls.reduce((sum, ball) => sum + ball.runs, 0);
  const rows = await predictions().find({ match_id: matchId, innings, over }).toArray();
  await Promise.all(rows.map((prediction) =>
    predictions().updateOne(
      { id: prediction.id },
      { $set: { score: getPredictionPoints(prediction.bucket, runs) } }
    )
  ));
}

async function saveInningsSummary(matchId: string, innings: number) {
  const rows = await balls().find({ match_id: matchId, innings }).toArray();
  const runs = rows.reduce((sum, ball) => sum + ball.runs, 0);
  const wickets = rows.reduce((sum, ball) => sum + ball.wicket, 0);
  const batterRuns = new Map<string, number>();
  let boundaries = 0;
  for (const ball of rows) {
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
  await inningsSummaries().updateOne(
    { match_id: matchId, innings },
    { $set: { match_id: matchId, innings, highlights: JSON.stringify(highlights), created_at: new Date().toISOString() } },
    { upsert: true }
  );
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
    void simulateBall(matchId);
    timer = setInterval(() => void simulateBall(matchId), intervalMs);
  };
  start();
  return () => {
    if (timer) clearInterval(timer);
  };
}
