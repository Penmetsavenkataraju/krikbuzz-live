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
    if (!authLoading && !user) router.replace(`/login?next=/matches/${matchId}`);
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
    api(`/api/matches/${matchId}/score`).then((data) => setServerScore(data.score)).catch(() => undefined);
  }, [matchId, balls.length, user]);

  useEffect(() => {
    if (!matchId || !user) return;
    api(`/api/matches/${matchId}/predictions/status?innings=1`).then(setPredictionWindow).catch(() => setPredictionWindow(null));
  }, [matchId, balls.length, user]);

  useEffect(() => {
    if (inningsSummary) setSummary(inningsSummary.summary);
  }, [inningsSummary]);

  const score = useMemo(() => {
    if (serverScore) return serverScore;
    const runs = balls.reduce((sum, ball) => sum + ball.runs, 0);
    const wickets = balls.reduce((sum, ball) => sum + ball.wicket, 0);
    return { runs, wickets, overs: `${Math.floor(balls.length / 6)}.${balls.length % 6}`, runRate: balls.length ? (runs * 6 / balls.length).toFixed(2) : "0.00" };
  }, [balls, serverScore]);

  const latestBalls = useMemo(() => [...balls].reverse().slice(0, 12), [balls]);
  const latestBall = balls.at(-1);
  const overBalls = useMemo(() => {
    if (!latestBall) return [];
    return balls.filter((ball) => ball.innings === latestBall.innings && ball.over === latestBall.over).slice(-6);
  }, [balls, latestBall]);

  const predict = async (bucket: string) => {
    if (!predictionWindow?.open) { setNotice("Predictions are locked once the over starts."); return; }
    try {
      await api(`/api/matches/${matchId}/predictions`, {
        method: "POST",
        body: JSON.stringify({ innings: predictionWindow.innings, over: predictionWindow.openOver, bucket })
      });
      setNotice(`Prediction saved for over ${predictionWindow.openOver}: ${bucket}`);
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
    if (!SpeechRecognition) { setNotice("Voice recognition is not supported by this browser."); return; }
    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.onresult = async (event: any) => {
      const spokenQuestion = event.results[0][0].transcript;
      setQuestion(spokenQuestion);
      try {
        const data = await api(`/api/matches/${matchId}/ask`, { method: "POST", body: JSON.stringify({ question: spokenQuestion }) });
        setAnswer(data.answer);
      } catch (err) { setNotice((err as Error).message); }
    };
    recognition.start();
  };

  const simulate = async () => {
    try { await api(`/api/matches/${matchId}/simulate`, { method: "POST", body: "{}" }); }
    catch (err) { setNotice((err as Error).message); }
  };

  if (authLoading || loading) return <main className="shell" id="main-content"><div className="panel state" role="status">Loading match...</div></main>;
  if (error) return <main className="shell"><div className="panel state error" role="alert">{error}</div></main>;
  if (!user) return <main className="shell" id="main-content"><div className="panel state">Redirecting to login...</div></main>;

  const teamACode = (match?.team_a || "IND").slice(0, 3).toUpperCase();
  const teamBCode = (match?.team_b || "AUS").slice(0, 3).toUpperCase();
  const innings = latestBall?.innings || 1;
  const inningsLabel = innings === 1 ? "1st innings" : innings === 2 ? "2nd innings" : `${innings}rd innings`;

  return (
    <main className="shell matchPage" id="main-content">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Krikbuzz Live home"><span className="brandMark">K</span><span>KRIKBUZZ <b>LIVE</b></span></Link>
        <div className="matchActions">
          {user.role === "admin" && <button className="adminButton" onClick={simulate}>Simulate ball</button>}
          <span className={connected ? "connection live" : "connection"} role="status"><i /> {connected ? "LIVE" : "RECONNECTING"}</span>
        </div>
      </header>

      <section className="broadcastScoreboard" aria-label="Live match score">
        <div className="matchMeta"><span className="liveTag">LIVE</span><span>{match?.title || "International cricket"}</span><span>{inningsLabel}</span></div>
        <div className="scoreboardMain">
          <div className="teamSide"><span className="teamBadge teamA">{teamACode}</span><div><span className="teamName">{match?.team_a || "India"}</span><span className="teamStatus">Batting</span></div></div>
          <div className="scoreCentre"><div className="mainScore">{score.runs}<span>/{score.wickets}</span></div><div className="oversText">({score.overs} OVERS)</div></div>
          <div className="teamSide teamAway"><div><span className="teamName">{match?.team_b || "Australia"}</span><span className="teamStatus">Bowling</span></div><span className="teamBadge teamB">{teamBCode}</span></div>
        </div>
        <div className="matchMetrics">
          <div><span>CRR</span><strong>{score.runRate}</strong></div>
          <div><span>RUNS</span><strong>{score.runs}</strong></div>
          <div><span>WICKETS</span><strong>{score.wickets}</strong></div>
          <div><span>BALLS</span><strong>{balls.length}</strong></div>
          <div className="latestOver"><span>THIS OVER</span><div className="overStrip">{overBalls.map((ball) => <b className={ball.wicket ? "overWicket" : ball.runs === 6 ? "overSix" : ball.runs === 4 ? "overFour" : ""} key={ball.seq}>{ball.wicket ? "W" : ball.runs}</b>)}</div></div>
        </div>
      </section>

      {notice && <div className="notice" role="status">{notice}</div>}

      <div className="matchLayout">
        <section className="panel liveFeed" aria-labelledby="ball-feed-heading">
          <div className="panelHeader"><div><span className="sectionKicker">MATCH CENTRE</span><h2 id="ball-feed-heading">Ball by ball</h2></div><span className="updatedLabel">Updated live</span></div>
          {latestBall && <div className="latestDelivery"><div className={`deliveryResult ${latestBall.wicket ? "wicket" : latestBall.runs === 6 ? "six" : latestBall.runs === 4 ? "four" : ""}`}>{latestBall.wicket ? "W" : latestBall.runs}</div><div><span>Latest delivery · {latestBall.over}.{latestBall.ball}</span><p>{latestBall.commentary}</p><small>{latestBall.striker} to {latestBall.bowler}</small></div></div>}
          {balls.length === 0 ? <div className="empty">Waiting for the first delivery...</div> : <div className="ballFeed" aria-live="polite">{latestBalls.map((ball) => <article className="ballRow" key={ball.seq}><div className={`ballMark ${ball.wicket ? "wicket" : ball.runs === 6 ? "six" : ball.runs === 4 ? "four" : ""}`}>{ball.wicket ? "W" : ball.runs}</div><div className="ballDetail"><strong>{ball.over}.{ball.ball}</strong><p>{ball.commentary}</p></div><time>{new Date(ball.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time></article>)}</div>}
        </section>

        <aside className="sideColumn">
          <section className="panel prediction" aria-labelledby="prediction-heading">
            <div className="panelHeader"><div><span className="sectionKicker">FAN CHALLENGE</span><h2 id="prediction-heading">Predict next over</h2></div><span className={predictionWindow?.open ? "windowOpen" : "windowLocked"}>{predictionWindow?.open ? "OPEN" : "LOCKED"}</span></div>
            <p>How many runs will the team score?</p>
            <div className="bucketRow">{["0-5", "6-10", "11+"].map((bucket) => <button key={bucket} onClick={() => predict(bucket)} disabled={!predictionWindow?.open}><strong>{bucket}</strong><span>RUNS</span></button>)}</div>
          </section>

          <section className="panel leaderboard" aria-labelledby="leaderboard-heading">
            <div className="panelHeader"><div><span className="sectionKicker">TOP FANS</span><h2 id="leaderboard-heading">Leaderboard</h2></div><span>THIS MATCH</span></div>
            {leaderboard.length === 0 && <p className="empty">No predictions scored yet.</p>}
            {leaderboard.slice(0, 5).map((row, index) => <div className="leader" key={row.id}><span className={`rank rank${index + 1}`}>{index + 1}</span><div><strong>{row.name}</strong><small>{row.scoredPredictions || 0} scored predictions</small></div><b>{row.points}<small>PTS</small></b></div>)}
          </section>

          <section className="panel" aria-labelledby="ask-heading">
            <div className="panelHeader"><div><span className="sectionKicker">MATCH INFO</span><h2 id="ask-heading">Ask the match</h2></div></div>
            <form onSubmit={ask} className="inlineForm"><input id="match-question" aria-label="Match question" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Who is the top scorer?" /><button className="primary" type="submit">Ask</button><button type="button" className="ghost voiceButton" onClick={voiceAsk} aria-label="Ask by voice">🎤</button></form>
            {answer && <p className="answer" role="status">{answer}</p>}
            {summary.length > 0 && <div className="inningsSummary">{summary.map((line) => <p key={line}>{line}</p>)}</div>}
          </section>
        </aside>

        <section className="panel chatPanel" aria-labelledby="chat-heading">
          <div className="panelHeader"><div><span className="sectionKicker">COMMUNITY</span><h2 id="chat-heading">Fan chat</h2></div><span className="liveChatCount">● LIVE</span></div>
          <div className="chatMessages" aria-live="polite">{[...historyChat, ...chat].length === 0 && <p className="empty">Be the first fan to say something.</p>} {[...historyChat, ...chat].slice(-40).map((message, index) => <div className="chatMessage" key={`${message.id || "live"}-${index}`}><span className="fanAvatar">{String(message.user || "F").slice(0, 1).toUpperCase()}</span><div><b>{message.user}</b><p>{message.text}</p></div></div>)}</div>
          <form onSubmit={submitChat} className="chatForm"><input aria-label="Chat message" value={chatText} onChange={(e) => setChatText(e.target.value)} maxLength={500} placeholder="Join the conversation..." /><button className="primary" type="submit">Send</button></form>
        </section>
      </div>
    </main>
  );
}
