import { checkLogin, setSession } from "@/lib/auth";

export async function POST(req) {
  const { name, password } = await req.json().catch(() => ({}));
  const user = checkLogin(name, password);
  if (!user) return Response.json({ error: "Wrong name or password" }, { status: 401 });
  await setSession(user);
  return Response.json({ ok: true, user });
}
