"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Fragment, Suspense, useLayoutEffect, useRef, useState } from "react";
import { Logo } from "../ui/Logo";

type Scene = "login" | "signup" | "forgot";

const ORDER: Scene[] = ["login", "signup", "forgot"];

const SCENES: Record<Scene, { image: string; line1: string; line2: string; copy: string }> = {
  login: {
    image: "photo-1600596542815-ffad4c1539a9",
    line1: "Below-market homes,",
    line2: "found for you.",
    copy: "Pick up where you left off: saved searches, auction dates and your conversations with the FOREAI assistant.",
  },
  signup: {
    image: "photo-1600607687644-c7171b42498f",
    line1: "First look at",
    line2: "every auction.",
    copy: "A free account lets you save searches, get alerts for new bank-owned listings and ask the AI anything.",
  },
  forgot: {
    image: "photo-1600585154526-990dced4db0d",
    line1: "Locked out?",
    line2: "It happens.",
    copy: "We'll email you a one-time code so you can choose a new password and get straight back in.",
  },
};

const img = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1600&q=80`;

function sceneFor(pathname: string | null): Scene {
  if (pathname?.startsWith("/signup")) return "signup";
  if (pathname?.startsWith("/forgot-password")) return "forgot";
  return "login";
}

/** Splits a line into words that rise out of a mask one after another. */
function RevealLine({ text, delay, accent }: { text: string; delay: number; accent?: boolean }) {
  return (
    <span className={`block ${accent ? "italic text-terracotta" : ""}`}>
      {text.split(" ").map((word, i) => (
        // The space must sit outside the inline-block mask, or the browser drops it.
        <Fragment key={i}>
          {i > 0 && " "}
          <span className="auth-mask">
            <span className="auth-word" style={{ animationDelay: `${delay + i * 70}ms` }}>
              {word}
            </span>
          </span>
        </Fragment>
      ))}
    </span>
  );
}

/** Persistent shell for /login, /signup and /forgot-password; animates between them. */
export function AuthShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const scene = sceneFor(pathname);
  const prev = useRef<Scene | null>(null);
  const [dir, setDir] = useState<1 | -1>(1);
  const [visit, setVisit] = useState(0);

  // Before paint: work out which way we're moving so the entrance slides from the right side.
  useLayoutEffect(() => {
    if (prev.current && prev.current !== scene) {
      setDir(ORDER.indexOf(scene) > ORDER.indexOf(prev.current) ? 1 : -1);
      setVisit((v) => v + 1);
    }
    prev.current = scene;
  }, [scene]);

  const s = SCENES[scene];

  return (
    <div
      className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]"
      data-auth-dir={dir === 1 ? "forward" : "back"}
      style={{ "--auth-dir": dir } as React.CSSProperties}
    >
      {/* Left: editorial panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-ink p-12 text-cream lg:flex">
        {/* All photos stay mounted so they can cross-fade both ways. */}
        {ORDER.map((key) => (
          <img
            key={key}
            src={img(SCENES[key].image)}
            alt=""
            className={`auth-photo absolute inset-0 h-full w-full object-cover ${key === scene ? "is-active" : ""}`}
          />
        ))}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-ink/30" />

        {/* Terracotta band that sweeps across on every switch (not on first load). */}
        {visit > 0 && <div key={`wipe-${visit}`} className="auth-wipe absolute inset-0 z-10 bg-terracotta" />}

        <div className="relative z-20">
          <Logo tone="light" size="lg" />
          <p className="label mt-2 text-cream/60">The Register</p>
        </div>

        <div key={scene} className="relative z-20">
          <p className="display text-6xl leading-[0.98] xl:text-7xl">
            <RevealLine text={s.line1} delay={visit ? 380 : 120} />
            <RevealLine text={s.line2} delay={visit ? 520 : 260} accent />
          </p>
          <p className="auth-rise mt-6 max-w-sm text-cream/75" style={{ animationDelay: visit ? "700ms" : "420ms" }}>
            {s.copy}
          </p>
          <div className="mt-10 flex gap-2" aria-hidden>
            {ORDER.map((key) => (
              <span
                key={key}
                className={`h-[3px] transition-all duration-700 ${key === scene ? "w-10 bg-terracotta" : "w-4 bg-cream/30"}`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Right: form */}
      <div className="flex flex-col overflow-hidden px-6 py-10 md:px-16">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto my-auto w-full max-w-sm py-12">
          {scene !== "forgot" && (
            <Suspense fallback={<div className="h-[46px]" />}>
              <ModeSwitch scene={scene} />
            </Suspense>
          )}
          {/* Keyed by page so each switch replays the staggered entrance. */}
          <div key={scene} className="auth-stagger">
            {children}
          </div>
        </div>
        <Link href="/" className="label text-[10px] text-muted hover:text-ink">
          ← Back to listings
        </Link>
      </div>
    </div>
  );
}

/** Sign in / Create account tabs with an underline that glides between them. */
function ModeSwitch({ scene }: { scene: Scene }) {
  const params = useSearchParams();
  const next = params.get("next");
  const qs = next ? `?next=${encodeURIComponent(next)}` : "";
  const tabs = [
    { key: "login", label: "Sign in", href: `/login${qs}` },
    { key: "signup", label: "Create account", href: `/signup${qs}` },
  ] as const;

  return (
    <nav aria-label="Account" className="relative mb-10 grid grid-cols-2 border-b border-ink/20">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          replace
          scroll={false}
          aria-current={scene === t.key ? "page" : undefined}
          className={`pb-3 text-center text-sm font-medium transition-colors duration-300 ${
            scene === t.key ? "text-ink" : "text-muted hover:text-ink"
          }`}
        >
          {t.label}
        </Link>
      ))}
      <span
        aria-hidden
        className="auth-tab-indicator absolute -bottom-px left-0 h-[2px] w-1/2 bg-terracotta"
        style={{ transform: `translateX(${scene === "signup" ? "100%" : "0"})` }}
      />
    </nav>
  );
}
