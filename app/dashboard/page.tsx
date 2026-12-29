import { auth } from "@clerk/nextjs/server";
import { getDashboard, type Query } from "@/lib/dashboard";
import View from "./view";

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const { userId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();
  return <View data={await getDashboard(await searchParams)} />;
}
