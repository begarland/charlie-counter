import { mirrorKeyOk } from "@/lib/mirrorKey";
import { query, safeTz } from "@/lib/db";
import { stickerState } from "@/lib/stickerState";
import { getTeethStreak } from "@/lib/teeth";
import { worksheetState } from "@/lib/worksheets";

export const dynamic = "force-dynamic";

// Read-only, kid-facing progress for the magic mirror. Deliberately leaves out the nose/mouth tallies.
export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  if (!mirrorKeyOk(sp.get("key"))) return Response.json({ error: "Not allowed" }, { status: 401 });
  const tz = safeTz(sp.get("tz"));
  const { rows } = await query(
    `SELECT count(*) FILTER (WHERE kind = 'potty')::int AS potty,
            bool_or(kind = 'teeth_am') AS teeth_am,
            bool_or(kind = 'teeth_pm') AS teeth_pm
       FROM events
      WHERE (created_at AT TIME ZONE $1)::date = (now() AT TIME ZONE $1)::date`,
    [tz]
  );
  const s = await stickerState();
  const w = await worksheetState();
  return Response.json(
    {
      potty: rows[0].potty,
      teethAm: !!rows[0].teeth_am,
      teethPm: !!rows[0].teeth_pm,
      teethStreak: await getTeethStreak(tz),
      worksheets: { progress: w.progress, perPrize: w.perPrize, pending: !!w.pending, waiting: w.waiting.length },
      stickers: { chart: s.chart.map(({ emoji }) => ({ emoji })), perChart: s.perChart, total: s.total, chartsDone: s.chartsDone },
    },
    { headers: { "cache-control": "no-store" } }
  );
}
