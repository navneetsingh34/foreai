"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAccount } from "./AccountProvider";

/** The assistant is for signed-in visitors: open the popup on arrival, and go home if they close it. */
export function AssistantGate() {
  const router = useRouter();
  const { me, openAuth } = useAccount();

  useEffect(() => {
    if (me !== null) return;
    openAuth({
      reason: "Sign in to talk to the FOREAI assistant. It keeps your searches and conversations.",
      next: `/assistant${window.location.search}`, // keep the question they typed through sign-in
      onDismiss: () => router.replace("/"),
    });
  }, [me, openAuth, router]);

  return null;
}
