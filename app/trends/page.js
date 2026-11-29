import { redirect } from "next/navigation";
import { isKid, currentUser } from "@/lib/auth";
import Trends from "./Trends";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (isKid(user)) redirect("/stickers");
  return <Trends />;
}
