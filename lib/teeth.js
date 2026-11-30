import { query, safeTz } from "@/lib/db";
import { displayName } from "@/lib/auth";

// Consecutive days with both morning and night brushed, counting back from today
// (or from yesterday if tonight's brush hasn't happened yet).
export async function getTeethStreak(tz) {
  // days (newest first) where both morning and night were brushed, plus "today" in the viewer's zone
  const full = await query(
    `SELECT to_char(day, 'YYYY-MM-DD') AS day, to_char((now() AT TIME ZONE $1)::date, 'YYYY-MM-DD') AS today
       FROM (SELECT (created_at AT TIME ZONE $1)::date AS day FROM events
              WHERE kind IN ('teeth_am','teeth_pm')
              GROUP BY 1 HAVING count(DISTINCT kind) = 2) f
      ORDER BY day DESC LIMIT 400`,
    [tz]
  );
  // streak counts back from today, or from yesterday if tonight's brush hasn't happened yet
  let teethStreak = 0;
  if (full.rows.length) {
    const set = new Set(full.rows.map((r) => r.day));
    const d = new Date(full.rows[0].today + "T00:00:00Z");
    if (!set.has(d.toISOString().slice(0, 10))) d.setUTCDate(d.getUTCDate() - 1);
    while (set.has(d.toISOString().slice(0, 10))) { teethStreak++; d.setUTCDate(d.getUTCDate() - 1); }
  }
  return teethStreak;
}

// Mark morning/night brushing. Only once per day each: if it's already marked
// (by anyone) that day, returns the existing entry with already: true.
export async function markTeeth(kind, user, tz, when = null) {
  const z = safeTz(tz);
  const { rows: existing } = await query(
    `SELECT id, kind, logged_by, created_at FROM events
      WHERE kind = $1 AND (created_at AT TIME ZONE $2)::date = (COALESCE($3::timestamptz, now()) AT TIME ZONE $2)::date LIMIT 1`,
    [kind, z, when]
  );
  if (existing[0]) return { ...existing[0], logged_by: displayName(existing[0].logged_by), already: true };
  const { rows } = await query(
    "INSERT INTO events (kind, logged_by, created_at) VALUES ($1, $2, COALESCE($3::timestamptz, now())) RETURNING id, kind, logged_by, created_at",
    [kind, user, when]
  );
  return { ...rows[0], logged_by: displayName(rows[0].logged_by) };
}

// Today's brushing for the kid view: { am: {by, at} | null, pm: ... }
export async function teethToday(tz) {
  const { rows } = await query(
    `SELECT DISTINCT ON (kind) kind, logged_by, created_at FROM events
      WHERE kind IN ('teeth_am','teeth_pm')
        AND (created_at AT TIME ZONE $1)::date = (now() AT TIME ZONE $1)::date
      ORDER BY kind, created_at`,
    [safeTz(tz)]
  );
  const pick = (k) => {
    const r = rows.find((x) => x.kind === k);
    return r ? { by: displayName(r.logged_by), at: r.created_at } : null;
  };
  return { am: pick("teeth_am"), pm: pick("teeth_pm") };
}
