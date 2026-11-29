"use client";
import { useEffect, useRef, useState } from "react";
import Emoji from "../Emoji";

// Faithful port of "Charlie's Sticker Chart" (1056×816). Stickers go along the track:
// engine first, then the cars in the order the train snakes down the page.
const W = 1056, H = 816;
const WHEEL = { width: 44, height: 44, boxSizing: "border-box", borderRadius: "50%", border: "6px solid #5BB0F5", background: "radial-gradient(circle, #111 0 5px, #FFF36B 5.5px)" };
const AXLE = { position: "absolute", left: 22, right: 22, top: 19, height: 6, borderRadius: 3, background: "#D9D9D9" };

// rows as drawn left→right: [color, sticker index]; "engine"/"caboose" are special cars
const ROWS = [
  [["engine", 0], ["#5DB43E", 1], ["#FFF76B", 2], ["#F5BD5C", 3]],
  [["#EC655F", 7], ["#A95FE0", 6], ["#55AAF8", 5], ["#5A6FF5", 4]],
  [["#5DB43E", 8], ["#F5BD5C", 9], ["#FFF76B", 10], ["#F47FB3", 11]],
  [["caboose", 15], ["#3DBFB0", 14], ["#A95FE0", 13], ["#55AAF8", 12]],
];

function Spot({ color, sticker, next, index, last }) {
  return (
    <div
      className={next ? "spot next" : "spot"}
      aria-label={sticker ? `Sticker ${index + 1}: ${sticker.emoji}` : `Empty spot ${index + 1}`}
      style={{ width: 80, height: 80, borderRadius: "50%", background: "#fff", boxShadow: `inset 0 0 0 3px #fff, inset 0 0 0 5px ${color}`, display: "grid", placeItems: "center", position: "relative" }}
    >
      {sticker && (
        <span className={`sticker ${last ? "last-sticker" : ""}`} style={{ lineHeight: 0, transform: `rotate(${((index * 37) % 25) - 12}deg)` }}><Emoji ch={sticker.emoji} size={56} /></span>
      )}
    </div>
  );
}

function Car({ color, caboose, children }) {
  const body = caboose ? "#EC655F" : color;
  return (
    <div style={{ position: "relative", width: 172, display: "flex", flexDirection: "column", alignItems: "center" }}>
      {caboose && <div style={{ width: 92, height: 8, background: "#9E3348" }} />}
      {caboose && <div style={{ width: 72, height: 12, background: "#EC655F" }} />}
      <div style={{ width: 172, height: 10, background: "#9E3348" }} />
      <div style={{ width: 160, height: 96, background: body, display: "flex", alignItems: "center", justifyContent: "center" }}>{children(body)}</div>
      <div style={{ width: 140, height: 16, background: "#111" }} />
      <div style={{ position: "relative", width: 132, height: 44, marginTop: -30, display: "flex", justifyContent: "space-between" }}>
        <div style={WHEEL} /><div style={WHEEL} /><div style={AXLE} />
      </div>
    </div>
  );
}

function Engine({ children }) {
  const blue = "#5A6FF5";
  const box = (s) => <div style={{ position: "absolute", ...s }} />;
  return (
    <div style={{ position: "relative", width: 172, height: 136 }}>
      {box({ left: -18, top: 94, width: 0, height: 0, borderLeft: "34px solid transparent", borderBottom: "28px solid #FFF36B" })}
      {box({ left: 31, top: 32, width: 20, height: 24, background: "#111" })}
      {box({ left: 24, top: 20, width: 34, height: 14, background: blue })}
      {box({ left: 14, top: 56, width: 68, height: 50, background: blue })}
      <div style={{ position: "absolute", left: 80, top: 10, width: 92, height: 96, background: "#5AAEF7", display: "flex", alignItems: "center", justifyContent: "center" }}>{children("#5AAEF7")}</div>
      {box({ left: 70, top: -12, width: 102, height: 24, background: blue })}
      {box({ left: 14, top: 106, width: 158, height: 14, background: blue })}
      {[16, 64, 112].map((l) => <div key={l} style={{ ...WHEEL, position: "absolute", left: l, top: 92 }} />)}
      {box({ left: 38, top: 111, width: 96, height: 6, borderRadius: 3, background: "#D9D9D9" })}
    </div>
  );
}

const LOOP = { position: "absolute", width: 50, height: 166, boxSizing: "border-box", borderStyle: "solid", borderWidth: 4 };

