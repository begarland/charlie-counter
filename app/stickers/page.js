import { redirect } from "next/navigation";
import { currentUser, isKid } from "@/lib/auth";
import Stickers from "./Stickers";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return <Stickers kid={isKid(user)} />;
}
