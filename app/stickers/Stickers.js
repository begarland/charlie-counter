"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Train from "./Train";
import Emoji from "../Emoji";

export default function Stickers({ kid = false }) {
  const [s, setS] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [party, setParty] = useState(0); // bumps to replay the confetti
  const timer = useRef();
  const lock = useRef(false); // set synchronously so a second tap in the same instant can't slip through

  const load = useCallback(async () => {
    const r = await fetch("/api/stickers", { cache: "no-store" });
    if (r.status === 401) return (window.location.href = "/login");
    if (!r.ok) return setErr("Couldn't load the sticker chart.");
    setS(await r.json());
    setErr("");
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [load]);

  async function change(method) {
    if (lock.current) return;
    lock.current = true;
    const cooldown = method === "POST" ? (kid ? 2500 : 800) : 0;
    setBusy(true);
    setConfirmRemove(false);
    let r;
    try {
      r = await fetch("/api/stickers", { method });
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
        <>
          <div className={`train-card ${justAdded ? "added" : ""}`}>
            <Train chart={s.chart} perChart={s.perChart} />
            {party > 0 && justAdded && (
              <div className="confetti" key={party} aria-hidden="true">
                {["⭐", "✨", "🎉", "⭐", "✨", "🌟", "⭐", "✨"].map((c, i) => <span key={i} style={{ "--i": i }}><Emoji ch={c} /></span>)}
              </div>
            )}
          </div>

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

          <button className="add-sticker" onClick={() => change("POST")} disabled={busy}>
            <Emoji ch="⭐" /> {full ? "Start a new chart" : kid ? "Add my sticker!" : "Add sticker"}
          </button>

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
        </>
      )}
    </main>
  );
}
