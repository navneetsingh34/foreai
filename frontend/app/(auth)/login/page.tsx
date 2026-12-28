import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthHeading } from "@/components/account/AuthHeading";
import { SignInForm } from "@/components/account/AuthForms";

export const metadata: Metadata = { title: "Sign in · FOREAI" };

export default function LoginPage() {
  return (
    <>
      <AuthHeading kicker="Sign in" title="Welcome back." />
      <Suspense fallback={null}>
        <SignInForm />
      </Suspense>
    </>
  );
}
