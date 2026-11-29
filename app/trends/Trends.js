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
    const n = data.days.length;
    const sum = (f) => data.days.reduce((a, d) => a + f(d), 0);
    const pct = (now, prev) => (prev === 0 ? null : Math.round(((now - prev) / prev) * 100));
    const nose = sum((d) => d.nose), mouth = sum((d) => d.mouth), potty = sum((d) => d.potty);
    const total = nose + mouth;
    return {
      nose, mouth, potty, total,
      avg: total / n, change: pct(total, data.prevTotal),
      pottyAvg: potty / n, pottyChange: pct(potty, data.prevPotty),
    };
  }, [data]);

  const rangeName = RANGES.find((r) => r.d === range).label.toLowerCase();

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
          <div className="section-label">👃👄 Reminders</div>
          <Stats total={stats.total} avg={stats.avg} change={stats.change} rangeName={rangeName} />

          <section className="card">
            <h2>Reminders per day</h2>
            <Legend series={[["nose", stats.nose], ["mouth", stats.mouth]]} extra={range >= 30 ? "7-day average" : null} />
            <DailyChart days={data.days} series={REMINDERS} showAvg={range >= 30} />
            <div style={{ marginTop: 10 }}>
              <button className="linkbtn" onClick={() => setShowTable((s) => !s)}>{showTable ? "Hide" : "Show"} table</button>
            </div>
            {showTable && (
              <table className="data" style={{ marginTop: 8 }}>
                <thead><tr><th>Day</th><th>👃</th><th>👄</th><th>🚽</th><th>☀️</th><th>🌙</th></tr></thead>
                <tbody>
                  {[...data.days].reverse().map((d) => (
                    <tr key={d.day}>
                      <td>{dayLabel(d.day, { weekday: "short", month: "short", day: "numeric" })}</td>
                      <td>{d.nose}</td><td>{d.mouth}</td><td>{d.potty}</td><td>{d.teeth_am ? "✓" : "–"}</td><td>{d.teeth_pm ? "✓" : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="card">
            <h2>Reminders by time of day</h2>
            <Legend series={[["nose", stats.nose], ["mouth", stats.mouth]]} />
            <HourChart hours={data.hours} series={REMINDERS} />
          </section>

          <section className="card">
            <h2>Who logged reminders</h2>
            <People people={data.people} field="n" />
          </section>

          <div className="section-label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>🚽 Potty</span>
            <Link href="/stickers" style={{ textTransform: "none", letterSpacing: 0, fontWeight: 500, fontSize: 14 }}>⭐ Sticker chart ({data.stickers} earned) ›</Link>
          </div>
          <Stats total={stats.potty} avg={stats.pottyAvg} change={stats.pottyChange} rangeName={rangeName} />

          <section className="card">
            <h2>Potty trips per day</h2>
            {range >= 30 && <Legend series={[]} extra="7-day average" />}
            <DailyChart days={data.days} series={POTTY} showAvg={range >= 30} />
          </section>

          <section className="card">
            <h2>Potty by time of day</h2>
            <HourChart hours={data.hours} series={POTTY} />
          </section>

          <section className="card">
            <h2>Who logged potty</h2>
            <People people={data.people} field="potty" />
          </section>

          <div className="section-label">🪥 Teeth</div>
          <TeethStats days={data.days} streak={data.teethStreak} />
          <section className="card">
            <h2>Brushing calendar</h2>
            <div className="legend">
              <span><i style={{ background: "var(--teeth_am)" }} />☀️ Morning (top)</span>
              <span><i style={{ background: "var(--teeth_pm)" }} />🌙 Night (bottom)</span>
            </div>
            <TeethCalendar days={data.days} />
          </section>
        </>
      )}
    </main>
  );
}

const REMINDERS = ["nose", "mouth"];

function TeethStats({ days, streak }) {
  // don't count tonight against him before bedtime: today only counts once it's fully done
  const last = days[days.length - 1];
  const counted = last && !(last.teeth_am && last.teeth_pm) ? days.slice(0, -1) : days;
  const n = Math.max(1, counted.length);
  const am = counted.filter((d) => d.teeth_am).length;
  const pm = counted.filter((d) => d.teeth_pm).length;
  return (
    <div className="stats">
      <div className="stat"><div className="v">{Math.round((am / n) * 100)}%</div><div className="k">☀️ mornings ({am}/{counted.length})</div></div>
      <div className="stat"><div className="v">{Math.round((pm / n) * 100)}%</div><div className="k">🌙 nights ({pm}/{counted.length})</div></div>
      <div className="stat"><div className="v">{streak}</div><div className="k">day streak (both)</div></div>
    </div>
  );
}

function TeethCalendar({ days }) {
  const [sel, setSel] = useState(days.length - 1);
  const first = new Date(days[0].day + "T12:00:00");
  const pad = first.getDay(); // weeks start on Sunday
  const d = days[sel];
  return (
    <>
      <div className="cal">
        {["S", "M", "T", "W", "T", "F", "S"].map((x, i) => <div key={"h" + i} className="dow">{x}</div>)}
        {Array.from({ length: pad }, (_, i) => <div key={"p" + i} className="day blank"><i /><i /></div>)}
        {days.map((x, i) => (
          <button key={x.day} className={`day ${i === days.length - 1 ? "today" : ""}`}
            style={{ border: 0, padding: 0, outlineColor: i === sel && i !== days.length - 1 ? "var(--ink-2)" : undefined, outlineStyle: i === sel ? "solid" : undefined, outlineWidth: i === sel ? 2 : undefined, outlineOffset: 1 }}
            onClick={() => setSel(i)} aria-label={`${x.day}: morning ${x.teeth_am ? "done" : "missed"}, night ${x.teeth_pm ? "done" : "missed"}`}>
            <i className={`am ${x.teeth_am ? "on" : ""}`} />
            <i className={`pm ${x.teeth_pm ? "on" : ""}`} />
          </button>
        ))}
      </div>
      {d && (
        <p className="muted" style={{ margin: "12px 0 0" }}>
          <b style={{ color: "var(--ink)" }}>{dayLabel(d.day, { weekday: "short", month: "short", day: "numeric" })}</b>
          {" · "}☀️ {d.teeth_am ? "brushed" : "missed"} · 🌙 {d.teeth_pm ? "brushed" : sel === days.length - 1 ? "not yet" : "missed"}
        </p>
      )}
    </>
  );
}
const POTTY = ["potty"];

function Stats({ total, avg, change, rangeName }) {
  return (
    <div className="stats">
      <div className="stat"><div className="v">{total}</div><div className="k">total</div></div>
      <div className="stat"><div className="v">{avg.toFixed(1)}</div><div className="k">per day</div></div>
      <div className="stat">
        <div className="v">{change === null ? "–" : `${change > 0 ? "▲" : change < 0 ? "▼" : ""}${Math.abs(change)}%`}</div>
        <div className="k">vs previous {rangeName}</div>
      </div>
    </div>
  );
}

function People({ people, field }) {
  const rows = people.filter((p) => p[field] > 0).sort((a, b) => b[field] - a[field]);
  if (rows.length === 0) return <p className="muted" style={{ margin: 0 }}>No entries in this range.</p>;
  return (
    <div className="bars">
      {rows.map((p) => (
        <div className="bar-row" key={p.logged_by}>
          <span>{p.logged_by}</span>
          <div className="bar-track"><div className="bar-fill" style={{ width: `${(p[field] / rows[0][field]) * 100}%` }} /></div>
          <span className="n">{p[field]}</span>
        </div>
      ))}
    </div>
  );
}

function Legend({ series, extra }) {
  return (
    <div className="legend">
      {series.map(([k, n]) => (
        <span key={k}><i style={{ background: `var(--${k})` }} />{KINDS[k].emoji} {KINDS[k].label} ({n})</span>
      ))}
      {extra && <span><i style={{ background: "var(--ink)", height: 2, borderRadius: 1 }} />{extra}</span>}
    </div>
  );
}

/* Shared stacked-bar chart: nose on the baseline, mouth on top, 2px surface gap. */
function StackedBars({ items, series, xLabel, tipLabel, tickEvery, height = 170, avg }) {
  const tot = (d) => series.reduce((a, k) => a + d[k], 0);
  const [hover, setHover] = useState(null);
  const W = 340, H = height, L = 22, R = 4, T = 10, B = 20;
  const pw = W - L - R, ph = H - T - B;
  const max = Math.max(4, ...items.map(tot), ...(avg || []).map((a) => a ?? 0));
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
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Bar chart of ${series.join(" and ")} per period`}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--grid)" strokeWidth={v === 0 ? 1.5 : 1} />
            <text className="axis" x={L - 5} y={y(v) + 3} textAnchor="end">{v}</text>
          </g>
        ))}
        {items.map((d, i) => {
          const x = L + i * slot + (slot - bw) / 2;
          // stack segments bottom-up; 2px surface gap between filled segments; round only the top one
          const filled = series.filter((k) => d[k] > 0);
          let acc = 0;
          return (
            <g key={i} opacity={hover == null || hover === i ? 1 : 0.45}>
              {filled.map((k, j) => {
                const y0 = y(acc) - (j > 0 ? 2 : 0);
                acc += d[k];
                return <path key={k} d={barPath(x, y0, y(acc), j === filled.length - 1)} fill={`var(--${k})`} />;
              })}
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
          <b>{tipLabel(h)}</b>{series.map((k) => ` · ${KINDS[k].emoji} ${h[k]}`).join("")}
          {avg && avg[hover] != null ? ` · avg ${avg[hover].toFixed(1)}` : ""}
        </div>
      )}
    </div>
  );
}

function DailyChart({ days, series, showAvg }) {
  const n = days.length;
  const avg = showAvg
    ? days.map((_, i) => {
        if (i < 6) return null;
        let s = 0;
        for (let j = i - 6; j <= i; j++) s += series.reduce((a, k) => a + days[j][k], 0);
        return s / 7;
      })
    : null;
  return (
    <StackedBars
      items={days}
      series={series}
      avg={avg}
      tickEvery={n <= 7 ? 1 : n <= 30 ? 7 : 21}
      xLabel={(d) => (n <= 7 ? dayLabel(d.day, { weekday: "short" }) : dayLabel(d.day, { month: "short", day: "numeric" }))}
      tipLabel={(d) => dayLabel(d.day, { weekday: "short", month: "short", day: "numeric" })}
    />
  );
}

function HourChart({ hours, series }) {
  // show 6am–10pm unless there is activity outside it
  const active = hours.filter((h) => series.some((k) => h[k] > 0)).map((h) => h.hour);
  const start = Math.min(6, ...active), end = Math.max(21, ...active);
  const items = hours.slice(start, end + 1);
  return (
    <StackedBars
      items={items}
      series={series}
      height={140}
      tickEvery={3}
      xLabel={(d) => hourLabel(d.hour)}
      tipLabel={(d) => `${hourLabel(d.hour)}–${hourLabel((d.hour + 1) % 24)}`}
    />
  );
}
