import { currentUser, displayName } from "@/lib/auth";
import { query } from "@/lib/db";
import { STICKERS } from "@/lib/stickers";
import { stickerState as state } from "@/lib/stickerState";

export const dynamic = "force-dynamic";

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
