import { redirect } from "next/navigation";
import { isKid, currentUser, displayName } from "@/lib/auth";
import Counter from "./Counter";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (isKid(user)) redirect("/stickers");
  return <Counter user={displayName(user)} />;
}
