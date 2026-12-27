"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Match } from "../lib/types";

export default function HomePage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const { user, authLoading, logout } = useAuth();
  useEffect(() => {
    api("/api/matches")
      .then((data) => setMatches(data.matches))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);
  return (
    <main className="shell" id="main-content">
      <header className="topbar">
        <div className="brand"><span className="brandMark">K</span> KRIKBUZZ LIVE</div>
        {user ? (
          <button className="ghost" onClick={logout} aria-label={`Log out ${user.name}`}>Hi, {user.name} · Logout</button>
        ) : (
          <Link className="ghost" href="/login">Login</Link>
        )}
      </header>
      <section className="hero">
        <p className="eyebrow">LIVE MATCH CENTRE</p>
        <h1>Every ball.<br /><span>Every fan.</span></h1>
        <p className="heroCopy">Follow live scores, predict the next over and join the match conversation.</p>
      </section>
      {loading && <div className="panel state" role="status" aria-live="polite">Loading live matches...</div>}
      {error && <div className="panel state error" role="alert">{error}</div>}
      {!loading && !error && matches.length === 0 && <div className="panel state">No live matches yet.</div>}
      <div className="matchGrid">
        {matches.map((match) => (
          <Link className="matchCard" href={user ? `/matches/${match.id}` : `/login?next=/matches/${match.id}`} key={match.id}>
            <div className="liveLabel"><span /> LIVE</div>
            <h2>{match.team_a} vs {match.team_b}</h2>
            <p>{match.title}</p>
            <div className="scoreRow">
              <strong>{match.score.runs}/{match.score.wickets}</strong>
              <span>{match.score.overs} OV · CR {match.score.runRate}</span>
            </div>
            <span className="primary matchLinkButton">
              {authLoading ? "Checking account..." : user ? "Open match" : "Login to open match"}
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
