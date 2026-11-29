import { displayName } from "@/lib/auth";
import { query } from "@/lib/db";
import { PER_CHART, onChart } from "@/lib/stickers";

export async function stickerState() {
  const { rows: c } = await query("SELECT count(*)::int AS n FROM stickers");
  const total = c[0].n;
  const showing = onChart(total);
  const { rows } = await query(
    "SELECT id, emoji, logged_by, created_at FROM stickers ORDER BY id DESC LIMIT $1",
    [showing]
  );
  const chart = rows.reverse().map((r) => ({ ...r, logged_by: displayName(r.logged_by) }));
  const { rows: w } = await query("SELECT count(*)::int AS n FROM stickers WHERE created_at > now() - interval '7 days'");
  return { total, chart, perChart: PER_CHART, chartsDone: Math.floor(total / PER_CHART), thisWeek: w[0].n };
}
