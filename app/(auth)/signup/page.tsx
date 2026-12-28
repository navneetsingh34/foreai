import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthHeading } from "@/components/account/AuthHeading";
import { SignUpForm } from "@/components/account/AuthForms";

export const metadata: Metadata = { title: "Create an account · FOREAI" };

export default function SignupPage() {
  return (
    <>
      <AuthHeading
        kicker="Create an account"
        title={
          <>
            Join <em className="text-terracotta">the register.</em>
          </>
        }
        intro="Free. We'll email you a code to confirm it's you."
      />
      <Suspense fallback={null}>
        <SignUpForm />
      </Suspense>
    </>
  );
}
