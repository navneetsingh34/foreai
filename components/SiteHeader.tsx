import Link from "next/link";
import { Logo } from "./ui/Logo";
import { Menu, Sparkle } from "./ui/Icons";
import { AccountMenu } from "./account/AccountMenu";
import { GatedLink } from "./account/GatedLink";

const nav = [
  { label: "Listings", href: "/listings" },
  { label: "How it Works", href: "/#how" },
  { label: "Pricing", href: "/pricing" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export function SiteHeader() {
  return (
    <>
      {/* Main bar stays pinned while scrolling */}
      <header className="sticky top-0 z-30 border-b border-ink bg-cream/95 backdrop-blur supports-[backdrop-filter]:bg-cream/85">
        <div className="mx-auto flex max-w-page items-center justify-between px-4 py-4 md:px-10">
          <Logo />

          <nav className="hidden items-center gap-9 md:flex">
            {nav.map((n) => (
              <Link
                key={n.label}
                href={n.href}
                className="text-[14px] font-medium underline-offset-[6px] hover:text-terracotta hover:underline"
              >
                {n.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-4">
            <AccountMenu />
            <GatedLink href="/assistant" className="btn-ink py-2.5" reason="Sign in to talk to the FOREAI assistant.">
              <Sparkle className="h-4 w-4" />
              <span>Talk to AI</span>
            </GatedLink>

            {/* Mobile menu — native <details>, no JS state */}
            <details className="group relative md:hidden">
              <summary className="flex h-10 w-10 cursor-pointer list-none items-center justify-center border border-ink [&::-webkit-details-marker]:hidden">
                <Menu className="h-5 w-5" />
              </summary>
              <div className="absolute right-0 top-12 w-56 border border-ink bg-cream">
                {nav.map((n) => (
                  <Link
                    key={n.label}
                    href={n.href}
                    className="block border-b border-ink/15 px-4 py-3 font-display text-lg last:border-0"
                  >
                    {n.label}
                  </Link>
                ))}
              </div>
            </details>
          </div>
        </div>
      </header>
    </>
  );
}
