"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api } from "../../../lib/api";
import { Ball, Match } from "../../../lib/types";
import { useMatchSocket } from "../../../hooks/useMatchSocket";
import { useAuth } from "../../../context/AuthContext";

export default function MatchPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const matchId = params.id;
  const { user, authLoading } = useAuth();
  const [match, setMatch] = useState<Match | null>(null);
  const [initialBalls, setInitialBalls] = useState<Ball[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [chatText, setChatText] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [notice, setNotice] = useState("");
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [historyChat, setHistoryChat] = useState<any[]>([]);
  const [summary, setSummary] = useState<string[]>([]);
  const [predictionWindow, setPredictionWindow] = useState<{ innings: number; open: boolean; openOver: number } | null>(null);
  const [serverScore, setServerScore] = useState<{ runs: number; wickets: number; overs: string; runRate: string } | null>(null);
  const { balls, chat, inningsSummary, connected } = useMatchSocket(matchId, initialBalls, Boolean(user));

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/login?next=/matches/${matchId}`);
    }
  }, [authLoading, matchId, router, user]);

  useEffect(() => {
    if (authLoading || !user) return;
    Promise.all([
      api("/api/matches"),
      api(`/api/matches/${matchId}/balls?since=0`),
      api(`/api/matches/${matchId}/chat`),
      api(`/api/matches/${matchId}/summary`)
    ]).then(([matches, ballsData, chatData, summaryData]) => {
      setMatch(matches.matches.find((item: Match) => item.id === matchId) || null);
      setInitialBalls(ballsData.balls);
      setServerScore(ballsData.score);
      setHistoryChat(chatData.messages || []);
      setSummary(summaryData.summary || []);
    }).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [authLoading, matchId, user]);

  const loadLeaderboard = () => {
    if (!user) return;
    api(`/api/matches/${matchId}/leaderboard`).then((data) => setLeaderboard(data.leaderboard)).catch((err) => setNotice(err.message));
  };
  useEffect(loadLeaderboard, [matchId, user]);

  useEffect(() => {
    if (!matchId || !user) return;
    api(`/api/matches/${matchId}/score`)
      .then((data) => setServerScore(data.score))
      .catch(() => undefined);
  }, [matchId, balls.length, user]);

  useEffect(() => {
    if (!matchId || !user) return;
    api(`/api/matches/${matchId}/predictions/status?innings=1`)
      .then(setPredictionWindow)
      .catch(() => setPredictionWindow(null));
  }, [matchId, balls.length, user]);

  useEffect(() => {
    if (!inningsSummary) return;
    setSummary(inningsSummary.summary);
  }, [inningsSummary]);

  const score = useMemo(() => {
    if (serverScore) return serverScore;
    const runs = balls.reduce((sum, ball) => sum + ball.runs, 0);
    const wickets = balls.reduce((sum, ball) => sum + ball.wicket, 0);
    return {
      runs,
      wickets,
      overs: `${Math.floor(balls.length / 6)}.${balls.length % 6}`,
      runRate: balls.length ? (runs * 6 / balls.length).toFixed(2) : "0.00"
    };
  }, [balls]);

  const predict = async (bucket: string) => {
    if (!user) { setNotice("Log in to make a prediction."); return; }
    if (!predictionWindow?.open) { setNotice("Predictions are locked once the over starts."); return; }
    try {
      const nextOver = predictionWindow.openOver;
      await api(`/api/matches/${matchId}/predictions`, {
        method: "POST", body: JSON.stringify({ innings: predictionWindow.innings, over: nextOver, bucket })
      });
      setNotice(`Prediction saved for over ${nextOver}: ${bucket}`);
      loadLeaderboard();
    } catch (err) { setNotice((err as Error).message); }
  };

  const submitChat = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!chatText.trim()) return;
    try {
      await api(`/api/matches/${matchId}/chat`, { method: "POST", body: JSON.stringify({ text: chatText }) });
      setChatText("");
    } catch (err) { setNotice((err as Error).message); }
  };
  const ask = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const data = await api(`/api/matches/${matchId}/ask`, { method: "POST", body: JSON.stringify({ question }) });
      setAnswer(data.answer);
    } catch (err) { setNotice((err as Error).message); }
  };
  const voiceAsk = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setNotice("Voice recognition is not supported by this browser.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.onresult = async (event: any) => {
      const spokenQuestion = event.results[0][0].transcript;
      setQuestion(spokenQuestion);
      try {
        const data = await api(`/api/matches/${matchId}/ask`, {
          method: "POST",
          body: JSON.stringify({ question: spokenQuestion })
        });
        setAnswer(data.answer);
      } catch (err) {
        setNotice((err as Error).message);
      }
    };
    recognition.start();
  };
  const simulate = async () => {
    try { await api(`/api/matches/${matchId}/simulate`, { method: "POST", body: "{}" }); }
    catch (err) { setNotice((err as Error).message); }
  };

  if (authLoading || loading) return <main className="shell" id="main-content"><div className="panel state" role="status" aria-live="polite">Loading match...</div></main>;
  if (error) return <main className="shell"><div className="panel state error" role="alert">{error}</div></main>;

  if (!user) return (
    <main className="shell" id="main-content">
      <div className="panel state" role="status" aria-live="polite">Redirecting to login...</div>
    </main>
  );

  return (
    <main className="shell matchPage" id="main-content">
      <header className="topbar">
        <Link className="brand" href="/">‹ KRIKBUZZ LIVE</Link>
        <span className={connected ? "connection live" : "connection"} role="status" aria-live="polite">
          {connected ? "● LIVE" : "○ RECONNECTING"}
        </span>
      </header>
      <section className="scoreHero" aria-label="Live score">
        <div>
          <p className="eyebrow">1ST INNINGS · LIVE</p>
          <h1>{match?.team_a || "India"} <span>vs</span> {match?.team_b || "Australia"}</h1>
        </div>
        <div className="bigScore">{score.runs}<small>/{score.wickets}</small></div>
        <div className="scoreMeta"><strong>{score.overs}</strong><span>OVERS</span><strong>{score.runRate}</strong><span>RUN RATE</span></div>
      </section>
      {notice && <div className="notice" role="status" aria-live="polite">{notice}</div>}
      {user?.role === "admin" && <button className="adminButton" onClick={simulate}>Admin: simulate ball</button>}
      <div className="matchLayout">
        <section className="panel" aria-labelledby="ball-feed-heading">
          <div className="panelHeader"><h2 id="ball-feed-heading">Ball by ball</h2><span>Latest 100</span></div>
          {balls.length === 0 ? <div className="empty">Waiting for the first delivery...</div> : (
            <div className="ballFeed" aria-live="polite">
              {[...balls].reverse().map((ball) => (
                <article className="ballRow" key={ball.seq}>
                  <div className={`ballMark ${ball.wicket ? "wicket" : ball.runs === 6 ? "six" : ball.runs === 4 ? "four" : ""}`}>
                    {ball.wicket ? "W" : ball.runs}
                  </div>
                  <div><strong>{ball.over}.{ball.ball}</strong><p>{ball.commentary}</p></div>
                </article>
              ))}
            </div>
          )}
        </section>
        <aside className="sideColumn">
          <section className="panel prediction" aria-labelledby="prediction-heading">
            <div className="panelHeader"><h2 id="prediction-heading">Predict next over</h2></div>
            <p>How many runs will be scored?</p>
            <div className="bucketRow">
              {["0-5", "6-10", "11+"].map((bucket) => (
                <button key={bucket} onClick={() => predict(bucket)} disabled={!predictionWindow?.open}>
                  {bucket}
                </button>
              ))}
            </div>
          </section>
          <section className="panel leaderboard" aria-labelledby="leaderboard-heading">
            <div className="panelHeader"><h2 id="leaderboard-heading">Leaderboard</h2></div>
            {leaderboard.length === 0 && <p className="empty">No predictions scored yet.</p>}
            {leaderboard.slice(0, 5).map((row, index) => (
              <div className="leader" key={row.id}><span>{index + 1}</span><strong>{row.name}</strong><b>{row.points}</b></div>
            ))}
          </section>
          <section className="panel" aria-labelledby="ask-heading">
            <div className="panelHeader"><h2 id="ask-heading">Ask the match</h2></div>
            <form onSubmit={ask} className="inlineForm">
              <input id="match-question" aria-label="Match question" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Who is the top scorer?" />
              <button className="primary" type="submit">Ask</button>
              <button type="button" className="ghost" onClick={voiceAsk} aria-label="Ask by voice">🎤</button>
            </form>
            {answer && <p className="answer" role="status">{answer}</p>}
            {summary.length > 0 && (
              <div className="inningsSummary">
                {summary.map((line) => <p key={line}>{line}</p>)}
              </div>
            )}
          </section>
        </aside>
        <section className="panel chatPanel" aria-labelledby="chat-heading">
          <div className="panelHeader"><h2 id="chat-heading">Fan chat</h2><span>Live</span></div>
          <div className="chatMessages" aria-live="polite">
            {[...historyChat, ...chat].length === 0 && <p className="empty">Be the first fan to say something.</p>}
            {[...historyChat, ...chat].map((message, index) => <div className="chatMessage" key={`${message.id || "live"}-${index}`}><b>{message.user}</b><span>{message.text}</span></div>)}
          </div>
          <form onSubmit={submitChat} className="chatForm">
            <input aria-label="Chat message" value={chatText} onChange={(e) => setChatText(e.target.value)} maxLength={500} placeholder={user ? "Say something..." : "Log in to chat"} />
            <button className="primary" type="submit" disabled={!user}>Send</button>
          </form>
        </section>
      </div>
    </main>
  );
}
