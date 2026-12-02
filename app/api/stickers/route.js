import { currentUser, requireParent } from "@/lib/auth";
import { query } from "@/lib/db";
import { STICKERS } from "@/lib/stickers";
import { stickerState as state } from "@/lib/stickerState";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });
  return Response.json(await state());
}

export async function POST(req) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });
  // Charlie picks his sticker; otherwise (parents' quick button) a random one,
  // different from the last so neighbours don't repeat
  const { emoji: picked } = await req.json().catch(() => ({}));
  let emoji = STICKERS.includes(picked) ? picked : null;
  if (!emoji) {
    const { rows: last } = await query("SELECT emoji FROM stickers ORDER BY id DESC LIMIT 1");
    const pool = STICKERS.filter((e) => e !== last[0]?.emoji);
    emoji = pool[Math.floor(Math.random() * pool.length)];
  }
  // a sticker is for a potty trip: log both together, in one statement
  await query(
    `WITH trip AS (INSERT INTO events (kind, logged_by) VALUES ('potty', $2) RETURNING id)
     INSERT INTO stickers (emoji, logged_by, potty_event_id) SELECT $1, $2, id FROM trip`,
    [emoji, user]
  );
  return Response.json(await state());
}

export async function DELETE() {
  const { deny } = await requireParent();
  if (deny) return deny;
  // removing a sticker also removes the potty trip it logged (older stickers have none)
  await query(
    `WITH s AS (DELETE FROM stickers WHERE id = (SELECT max(id) FROM stickers) RETURNING potty_event_id)
     DELETE FROM events WHERE id IN (SELECT potty_event_id FROM s WHERE potty_event_id IS NOT NULL)`
  );
  return Response.json(await state());
}
