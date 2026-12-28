import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthHeading } from "@/components/account/AuthHeading";
import { ForgotPasswordForm } from "@/components/account/AuthForms";

export const metadata: Metadata = { title: "Reset password · FOREAI" };

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading
        kicker="Password reset"
        title="Forgot your password?"
        intro="Enter your email and we'll send you a code to set a new one."
      />
      <Suspense fallback={null}>
        <ForgotPasswordForm />
      </Suspense>
    </>
  );
}
