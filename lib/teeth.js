import { query } from "@/lib/db";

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
