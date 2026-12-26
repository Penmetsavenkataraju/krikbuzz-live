"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "../../context/AuthContext";

export default function LoginPage() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { user, authLoading, login, signup } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && user) {
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(next && next.startsWith("/matches/") ? next : "/matches/demo");
    }
  }, [authLoading, router, user]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "login") {
        await login(email.trim(), password);
      } else {
        await signup(email.trim(), password, name.trim());
      }
      const next = new URLSearchParams(window.location.search).get("next");
      router.push(next && next.startsWith("/matches/") ? next : "/matches/demo");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (authLoading) {
    return <main className="authPage" id="main-content"><div className="authCard" role="status">Checking your session...</div></main>;
  }

  return (
    <main className="authPage" id="main-content">
      <form className="authCard" onSubmit={submit} aria-busy={busy}>
        <Link className="brand" href="/" aria-label="Go to Krikbuzz Live home">‹ KRIKBUZZ LIVE</Link>
        <p className="eyebrow">FAN ACCOUNT</p>
        <h1>{mode === "login" ? "Welcome back" : "Join the match"}</h1>
        <p className="authSubtitle">
          {mode === "login"
            ? "Log in to predict overs, chat, and ask about the live match."
            : "Create a fan account. Admin roles are assigned only by the server."}
        </p>

        {mode === "signup" && (
          <label>
            Name
            <input name="name" autoComplete="name" value={name}
              onChange={(event) => setName(event.target.value)} required maxLength={100} />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" autoComplete="email" value={email}
            onChange={(event) => setEmail(event.target.value)} required maxLength={254} />
        </label>
        <label>
          Password
          <div className="passwordField">
            <input name="password" type={showPassword ? "text" : "password"}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password} onChange={(event) => setPassword(event.target.value)}
              minLength={6} required />
            <button type="button" className="passwordToggle"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </label>

        {error && <p className="authError" role="alert">{error}</p>}
        <button className="primary authSubmit" disabled={busy}>
          {busy ? "Please wait..." : mode === "login" ? "Log in" : "Create fan account"}
        </button>
        <button type="button" className="textButton" disabled={busy}
          onClick={() => {
            setError("");
            setMode((current) => current === "login" ? "signup" : "login");
          }}>
          {mode === "login" ? "New fan? Create account" : "Already have an account? Log in"}
        </button>
      </form>
    </main>
  );
}
