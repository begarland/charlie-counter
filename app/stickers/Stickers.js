"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Train from "./Train";
import Emoji from "../Emoji";
import WorksheetsCard from "../WorksheetsCard";
import { STICKERS } from "@/lib/stickers";
import { tz } from "@/lib/client";

export default function Stickers({ kid = false }) {
  const [s, setS] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [party, setParty] = useState(0); // bumps to replay the confetti
  const timer = useRef();
  const lock = useRef(false);
  const [picking, setPicking] = useState(false); // kid: sticker picker open
  const [teeth, setTeeth] = useState(null); // kid view: { am, pm } for today
  const [brushed, setBrushed] = useState(""); // which button just got marked (for the pop) // set synchronously so a second tap in the same instant can't slip through

  const load = useCallback(async () => {
    const r = await fetch("/api/stickers", { cache: "no-store" });
    if (r.status === 401) return (window.location.href = "/login");
    if (!r.ok) return setErr("Couldn't load the sticker chart.");
    setS(await r.json());
    setErr("");
    if (kid) {
      const t = await fetch(`/api/teeth?tz=${encodeURIComponent(tz())}`, { cache: "no-store" });
      if (t.ok) setTeeth(await t.json());
    }
  }, [kid]);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [load]);

  async function change(method, emoji) {
    setPicking(false);
    if (lock.current) return;
    lock.current = true;
    const cooldown = method === "POST" ? (kid ? 2500 : 800) : 0;
    setBusy(true);
    setConfirmRemove(false);
    let r;
    try {
      r = await fetch("/api/stickers", {
        method,
        headers: emoji ? { "content-type": "application/json" } : undefined,
        body: emoji ? JSON.stringify({ emoji }) : undefined,
      });
    } catch {
      r = { ok: false };
    }
    setTimeout(() => { lock.current = false; setBusy(false); }, r.ok ? cooldown : 0);
    if (!r.ok) return setErr("That didn't save — check your connection and try again.");
    setS(await r.json());
    if (method === "POST") {
      navigator.vibrate?.([30, 40, 30]);
      setJustAdded(true);
      setParty((n) => n + 1);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setJustAdded(false), 900);
    }
  }

  // while the picker is open, the page behind it can't scroll
  useEffect(() => {
    if (!picking) return;
    const html = document.documentElement, body = document.body;
    const prev = [html.style.overflow, body.style.overflow];
    html.style.overflow = body.style.overflow = "hidden";
    return () => { [html.style.overflow, body.style.overflow] = prev; };
  }, [picking]);

  async function markTeeth(kind) {
    const key = kind === "teeth_am" ? "am" : "pm";
    if (!teeth || teeth[key] || lock.current) return;
    lock.current = true;
    setTeeth((t) => ({ ...t, [key]: { by: "Charlie", at: new Date().toISOString() } })); // show it right away
    navigator.vibrate?.([30, 40, 30]);
    setBrushed(key);
    setTimeout(() => setBrushed(""), 900);
    try {
      const r = await fetch("/api/teeth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, tz: tz() }),
      });
      if (!r.ok) throw new Error();
      setTeeth(await r.json());
    } catch {
      setErr("That didn't save — check your connection and try again.");
      load();
    } finally {
      lock.current = false;
    }
  }

  function tapRemove() {
    if (!confirmRemove) {
      setConfirmRemove(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setConfirmRemove(false), 4000);
    } else change("DELETE");
  }

  const full = s && s.chart.length >= s.perChart;
  const left = s ? s.perChart - s.chart.length : 0;

  return (
    <main className={`wrap stickers-page ${kid ? "kid" : ""}`}>
      {/* the chart's hand-drawn font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Patrick+Hand&display=swap" />
      {!kid && (
        <div className="top">
          <div>
            <h1>Sticker chart</h1>
            <div className="sub">🚽 Potty stickers</div>
          </div>
          <Link className="pill" href="/">← Counter</Link>
        </div>
      )}

      {err && <p className="err">{err}</p>}
      {!s && !err && <p className="muted">Loading…</p>}

      {s && (
        <div className="kid-layout">
          <div className="kid-left">
          <div className={`train-card ${justAdded ? "added" : ""}`}>
            <Train chart={s.chart} perChart={s.perChart} />
            {party > 0 && justAdded && (
              <div className="confetti" key={party} aria-hidden="true">
                {["⭐", "✨", "🎉", "⭐", "✨", "🌟", "⭐", "✨"].map((c, i) => <span key={i} style={{ "--i": i }}><Emoji ch={c} /></span>)}
              </div>
            )}
          </div>

          </div>
          <div className="kid-right">
          {full ? (
            <div className="card done-banner">
              <div className="big-emoji"><Emoji ch="🎉" /></div>
              <div>
                <b>{kid ? "You did it, Charlie!" : "Chart complete!"}</b>
                <div className="muted">{kid ? "The whole train is full!" : "The next sticker starts a new chart."}</div>
              </div>
            </div>
          ) : (
            <p className="muted hint">
              {left === s.perChart ? "Add the first sticker on the engine!" : `${left} more to the caboose!`}
            </p>
          )}

          <button className="add-sticker" onClick={() => (kid ? setPicking(true) : change("POST"))} disabled={busy}>
            <span className="btn-badge"><Emoji ch="⭐" /></span> {full ? "Start a new chart" : kid ? "Add my sticker!" : "Add sticker"}
          </button>

          {kid && teeth && (
            <div className="kid-teeth">
              <div className="kid-teeth-label"><Emoji ch="🪥" /> Teeth</div>
              <div className="kid-teeth-row">
                {[["teeth_am", "am", "☀️", "Morning"], ["teeth_pm", "pm", "🌙", "Night"]].map(([kind, key, icon, label]) => (
                  <button key={key} className={`kid-brush ${key} ${teeth[key] ? "done" : ""} ${brushed === key ? "pop" : ""}`}
                    onClick={() => markTeeth(kind)} aria-pressed={!!teeth[key]} aria-label={`${label} teeth${teeth[key] ? " (done)" : ""}`}>
                    <Emoji ch={icon} size="1.3em" />
                    <span className="kb-label">{label}</span>
                    <span className="kb-check">{teeth[key] ? <Emoji ch="✅" /> : ""}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {kid && <WorksheetsCard kid />}

          {kid ? (
            <p className="kid-total"><Emoji ch="⭐" /> {s.total} sticker{s.total === 1 ? "" : "s"} earned!</p>
          ) : (
            <>
              <div className="stats" style={{ marginTop: 14 }}>
                <div className="stat"><div className="v">{s.total}</div><div className="k">stickers earned</div></div>
                <div className="stat"><div className="v">{s.chartsDone}</div><div className="k">charts finished</div></div>
                <div className="stat"><div className="v">{s.thisWeek}</div><div className="k">last 7 days</div></div>
              </div>

              {s.chart.length > 0 && (
                <p className="muted" style={{ textAlign: "center" }}>
                  Last sticker {s.chart[s.chart.length - 1].emoji} by {s.chart[s.chart.length - 1].logged_by} ·{" "}
                  {new Date(s.chart[s.chart.length - 1].created_at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}
                  <br />
                  <button className={`linkbtn ${confirmRemove ? "danger" : ""}`} onClick={tapRemove} disabled={busy} style={{ marginTop: 8 }}>
                    {confirmRemove ? "Tap again to remove it" : "Remove last sticker"}
                  </button>
                </p>
              )}
            </>
          )}
          </div>
        </div>
      )}
      {picking && s && (
        <div className="picker-backdrop" onClick={() => setPicking(false)}>
          <div className="picker" role="dialog" aria-label="Pick your sticker" onClick={(e) => e.stopPropagation()}>
            <h2>Pick your sticker!</h2>
            <div className="picker-grid">
              {STICKERS.map((e) => (
                <button key={e} className="picker-item" onClick={() => change("POST", e)} disabled={busy} aria-label={`Sticker ${e}`}>
                  <Emoji ch={e} size="100%" />
                </button>
              ))}
            </div>
            <button className="picker-cancel" onClick={() => setPicking(false)}>Not now</button>
          </div>
        </div>
      )}
    </main>
  );
}
