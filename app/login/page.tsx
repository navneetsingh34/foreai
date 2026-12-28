import { Logo } from "@/components/ui/Logo";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/LoginForm";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export default function AdminLogin() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Left: editorial panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-ink p-12 text-cream lg:flex">
        <img
          src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="relative">
          <Logo tone="light" size="lg" />
          <p className="label mt-2 text-cream/60">Listings desk</p>
        </div>
        <div className="relative">
          <p className="display text-6xl leading-[0.95] xl:text-7xl">
            Every notice,
            <br />
            <em className="text-terracotta">checked twice.</em>
          </p>
          <p className="mt-6 max-w-sm text-cream/70">
            Internal tools for the FOREAI listings team. Access is restricted and logged.
          </p>
        </div>
      </div>

      {/* Right: form */}
      <div className="flex flex-col px-6 py-10 md:px-16">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto my-auto w-full max-w-sm py-16">
          <p className="label text-terracotta">Admin · Sign in</p>
          <h1 className="display mt-3 text-5xl leading-none">Welcome back.</h1>
          <Suspense fallback={null}>
            <LoginForm />
          </Suspense>
          <p className="mt-8 border-t border-ink/25 pt-4 text-xs text-muted">
            Trouble signing in? Contact ops@foreai.in
          </p>
        </div>
        <a href={SITE_URL} className="label text-[10px] text-muted hover:text-ink">← Back to public site</a>
      </div>
    </div>
  );
}
