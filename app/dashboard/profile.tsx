"use client";
import { RedirectToSignIn, Show, UserProfile } from "@clerk/nextjs";

export default function Profile() {
  return (
    <Show when="signed-in" fallback={<RedirectToSignIn />}>
      <UserProfile routing="hash" />
    </Show>
  );
}