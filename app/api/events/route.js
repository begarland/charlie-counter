import { currentUser, displayName } from "@/lib/auth";
import { query, safeTz } from "@/lib/db";

export async function POST(req) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });
  const { kind, tz, at } = await req.json().catch(() => ({}));
  // optional backdating (for "forgot to log it"): up to 7 days ago, never in the future
  let when = null;
  if (at !== undefined) {
    const t = new Date(at);
    if (isNaN(t) || t > new Date(Date.now() + 60_000) || t < new Date(Date.now() - 7 * 864e5))
      return Response.json({ error: "Time must be within the last 7 days" }, { status: 400 });
    when = t.toISOString();
  }
  if (!["nose", "mouth", "potty", "teeth_am", "teeth_pm"].includes(kind)) return Response.json({ error: "Bad kind" }, { status: 400 });
  if (kind.startsWith("teeth_")) {
    const z = safeTz(tz);
    const { rows: existing } = await query(
      `SELECT id, kind, logged_by, created_at FROM events
        WHERE kind = $1 AND (created_at AT TIME ZONE $2)::date = (COALESCE($3::timestamptz, now()) AT TIME ZONE $2)::date LIMIT 1`,
      [kind, z, when]
    );
    if (existing[0]) return Response.json({ ...existing[0], logged_by: displayName(existing[0].logged_by), already: true });
  }
  const { rows } = await query(
    "INSERT INTO events (kind, logged_by, created_at) VALUES ($1, $2, COALESCE($3::timestamptz, now())) RETURNING id, kind, logged_by, created_at",
    [kind, user, when]
  );
  return Response.json({ ...rows[0], logged_by: displayName(rows[0].logged_by) });
}

export async function DELETE(req) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id)) return Response.json({ error: "Bad id" }, { status: 400 });
  await query("DELETE FROM events WHERE id = $1", [id]);
  return Response.json({ ok: true });
}
