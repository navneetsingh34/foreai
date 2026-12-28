"use client";

import { useEffect, useRef } from "react";

export type MenuItem = { label: string; onClick: () => void };

/** The ⋮ button and its list of actions. Closes on a choice, an outside click or Escape. */
export function DotsMenu({ label, items, className = "" }: { label: string; items: MenuItem[]; className?: string }) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (e: Event) => {
      const menu = ref.current;
      if (!menu?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !menu.contains(e.target as Node)) menu.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <details ref={ref} className={`relative shrink-0 ${className}`}>
      <summary aria-label={label} title="Options" className="flex h-11 w-11 cursor-pointer list-none items-center justify-center hover:text-terracotta [&::-webkit-details-marker]:hidden">
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <circle cx="12" cy="5" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="12" cy="19" r="1.8" />
        </svg>
      </summary>
      <div className="absolute right-0 top-full z-20 w-max min-w-[12rem] whitespace-nowrap border border-ink bg-cream text-left">
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => {
              if (ref.current) ref.current.open = false;
              item.onClick();
            }}
            className="block w-full border-b border-ink/15 px-4 py-3 text-left text-sm last:border-0 hover:bg-paper hover:text-terracotta"
          >
            {item.label}
          </button>
        ))}
      </div>
    </details>
  );
}
