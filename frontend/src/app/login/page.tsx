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
      <section className="authShell" aria-label={mode === "login" ? "Log in" : "Create account"}>
        <aside className="authVisual">
          <Link className="authBrand" href="/" aria-label="Go to Krikbuzz Live home">
            <span className="brandMark">K</span>
            <span>KRIKBUZZ <b>LIVE</b></span>
          </Link>
          <div className="authMatchPreview">
            <span className="liveTag">LIVE</span>
            <p>INDIA <b>vs</b> AUSTRALIA</p>
            <strong>265<span>/9</span></strong>
            <small>20.0 OVERS · CRR 13.25</small>
          </div>
          <blockquote>“The match is better when every fan is part of it.”</blockquote>
        </aside>

        <form className="authCard" onSubmit={submit} aria-busy={busy}>
          <div className="authMobileBrand">
            <Link className="authBrand" href="/" aria-label="Go to Krikbuzz Live home">
              <span className="brandMark">K</span><span>KRIKBUZZ <b>LIVE</b></span>
            </Link>
          </div>
          <p className="eyebrow">FAN ACCOUNT</p>
          <h1>{mode === "login" ? "Welcome back" : "Join the match"}</h1>
          <p className="authSubtitle">
            {mode === "login"
              ? "Log in to predict overs, chat with fans and follow every delivery."
              : "Create your free fan account and start predicting live match action."}
          </p>

          <div className="authTabs" role="tablist" aria-label="Authentication mode">
            <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "active" : ""} onClick={() => { setError(""); setMode("login"); }}>Log in</button>
            <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "active" : ""} onClick={() => { setError(""); setMode("signup"); }}>Sign up</button>
          </div>

          {mode === "signup" && (
            <label>
              Display name
              <input name="name" placeholder="Enter your name" autoComplete="name" value={name}
                onChange={(event) => setName(event.target.value)} required maxLength={100} />
            </label>
          )}
          <label>
            Email address
            <input name="email" type="email" placeholder="you@example.com" autoComplete="email" value={email}
              onChange={(event) => setEmail(event.target.value)} required maxLength={254} />
          </label>
          <label>
            Password
            <div className="passwordField">
              <input name="password" type={showPassword ? "text" : "password"}
                placeholder={mode === "login" ? "Enter your password" : "At least 6 characters"}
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
            {busy ? <span className="buttonLoading">Please wait...</span> : mode === "login" ? "Log in to match centre" : "Create fan account"}
          </button>
          <p className="authSwitch">
            {mode === "login" ? "New to Krikbuzz?" : "Already have an account?"}
            <button type="button" disabled={busy} onClick={() => { setError(""); setMode((current) => current === "login" ? "signup" : "login"); }}>
              {mode === "login" ? "Create account" : "Log in"}
            </button>
          </p>
        </form>
      </section>
    </main>
  );
}
