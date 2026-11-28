"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { tz, KINDS } from "@/lib/client";

const RANGES = [
  { d: 7, label: "Week" },
  { d: 30, label: "Month" },
  { d: 90, label: "3 months" },
];

const dayLabel = (iso, opts) => new Date(iso + "T12:00:00").toLocaleDateString([], opts);
const hourLabel = (h) => (h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`);

export default function Trends() {
  const [range, setRange] = useState(() => {
    try { return Number(localStorage.getItem("cc_range")) || 7; } catch { return 7; }
  });
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    try { localStorage.setItem("cc_range", String(range)); } catch {}
    setData(null);
    fetch(`/api/trends?days=${range}&tz=${encodeURIComponent(tz())}`, { cache: "no-store" })
      .then((r) => {
        if (r.status === 401) return (window.location.href = "/login");
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((j) => j && setData(j))
      .catch(() => setErr("Couldn't load trends."));
  }, [range]);

  const stats = useMemo(() => {
    if (!data) return null;
    const totals = data.days.map((d) => d.nose + d.mouth);
    const total = totals.reduce((a, b) => a + b, 0);
    const avg = total / data.days.length;
    const prevAvg = data.prevTotal / data.days.length;
    const change = data.prevTotal === 0 ? null : Math.round(((total - data.prevTotal) / data.prevTotal) * 100);
    const nose = data.days.reduce((a, d) => a + d.nose, 0);
    return { total, avg, prevAvg, change, nose, mouth: total - nose };
  }, [data]);

  return (
    <main className="wrap">
      <div className="top">
        <div>
          <h1>Trends</h1>
          <div className="sub">How Charlie&apos;s doing</div>
        </div>
        <Link className="pill" href="/">← Counter</Link>
      </div>

      <div className="seg" role="group" aria-label="Time range">
        {RANGES.map((r) => (
          <button key={r.d} aria-pressed={range === r.d} onClick={() => setRange(r.d)}>{r.label}</button>
        ))}
      </div>

      {err && <p className="err">{err}</p>}
      {!data && !err && <p className="muted">Loading…</p>}

      {data && stats && (
        <>
          <div className="stats">
            <div className="stat"><div className="v">{stats.total}</div><div className="k">total</div></div>
            <div className="stat"><div className="v">{stats.avg.toFixed(1)}</div><div className="k">per day</div></div>
            <div className="stat">
              <div className="v">
                {stats.change === null ? "–" : `${stats.change > 0 ? "▲" : stats.change < 0 ? "▼" : ""}${Math.abs(stats.change)}%`}
              </div>
              <div className="k">vs previous {RANGES.find((r) => r.d === range).label.toLowerCase()}</div>
            </div>
          </div>

          <section className="card">
            <h2>Reminders per day</h2>
            <Legend extra={range >= 30 ? "7-day average" : null} nose={stats.nose} mouth={stats.mouth} />
            <DailyChart days={data.days} showAvg={range >= 30} />
            <div style={{ marginTop: 10 }}>
              <button className="linkbtn" onClick={() => setShowTable((s) => !s)}>{showTable ? "Hide" : "Show"} table</button>
            </div>
            {showTable && (
              <table className="data" style={{ marginTop: 8 }}>
                <thead><tr><th>Day</th><th>👃</th><th>👄</th><th>Total</th></tr></thead>
                <tbody>
                  {[...data.days].reverse().map((d) => (
                    <tr key={d.day}>
                      <td>{dayLabel(d.day, { weekday: "short", month: "short", day: "numeric" })}</td>
                      <td>{d.nose}</td><td>{d.mouth}</td><td>{d.nose + d.mouth}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="card">
            <h2>Time of day</h2>
            <Legend nose={stats.nose} mouth={stats.mouth} />
            <HourChart hours={data.hours} />
          </section>

          <section className="card">
            <h2>Who logged it</h2>
            {data.people.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>No entries in this range.</p>
            ) : (
              <div className="bars">
                {data.people.map((p) => (
                  <div className="bar-row" key={p.logged_by}>
                    <span>{p.logged_by}</span>
                    <div className="bar-track"><div className="bar-fill" style={{ width: `${(p.n / data.people[0].n) * 100}%` }} /></div>
                    <span className="n">{p.n}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}

function Legend({ nose, mouth, extra }) {
  return (
    <div className="legend">
      <span><i style={{ background: "var(--nose)" }} />{KINDS.nose.emoji} Nose ({nose})</span>
      <span><i style={{ background: "var(--mouth)" }} />{KINDS.mouth.emoji} Mouth ({mouth})</span>
      {extra && <span><i style={{ background: "var(--ink)", height: 2, borderRadius: 1 }} />{extra}</span>}
    </div>
  );
}

/* Shared stacked-bar chart: nose on the baseline, mouth on top, 2px surface gap. */
function StackedBars({ items, xLabel, tipLabel, tickEvery, height = 170, avg }) {
  const [hover, setHover] = useState(null);
  const W = 340, H = height, L = 22, R = 4, T = 10, B = 20;
  const pw = W - L - R, ph = H - T - B;
  const max = Math.max(4, ...items.map((d) => d.nose + d.mouth), ...(avg || []).map((a) => a ?? 0));
  const step = max <= 5 ? 1 : max <= 10 ? 2 : max <= 25 ? 5 : max <= 50 ? 10 : 20;
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  const slot = pw / items.length;
  const gap = items.length > 40 ? 1 : 2;
  const bw = Math.max(1, Math.min(28, slot - gap));
  const y = (v) => T + ph - (v / top) * ph;
  const r = Math.min(4, bw / 2);

  // Path for a bar with rounded top corners only (data end), square at the base.
  const barPath = (x, y0, y1, round) => {
    const h = y0 - y1;
    if (h <= 0) return "";
    const rr = round ? Math.min(r, h) : 0;
    return `M${x},${y0}V${y1 + rr}Q${x},${y1} ${x + rr},${y1}H${x + bw - rr}Q${x + bw},${y1} ${x + bw},${y1 + rr}V${y0}Z`;
  };

  const avgPath = avg
    ? avg.map((a, i) => (a == null ? null : `${L + i * slot + slot / 2},${y(a)}`)).filter(Boolean).join(" L")
    : null;

  const h = hover != null ? items[hover] : null;
  return (
    <div className="chart" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Stacked bar chart of nose and mouth reminders">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--grid)" strokeWidth={v === 0 ? 1.5 : 1} />
            <text className="axis" x={L - 5} y={y(v) + 3} textAnchor="end">{v}</text>
          </g>
        ))}
        {items.map((d, i) => {
          const x = L + i * slot + (slot - bw) / 2;
          const yN = y(d.nose), yM = y(d.nose + d.mouth);
          const g2 = d.nose > 0 && d.mouth > 0 ? 2 : 0;
          return (
            <g key={i} opacity={hover == null || hover === i ? 1 : 0.45}>
              <path d={barPath(x, y(0), yN, d.mouth === 0)} fill="var(--nose)" />
              <path d={barPath(x, yN - g2, yM, true)} fill="var(--mouth)" />
            </g>
          );
        })}
        {avgPath && <path d={`M${avgPath}`} fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />}
        {items.map((d, i) =>
          i % tickEvery === 0 ? (
            <text key={`l${i}`} className="axis" x={L + i * slot + slot / 2} y={H - 5} textAnchor="middle">{xLabel(d, i)}</text>
          ) : null
        )}
        {/* generous hit targets */}
        {items.map((d, i) => (
          <rect key={`h${i}`} x={L + i * slot} y={T} width={slot} height={ph + B} fill="transparent"
            onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
        ))}
      </svg>
      {h && (
        <div className="tip" style={{ left: `${Math.min(85, Math.max(15, ((L + hover * slot + slot / 2) / W) * 100))}%` }}>
          <b>{tipLabel(h)}</b> · 👃 {h.nose} · 👄 {h.mouth}
          {avg && avg[hover] != null ? ` · avg ${avg[hover].toFixed(1)}` : ""}
        </div>
      )}
    </div>
  );
}

function DailyChart({ days, showAvg }) {
  const n = days.length;
  const avg = showAvg
    ? days.map((_, i) => {
        if (i < 6) return null;
        let s = 0;
        for (let j = i - 6; j <= i; j++) s += days[j].nose + days[j].mouth;
        return s / 7;
      })
    : null;
  return (
    <StackedBars
      items={days}
      avg={avg}
      tickEvery={n <= 7 ? 1 : n <= 30 ? 7 : 21}
      xLabel={(d) => (n <= 7 ? dayLabel(d.day, { weekday: "short" }) : dayLabel(d.day, { month: "short", day: "numeric" }))}
      tipLabel={(d) => dayLabel(d.day, { weekday: "short", month: "short", day: "numeric" })}
    />
  );
}

function HourChart({ hours }) {
  // show 6am–10pm unless there is activity outside it
  const active = hours.filter((h) => h.nose + h.mouth > 0).map((h) => h.hour);
  const start = Math.min(6, ...active), end = Math.max(21, ...active);
  const items = hours.slice(start, end + 1);
  return (
    <StackedBars
      items={items}
      height={140}
      tickEvery={3}
      xLabel={(d) => hourLabel(d.hour)}
      tipLabel={(d) => `${hourLabel(d.hour)}–${hourLabel((d.hour + 1) % 24)}`}
    />
  );
}
