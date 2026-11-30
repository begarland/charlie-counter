"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { tz, KINDS } from "@/lib/client";
import { PER_CHART, onChart } from "@/lib/stickers";
import WorksheetsCard from "./WorksheetsCard";

const fmtTime = (d) => new Date(d).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export default function Counter({ user }) {
  const [events, setEvents] = useState(null);
  const [yesterday, setYesterday] = useState(null);
  const [yesterdayPotty, setYesterdayPotty] = useState(null);
  const [stickers, setStickers] = useState(null);
  const [toast, setToast] = useState(null);
  const [bump, setBump] = useState("");
  const [err, setErr] = useState("");
  const [confirming, setConfirming] = useState(null); // id of the row asking "Remove?"
  const [unmark, setUnmark] = useState(null); // teeth kind waiting for a second tap to unmark
  const unmarkTimer = useRef();
  const toastTimer = useRef();

  const load = useCallback(async () => {
    const r = await fetch(`/api/today?tz=${encodeURIComponent(tz())}`, { cache: "no-store" });
    if (r.status === 401) return (window.location.href = "/login");
    if (!r.ok) return setErr("Couldn't load today's counts.");
    const j = await r.json();
    setEvents(j.events);
    setYesterday(j.yesterday);
    setYesterdayPotty(j.yesterdayPotty);
    setStickers(j.stickers);
    setErr("");
  }, []);

  useEffect(() => {
    load();
    // keep in sync with the other parent's phone
    const t = setInterval(load, 15000);
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [load]);

  async function log(kind) {
    navigator.vibrate?.(30);
    setBump(kind);
    setTimeout(() => setBump(""), 300);
    const temp = { id: `tmp-${Date.now()}`, kind, logged_by: user, created_at: new Date().toISOString() };
    setEvents((ev) => [temp, ...(ev || [])]);
    const r = await fetch("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind, tz: tz() }),
    });
    if (!r.ok) {
      setEvents((ev) => ev.filter((e) => e.id !== temp.id));
      setErr("That tap didn't save — check your connection and try again.");
      return;
    }
    const saved = await r.json();
    // teeth can only be marked once a day: if the other phone already did it, don't double up
    setEvents((ev) =>
      ev.some((e) => e.id !== temp.id && String(e.id) === String(saved.id))
        ? ev.filter((e) => e.id !== temp.id)
        : ev.map((e) => (e.id === temp.id ? saved : e))
    );
    clearTimeout(toastTimer.current);
    setToast(saved);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }

  async function remove(id) {
    setToast(null);
    const prev = events;
    setEvents((ev) => ev.filter((e) => e.id !== id));
    const r = await fetch(`/api/events?id=${id}`, { method: "DELETE" });
    if (!r.ok) { setEvents(prev); setErr("Couldn't remove that one."); }
  }

  function tapTeeth(kind) {
    const done = (events || []).find((e) => e.kind === kind);
    if (!done) return log(kind);
    if (!/^\d+$/.test(String(done.id))) return; // still saving
    if (unmark === kind) {
      clearTimeout(unmarkTimer.current);
      setUnmark(null);
      return remove(done.id);
    }
    setUnmark(kind);
    clearTimeout(unmarkTimer.current);
    unmarkTimer.current = setTimeout(() => setUnmark(null), 4000);
  }

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    window.location.href = "/login";
  }

  const count = (k) => (events || []).filter((e) => e.kind === k).length;
  const total = count("nose") + count("mouth");
  const today = new Date().toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" });

  let vsYesterday = "";
  if (events && yesterday !== null) {
    const d = total - yesterday;
    vsYesterday = d === 0 ? `Same as yesterday (${yesterday})` : `${Math.abs(d)} ${d > 0 ? "more" : "fewer"} than yesterday (${yesterday})`;
  }

  return (
    <main className="wrap">
      <div className="top">
        <div>
          <h1>Charlie Counter</h1>
          <div className="sub">{today}</div>
        </div>
        <Link className="pill" href="/trends">📈 Trends</Link>
      </div>

      <div className="taps">
        {["nose", "mouth"].map((k) => [k, KINDS[k]]).map(([k, v]) => (
          <button key={k} className={`tap ${k} ${bump === k ? "bump" : ""}`} onClick={() => log(k)} aria-label={`Log ${v.label}`}>
            <span className="emoji">{v.emoji}</span>
            <span className="label">{v.label}</span>
            <span className="count">{events ? count(k) : "–"}</span>
            <span className="hint">tap to log</span>
          </button>
        ))}
        <button className={`tap potty ${bump === "potty" ? "bump" : ""}`} onClick={() => log("potty")} aria-label="Log potty">
          <span className="emoji">{KINDS.potty.emoji}</span>
          <span className="mid">
            <span className="label">Potty</span>
            <span className="hint">{yesterdayPotty !== null ? `tap to log · ${yesterdayPotty} yesterday` : "tap to log"}</span>
          </span>
          <span className="count">{events ? count("potty") : "–"}</span>
        </button>
        <Link className="sticker-bar" href="/stickers" aria-label="Open sticker chart">
          <span>⭐ {stickers === null ? "–" : `${onChart(stickers)} of ${PER_CHART}`}</span>
          <span className="pips" aria-hidden="true">
            {Array.from({ length: PER_CHART }, (_, i) => <i key={i} className={stickers !== null && i < onChart(stickers) ? "on" : ""} />)}
          </span>
          <span className="go">Sticker chart ›</span>
        </Link>
      </div>

      <section className="card teeth">
        <h2>🪥 Teeth</h2>
        <div className="teeth-row">
          {["teeth_am", "teeth_pm"].map((k) => {
            const done = (events || []).find((e) => e.kind === k);
            return (
              <button key={k} className={`brush ${k} ${done ? "done" : ""}`} onClick={() => tapTeeth(k)}
                aria-pressed={!!done} aria-label={`${KINDS[k].label}${done ? " (done)" : ""}`}>
                <span className="b-top">
                  <span className="b-emoji">{KINDS[k].emoji}</span>
                  <span className="b-label">{k === "teeth_am" ? "Morning" : "Night"}</span>
                  <span className="check">{done ? "✓" : ""}</span>
                </span>
                <span className="b-sub">
                  {!events ? "–" : unmark === k ? "Tap again to unmark" : done ? `${fmtTime(done.created_at)} · ${done.logged_by}` : "Tap when brushed"}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <WorksheetsCard onChange={load} />

      {err && <p className="err">{err}</p>}

      <section className="card">
        <div className="total">
          <div>
            <h2 style={{ margin: 0 }}>Reminders today</h2>
            <div className="muted">{vsYesterday}</div>
          </div>
          <div className="big">{events ? total : "–"}</div>
        </div>
      </section>

      <section className="card">
        <h2>Today&apos;s log</h2>
        {events && events.length === 0 && <p className="muted" style={{ margin: 0 }}>Nothing yet today 🎉</p>}
        <ul className="log">
          {(events || []).map((e) => (
            <li key={e.id}>
              <span className={`dot ${e.kind}`} />
              <span>{KINDS[e.kind].label}</span>
              {confirming !== e.id && <span className="muted">· {e.logged_by}</span>}
              {confirming !== e.id && <span className="time">{fmtTime(e.created_at)}</span>}
              {typeof e.id === "number" || /^\d+$/.test(String(e.id)) ? (
                confirming === e.id ? (
                  <span className="confirm">
                    <button className="yes" onClick={() => { setConfirming(null); remove(e.id); }}>Remove</button>
                    <button className="no" onClick={() => setConfirming(null)}>Keep</button>
                  </span>
                ) : (
                  <button className="x" aria-label="Remove" onClick={() => setConfirming(e.id)}>×</button>
                )
              ) : <span className="x" />}
            </li>
          ))}
        </ul>
      </section>

      <p className="muted" style={{ textAlign: "center" }}>
        Signed in as {user} · <button className="linkbtn" onClick={logout}>Sign out</button>
      </p>

      {toast && (
        <div className="toast" role="status">
          <span>Logged {KINDS[toast.kind].label.toLowerCase()} {KINDS[toast.kind].emoji}</span>
          <button onClick={() => remove(toast.id)}>Undo</button>
        </div>
      )}
    </main>
  );
}
