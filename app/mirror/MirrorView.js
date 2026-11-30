"use client";
import { useEffect, useState } from "react";
import Train, { TrainRow } from "../stickers/Train";
import Emoji from "../Emoji";

// Shown on Charlie's magic mirror: black background, big bright text, no controls.
// URL: /mirror?key=MIRROR_KEY  (optionally &tz=America/Denver; defaults to the device's zone)
//   &view=train  → just the train in one row (bottom strip of the mirror)
//   &view=stats  → just teeth / potty / stickers, compact (side box of the mirror)
//   (no view)    → both, as one panel
export default function MirrorView() {
  const [d, setD] = useState(null);
  const [status, setStatus] = useState("loading");
  const [view, setView] = useState("");

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const key = sp.get("key") || "";
    setView(sp.get("view") || "");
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
    // reload the page itself once a night (~3am) so site updates reach the mirror without a restart
    const next3am = new Date(); next3am.setHours(3, 0, 0, 0);
    if (next3am <= new Date()) next3am.setDate(next3am.getDate() + 1);
    const nightly = setTimeout(() => window.location.reload(), next3am - new Date());
    return () => { alive = false; clearInterval(t); clearTimeout(nightly); };
  }, []);

  return (
    <div className={`mirror ${view ? "mirror-" + view : ""}`}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Patrick+Hand&display=swap" />
      {status === "denied" && <p className="m-note">Mirror key missing or wrong.</p>}
      {status === "error" && !d && <p className="m-note">Can&apos;t reach Charlie Counter.</p>}
      {d && view === "train" && <TrainRow chart={d.stickers.chart} perChart={d.stickers.perChart} />}
      {d && view === "stats" && (
            <div className={view === "stats" ? "m-stats" : "m-side"}>
              <div className="m-tile">
                <div className="m-label">{view === "stats" ? "Teeth" : "Teeth today"}</div>
                <div className="m-teeth">
                  <span className={d.teethAm ? "on" : ""}><Emoji ch="☀️" /> {d.teethAm ? "✓" : "○"}</span>
                  <span className={d.teethPm ? "on" : ""}><Emoji ch="🌙" /> {d.teethPm ? "✓" : "○"}</span>
                </div>
                {d.teethStreak > 1 && <div className="m-sub"><Emoji ch="🔥" /> {d.teethStreak}{view === "stats" ? " in a row" : " days in a row!"}</div>}
              </div>
              <div className="m-tile">
                <div className="m-label">{view === "stats" ? "Potty" : "Potty today"}</div>
                <div className="m-big"><Emoji ch="🚽" /> {d.potty}</div>
              </div>
              <div className="m-tile">
                <div className="m-label">Stickers</div>
                <div className="m-big"><Emoji ch="⭐" /> {d.stickers.chart.length}<span className="m-of">/{d.stickers.perChart}</span></div>
                {d.stickers.chart.length >= d.stickers.perChart
                  ? <div className="m-sub"><Emoji ch="🎉" /> {view === "stats" ? "Done!" : "Chart done!"}</div>
                  : <div className="m-sub">{d.stickers.perChart - d.stickers.chart.length} {view === "stats" ? "to go" : "more to go"}</div>}
              </div>
              {d.worksheets && (
                <div className="m-tile">
                  <div className="m-label">Worksheets</div>
                  {d.worksheets.pending ? (
                    <div className="m-big"><Emoji ch="🎁" /> <span className="m-prize">Prize!</span></div>
                  ) : (
                    <div className="m-big"><Emoji ch="📝" /> {d.worksheets.progress}<span className="m-of">/{d.worksheets.perPrize}</span></div>
                  )}
                  <div className="m-sub">
                    {d.worksheets.pending ? "Pick your prize!"
                      : d.worksheets.waiting ? <><Emoji ch="🎁" /> Prize waiting</>
                      : `${d.worksheets.perPrize - d.worksheets.progress} to a prize`}
                  </div>
                </div>
              )}
            </div>
          )}
      {d && !view && (
        <div className="m-grid">
          <div className="m-train">
            <Train chart={d.stickers.chart} perChart={d.stickers.perChart} dark />
          </div>
          {(
            <div className={view === "stats" ? "m-stats" : "m-side"}>
              <div className="m-tile">
                <div className="m-label">{view === "stats" ? "Teeth" : "Teeth today"}</div>
                <div className="m-teeth">
                  <span className={d.teethAm ? "on" : ""}><Emoji ch="☀️" /> {d.teethAm ? "✓" : "○"}</span>
                  <span className={d.teethPm ? "on" : ""}><Emoji ch="🌙" /> {d.teethPm ? "✓" : "○"}</span>
                </div>
                {d.teethStreak > 1 && <div className="m-sub"><Emoji ch="🔥" /> {d.teethStreak} days in a row!</div>}
              </div>
              <div className="m-tile">
                <div className="m-label">{view === "stats" ? "Potty" : "Potty today"}</div>
                <div className="m-big"><Emoji ch="🚽" /> {d.potty}</div>
              </div>
              <div className="m-tile">
                <div className="m-label">Stickers</div>
                <div className="m-big"><Emoji ch="⭐" /> {d.stickers.chart.length}<span className="m-of">/{d.stickers.perChart}</span></div>
                {d.stickers.chart.length >= d.stickers.perChart
                  ? <div className="m-sub"><Emoji ch="🎉" /> Chart done!</div>
                  : <div className="m-sub">{d.stickers.perChart - d.stickers.chart.length} more to go</div>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
