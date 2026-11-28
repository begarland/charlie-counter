import { currentUser } from "@/lib/auth";
import { query, safeTz } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });
  const tz = safeTz(new URL(req.url).searchParams.get("tz"));
  const { rows } = await query(
    `SELECT id, kind, logged_by, created_at
       FROM events
      WHERE (created_at AT TIME ZONE $1)::date = (now() AT TIME ZONE $1)::date
      ORDER BY created_at DESC`,
    [tz]
  );
  const { rows: y } = await query(
    `SELECT count(*)::int AS n FROM events
      WHERE (created_at AT TIME ZONE $1)::date = (now() AT TIME ZONE $1)::date - 1`,
    [tz]
  );
  return Response.json({ user, events: rows, yesterday: y[0].n });
}
