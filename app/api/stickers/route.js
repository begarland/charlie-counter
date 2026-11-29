import { currentUser, displayName } from "@/lib/auth";
import { query } from "@/lib/db";
import { PER_CHART, STICKERS, onChart } from "@/lib/stickers";

export const dynamic = "force-dynamic";

async function state() {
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

export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });
  return Response.json(await state());
}

export async function POST() {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });
  // a different sticker from the last one, so neighbours don't repeat
  const { rows: last } = await query("SELECT emoji FROM stickers ORDER BY id DESC LIMIT 1");
  const pool = STICKERS.filter((e) => e !== last[0]?.emoji);
  const emoji = pool[Math.floor(Math.random() * pool.length)];
  await query("INSERT INTO stickers (emoji, logged_by) VALUES ($1, $2)", [emoji, user]);
  return Response.json(await state());
}

export async function DELETE() {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });
  await query("DELETE FROM stickers WHERE id = (SELECT max(id) FROM stickers)");
  return Response.json(await state());
}