export default function Train({ chart, perChart, dark = false }) {
  const ink = dark ? "#f2f2f2" : "#111";
  const wrap = useRef(null);
  const [scale, setScale] = useState(0.35);
  useEffect(() => {
    const el = wrap.current;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const full = chart.length >= perChart;
  const spot = (i) => (c) => <Spot color={c} index={i} sticker={chart[i]} last={i === chart.length - 1} next={!full && i === chart.length} />;

  return (
    <div ref={wrap} className="train-wrap" style={{ width: "100%", height: H * scale, position: "relative" }}>
      <div style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: "0 0", position: "absolute", top: 0, left: 0 }}>
        <div style={{ width: W, height: H, boxSizing: "border-box", padding: 40, background: dark ? "transparent" : "#fff", fontFamily: "'Patrick Hand', 'Comic Sans MS', cursive", color: dark ? "#fff" : "#1a1a1a", overflow: "hidden", borderRadius: 24 }}>
          <div style={{ position: "relative", height: 56, display: "flex", alignItems: "flex-start", justifyContent: "center" }}>
            <div style={{ position: "absolute", left: 44, top: -6, fontSize: 26, lineHeight: 1 }}>Start here!</div>
            <h2 style={{ margin: 0, fontSize: 56, lineHeight: "56px", fontWeight: 400 }}>Charlie&apos;s Sticker Chart</h2>
          </div>
          <div style={{ position: "relative", margin: "12px 50px 0 50px", display: "flex", flexDirection: "column", gap: 26 }}>
            <div aria-hidden="true" style={{ ...LOOP, borderColor: ink, right: -50, top: 112, borderLeft: "none", borderRadius: "0 50px 50px 0 / 0 83px 83px 0" }} />
            <div aria-hidden="true" style={{ ...LOOP, borderColor: ink, left: -50, top: 274, borderRight: "none", borderRadius: "50px 0 0 50px / 83px 0 0 83px" }} />
            <div aria-hidden="true" style={{ ...LOOP, borderColor: ink, right: -50, top: 436, borderLeft: "none", borderRadius: "0 50px 50px 0 / 0 83px 83px 0" }} />
            {ROWS.map((row, r) => (
              <div key={r} style={{ position: "relative", height: 136, display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                <div style={{ position: "absolute", left: 0, right: 0, top: 112, height: 4, background: ink }} />
                {row.map(([color, i]) =>
                  color === "engine" ? <Engine key={i}>{spot(i)}</Engine>
                    : <Car key={i} color={color} caboose={color === "caboose"}>{spot(i)}</Car>
                )}
              </div>
            ))}
          </div>
          <div className={full ? "made-it" : ""} style={{ margin: "8px 0 0 50px", fontSize: 28, lineHeight: "30px" }}>Yay! You made it!</div>
        </div>
      </div>
    </div>
  );
}

// One straight row (engine → caboose) for a wide, short strip like the bottom of the mirror.
const ROW_GAP = 14;
const ROW_W = 16 * 172 + 15 * ROW_GAP + 40; // + room for the engine's cow-catcher
const ROW_H = 176;
const BY_INDEX = Object.fromEntries(ROWS.flat().map(([color, i]) => [i, color]));

export function TrainRow({ chart, perChart, dark = true }) {
  const wrap = useRef(null);
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const el = wrap.current;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / ROW_W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const full = chart.length >= perChart;
  const ink = dark ? "#f2f2f2" : "#111";
  const spot = (i) => (c) => <Spot color={c} index={i} sticker={chart[i]} last={i === chart.length - 1} next={!full && i === chart.length} />;
  return (
    <div ref={wrap} style={{ width: "100%", height: ROW_H * scale, position: "relative" }}>
      <div style={{ width: ROW_W, height: ROW_H, transform: `scale(${scale})`, transformOrigin: "0 0", position: "absolute", top: 0, left: 0 }}>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 22, height: 4, background: ink }} />
        <div style={{ position: "absolute", left: 40, right: 0, bottom: 0, display: "flex", gap: ROW_GAP, alignItems: "flex-end" }}>
          {Array.from({ length: 16 }, (_, i) =>
            i === 0 ? <Engine key={i}>{spot(i)}</Engine>
              : <Car key={i} color={BY_INDEX[i]} caboose={BY_INDEX[i] === "caboose"}>{spot(i)}</Car>
          )}
        </div>
      </div>
    </div>
  );
}
