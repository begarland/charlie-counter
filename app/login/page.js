"use client";
import { useState } from "react";

export default function Login() {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const r = await fetch("/api/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, password }),
    });
    if (r.ok) window.location.href = "/";
    else {
      setErr((await r.json().catch(() => ({}))).error || "Login failed");
      setBusy(false);
    }
  }

  return (
    <form className="login" onSubmit={submit}>
      <div className="emoji">🙈</div>
      <h1 style={{ margin: "8px 0 4px" }}>Charlie Counter</h1>
      <p className="muted" style={{ marginTop: 0 }}>Sign in to start counting</p>
      <input placeholder="Name" autoCapitalize="words" autoComplete="username" value={name} onChange={(e) => setName(e.target.value)} />
      <input placeholder="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      {err && <p className="err">{err}</p>}
      <button className="go" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
