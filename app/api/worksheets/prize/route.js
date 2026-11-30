import { currentUser, requireParent } from "@/lib/auth";
import { choosePrize, markGiven, worksheetState } from "@/lib/worksheets";

export const dynamic = "force-dynamic";

// Pick the prize for a finished set (Charlie or a parent).
export async function POST(req) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });
  const { choice } = await req.json().catch(() => ({}));
  const r = await choosePrize(choice, user);
  if (r.error) return Response.json({ error: r.error }, { status: r.status });
  return Response.json(await worksheetState());
}

// Parents mark a picked prize as handed out.
export async function PATCH(req) {
  const { deny } = await requireParent();
  if (deny) return deny;
  const { n } = await req.json().catch(() => ({}));
  if (!Number.isInteger(n)) return Response.json({ error: "Bad prize" }, { status: 400 });
  await markGiven(n);
  return Response.json(await worksheetState());
}
