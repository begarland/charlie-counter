// Renders an emoji as a self-hosted Twemoji image (public/twemoji, CC-BY 4.0)
// so it looks the same everywhere, including devices without a color emoji font.
function file(ch) {
  const cps = Array.from(ch).map((c) => c.codePointAt(0).toString(16));
  const parts = cps.includes("200d") ? cps : cps.filter((c) => c !== "fe0f");
  return `/twemoji/${parts.join("-")}.svg`;
}

export default function Emoji({ ch, size = "1em", style, className }) {
  return (
    <img
      src={file(ch)}
      alt={ch}
      draggable={false}
      className={className}
      style={{ width: size, height: size, verticalAlign: "-0.12em", display: "inline-block", ...style }}
    />
  );
}
