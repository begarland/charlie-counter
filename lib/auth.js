import crypto from "crypto";
import { cookies } from "next/headers";

const COOKIE = "cc_session";
const MAX_AGE = 60 * 60 * 24 * 365; // stay logged in for a year

// APP_USERS="Parent1:secret1,Parent2:secret2"
// DISPLAY_NAMES="Parent1:Mom,Parent2:Dad"  (optional: what the app shows instead of the login name)
export function getUsers() {
  return (process.env.APP_USERS || "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const i = p.indexOf(":");
      return { name: p.slice(0, i).trim(), password: p.slice(i + 1) };
    })
    .filter((u) => u.name && u.password);
}

export function displayName(name) {
  for (const pair of (process.env.DISPLAY_NAMES || "").split(",")) {
    const [login, label] = pair.split(":").map((x) => (x || "").trim());
    if (login && label && login.toLowerCase() === String(name).toLowerCase()) return label;
  }
  return name;
}

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET is not set");
  return s;
}

function sign(value) {
  return crypto.createHmac("sha256", secret()).update(value).digest("base64url");
}

function eq(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function checkLogin(name, password) {
  const u = getUsers().find((x) => x.name.toLowerCase() === String(name || "").trim().toLowerCase());
  if (!u || !eq(u.password, password || "")) return null;
  return u.name;
}

export async function setSession(name) {
  const payload = Buffer.from(JSON.stringify({ n: name, t: Date.now() })).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSession() {
  (await cookies()).delete(COOKIE);
}

export async function currentUser() {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig || !eq(sign(payload), sig)) return null;
  try {
    const { n } = JSON.parse(Buffer.from(payload, "base64url").toString());
    // still a valid user? (lets you revoke by changing APP_USERS)
    return getUsers().some((u) => u.name === n) ? n : null;
  } catch {
    return null;
  }
}

// KID_USERS="Charlie": logins that may only see the sticker chart and add stickers.
export function isKid(name) {
  return (process.env.KID_USERS || "")
    .split(",")
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean)
    .includes(String(name || "").toLowerCase());
}

const KID_DENIED = () => Response.json({ error: "Not for kid accounts" }, { status: 403 });

// For parent-only API routes: returns { user } or { deny: Response }.
export async function requireParent() {
  const user = await currentUser();
  if (!user) return { deny: Response.json({ error: "Not logged in" }, { status: 401 }) };
  if (isKid(user)) return { deny: KID_DENIED() };
  return { user };
}
