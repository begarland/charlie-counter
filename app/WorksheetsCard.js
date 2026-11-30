"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Emoji from "./Emoji";

const PRIZES = [
  ["tv", "📺", "Extra episode of TV"],
  ["icecream", "🍨", "Bowl of ice cream"],
];
const prize = (id) => PRIZES.find((p) => p[0] === id) || [id, "🎁", id];

// Worksheets → every 5 earns a prize (TV episode or ice cream).
// kid: Charlie's iPad view (add + pick only). Parent view adds "Given ✓".
export default function WorksheetsCard({ kid = false, onChange }) {
  const [s, setS] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmGiven, setConfirmGiven] = useState(null);
  const [pop, setPop] = useState(false);
  const lock = useRef(false);
  const timer = useRef();

  const load = useCallback(async () => {
    const r = await fetch("/api/worksheets", { cache: "no-store" });
    if (r.ok) setS(await r.json());
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [load]);

  async function send(url, method, body, cooldown = 0) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setErr("");
    let r;
    try {
      r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    } catch {
      r = null;
    }
    setTimeout(() => { lock.current = false; setBusy(false); }, r?.ok ? cooldown : 0);
    if (!r?.ok) {
      setErr(r?.status === 409 ? "" : "That didn't save — check your connection and try again.");
      return load();
    }
    setS(await r.json());
    onChange?.();
    return true;
  }

  async function addOne() {
    if (await send("/api/worksheets", "POST", null, kid ? 2500 : 800)) {
      navigator.vibrate?.([30, 40, 30]);
      setPop(true);
      setTimeout(() => setPop(false), 700);
    }
  }

  function tapGiven(n) {
    if (confirmGiven !== n) {
      setConfirmGiven(n);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setConfirmGiven(null), 4000);
    } else {
      setConfirmGiven(null);
      send("/api/worksheets/prize", "PATCH", { n });
    }
  }

  if (!s) return null;
  const left = s.perPrize - s.progress;

  return (
    <section className={`card worksheets ${kid ? "kid" : ""}`}>
      <h2><Emoji ch="📝" /> Worksheets</h2>
      <div className={`ws-boxes ${pop ? "pop" : ""}`} aria-label={`${s.progress} of ${s.perPrize} worksheets`}>
        {Array.from({ length: s.perPrize }, (_, i) => (
          <span key={i} className={i < s.progress ? "on" : ""}>{i < s.progress ? <Emoji ch="📝" /> : null}</span>
        ))}
        <span className="ws-goal"><Emoji ch="🎁" /></span>
      </div>

      {s.pending ? (
        <div className="ws-pick">
          <p className="ws-msg"><Emoji ch="🎁" /> {kid ? "You earned a prize! Pick one:" : "Prize earned! Charlie can pick on his iPad, or pick here:"}</p>
          <div className="ws-pick-row">
            {PRIZES.map(([id, emo, label]) => (
              <button key={id} className="ws-prize" disabled={busy} onClick={() => send("/api/worksheets/prize", "POST", { choice: id })}>
                <Emoji ch={emo} size="1.6em" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <p className="ws-msg">{left === 1 ? "1 more for a prize!" : `${left} more for a prize!`}</p>
          <button className="ws-add" onClick={addOne} disabled={busy}>
            {kid ? <><Emoji ch="📝" /> I finished a worksheet!</> : "+ Worksheet"}
          </button>
        </>
      )}

      {s.waiting.length > 0 && (
        <ul className="ws-waiting">
          {s.waiting.map((w) => {
            const [, emo, label] = prize(w.choice);
            return (
              <li key={w.n}>
                <Emoji ch={emo} size="1.4em" />
                {kid ? (
                  <span>Ask Mom or Dad for your {label.toLowerCase()}!</span>
                ) : (
                  <>
                    <span><b>{label}</b><br /><span className="muted">picked by {w.chosenBy}</span></span>
                    <button className={`ws-given ${confirmGiven === w.n ? "confirm" : ""}`} onClick={() => tapGiven(w.n)} disabled={busy}>
                      {confirmGiven === w.n ? "Tap to confirm" : "Given ✓"}
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {err && <p className="err">{err}</p>}
    </section>
  );
}
