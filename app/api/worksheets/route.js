import { currentUser } from "@/lib/auth";
import { addWorksheet, worksheetState } from "@/lib/worksheets";

export const dynamic = "force-dynamic";

// Any logged-in user (including Charlie's kid account) can see progress and add a worksheet.
// Removing one is done by a parent from today's log (the × on the entry).
export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });
  return Response.json(await worksheetState());
}

export async function POST() {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Not logged in" }, { status: 401 });
  const s = await worksheetState();
  if (s.pending) return Response.json({ error: "Pick your prize first!", ...s }, { status: 409 });
  await addWorksheet(user);
  return Response.json(await worksheetState());
}
