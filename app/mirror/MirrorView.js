"use client";
import { useEffect, useState } from "react";
import Train from "../stickers/Train";

// Shown on Charlie's magic mirror: black background, big bright text, no controls.
// URL: /mirror?key=MIRROR_KEY  (optionally &tz=America/Denver; defaults to the device's zone)
export default function MirrorView() {
  const [d, setD] = useState(null);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const key = sp.get("key") || "";
    const tz = sp.get("tz") || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    let alive = true;
    async function load() {
      try {
        const r = await fetch(`/api/mirror?key=${encodeURIComponent(key)}&tz=${encodeURIComponent(tz)}`, { cache: "no-store" });
        if (!alive) return;
        if (r.status === 401) return setStatus("denied");
        if (!r.ok) throw new Error();
        setD(await r.json());
        setStatus("ok");
      } catch {
        // keep showing the last good data if the network blips
        if (alive) setStatus((s) => (s === "ok" ? "ok" : "error"));
      }
    }
    load();
    const t = setInterval(load, 60000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  return (
    <div className="mirror">
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Color+Emoji&family=Patrick+Hand&display=swap" />
      {status === "denied" && <p className="m-note">Mirror key missing or wrong.</p>}
      {status === "error" && !d && <p className="m-note">Can&apos;t reach Charlie Counter.</p>}
      {d && (
        <div className="m-grid">
          <div className="m-train">
            <Train chart={d.stickers.chart} perChart={d.stickers.perChart} dark />
          </div>
          <div className="m-side">
            <div className="m-tile">
              <div className="m-label">Teeth today</div>
              <div className="m-teeth">
                <span className={d.teethAm ? "on" : ""}>☀️ {d.teethAm ? "✓" : "○"}</span>
                <span className={d.teethPm ? "on" : ""}>🌙 {d.teethPm ? "✓" : "○"}</span>
              </div>
              {d.teethStreak > 1 && <div className="m-sub">🔥 {d.teethStreak} days in a row!</div>}
            </div>
            <div className="m-tile">
              <div className="m-label">Potty today</div>
              <div className="m-big">🚽 {d.potty}</div>
            </div>
            <div className="m-tile">
              <div className="m-label">Stickers</div>
              <div className="m-big">⭐ {d.stickers.chart.length}<span className="m-of">/{d.stickers.perChart}</span></div>
              {d.stickers.chart.length >= d.stickers.perChart
                ? <div className="m-sub">🎉 Chart done!</div>
                : <div className="m-sub">{d.stickers.perChart - d.stickers.chart.length} more to the caboose</div>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
