export const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
export const KINDS = {
  nose: { label: "Nose", emoji: "👃" },
  mouth: { label: "Mouth", emoji: "👄" },
  potty: { label: "Potty", emoji: "🚽" },
};
