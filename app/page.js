import { redirect } from "next/navigation";
import { currentUser, displayName } from "@/lib/auth";
import Counter from "./Counter";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return <Counter user={displayName(user)} />;
}
