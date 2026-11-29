import { currentUser, displayName } from "@/lib/auth";
import { query, safeTz } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  const tz = safeTz(sp.get("tz"));
  const days = Math.min(Math.max(parseInt(sp.get("days") || "30", 10) || 30, 1), 366);

  const daily = await query(
    `WITH d AS (
       SELECT generate_series((now() AT TIME ZONE $1)::date - ($2::int - 1),
                              (now() AT TIME ZONE $1)::date, interval '1 day')::date AS day
     )
     SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
            count(e.id) FILTER (WHERE e.kind = 'nose')::int  AS nose,
            count(e.id) FILTER (WHERE e.kind = 'mouth')::int AS mouth,
            count(e.id) FILTER (WHERE e.kind = 'potty')::int AS potty,
            count(e.id) FILTER (WHERE e.kind = 'teeth_am')::int AS teeth_am,
            count(e.id) FILTER (WHERE e.kind = 'teeth_pm')::int AS teeth_pm
       FROM d
       LEFT JOIN events e ON (e.created_at AT TIME ZONE $1)::date = d.day
      GROUP BY d.day ORDER BY d.day`,
    [tz, days]
  );

  const hourly = await query(
    `SELECT extract(hour FROM created_at AT TIME ZONE $1)::int AS hour,
            count(*) FILTER (WHERE kind = 'nose')::int  AS nose,
            count(*) FILTER (WHERE kind = 'mouth')::int AS mouth,
            count(*) FILTER (WHERE kind = 'potty')::int AS potty
       FROM events
      WHERE (created_at AT TIME ZONE $1)::date > (now() AT TIME ZONE $1)::date - $2::int
      GROUP BY 1 ORDER BY 1`,
    [tz, days]
  );

  const people = await query(
    `SELECT logged_by,
            count(*) FILTER (WHERE kind IN ('nose','mouth'))::int AS n,
            count(*) FILTER (WHERE kind = 'potty')::int AS potty
       FROM events
      WHERE (created_at AT TIME ZONE $1)::date > (now() AT TIME ZONE $1)::date - $2::int
      GROUP BY 1 ORDER BY 2 DESC`,
    [tz, days]
  );

  const prev = await query(
    `SELECT count(*) FILTER (WHERE kind IN ('nose','mouth'))::int AS n,
            count(*) FILTER (WHERE kind = 'potty')::int AS potty
       FROM events
      WHERE (created_at AT TIME ZONE $1)::date <= (now() AT TIME ZONE $1)::date - $2::int
        AND (created_at AT TIME ZONE $1)::date >  (now() AT TIME ZONE $1)::date - 2 * $2::int`,
    [tz, days]
  );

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

  const hours = Array.from({ length: 24 }, (_, h) => {
    const r = hourly.rows.find((x) => x.hour === h);
    return { hour: h, nose: r?.nose || 0, mouth: r?.mouth || 0, potty: r?.potty || 0 };
  });

  const st = await query("SELECT count(*)::int AS n FROM stickers");
  return Response.json({ stickers: st.rows[0].n, days: daily.rows, hours, people: people.rows.map((p) => ({ ...p, logged_by: displayName(p.logged_by) })), prevTotal: prev.rows[0].n, prevPotty: prev.rows[0].potty, teethStreak });
}
