import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import Trends from "./Trends";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return <Trends />;
}
