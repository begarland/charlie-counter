import { currentUser } from "@/lib/auth";
import { markTeeth, teethToday } from "@/lib/teeth";

export const dynamic = "force-dynamic";

// Narrow endpoint any logged-in user (including kid accounts) may use:
// see today's brushing and mark morning/night as done. No un-marking or backdating here.
export async function GET(req) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });
  return Response.json(await teethToday(new URL(req.url).searchParams.get("tz")));
}

export async function POST(req) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });
  const { kind, tz } = await req.json().catch(() => ({}));
  if (kind !== "teeth_am" && kind !== "teeth_pm") return Response.json({ error: "Bad kind" }, { status: 400 });
  await markTeeth(kind, user, tz);
  return Response.json(await teethToday(tz));
}
