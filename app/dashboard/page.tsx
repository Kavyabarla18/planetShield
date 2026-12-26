import { auth } from "@clerk/nextjs/server";
import Profile from "./profile";

export default async function Page() {
  // Checked on the server, so signed-out visitors never receive this page.
  const { userId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();
  return <Profile />;
}
