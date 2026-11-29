import crypto from "crypto";

// The mirror can't log in, so its page is unlocked by a long random key in the URL (MIRROR_KEY).
export function mirrorKeyOk(key) {
  const want = process.env.MIRROR_KEY;
  if (!want || !key) return false;
  const a = crypto.createHash("sha256").update(String(key)).digest();
  const b = crypto.createHash("sha256").update(want).digest();
  return crypto.timingSafeEqual(a, b);
}
