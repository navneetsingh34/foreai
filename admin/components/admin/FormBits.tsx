"use client";

import { useRef } from "react";
import { ChevronDown } from "../ui/Icons";

export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="label text-[10px] text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

const boxClass =
  "mt-1.5 w-full rounded-none border border-ink/40 bg-cream px-3 py-2.5 text-[15px] placeholder:text-muted/70 focus:border-terracotta focus:outline-none";

export function BoxInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  if (props.type === "number") return <NumberBox {...props} />;
  return <input {...props} className={boxClass} />;
}

/** Number input with themed up/down buttons in place of the browser's native spinner. */
function NumberBox(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const ref = useRef<HTMLInputElement>(null);

  function step(dir: "up" | "down") {
    const input = ref.current;
    if (!input || input.disabled || input.readOnly) return;
    if (dir === "up") input.stepUp();
    else input.stepDown();
    // Let React's onChange see the programmatic change.
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  }

  const arrow = "flex h-1/2 w-7 items-center justify-center text-ink/60 transition-colors hover:bg-ink hover:text-cream disabled:opacity-40";
  return (
    <div className="relative mt-1.5">
      <input {...props} ref={ref} className={`${boxClass} mt-0 pr-9`} />
      <div className="absolute inset-y-px right-px flex flex-col border-l border-ink/40">
        <button type="button" tabIndex={-1} aria-label="Increase" disabled={props.disabled} onClick={() => step("up")} className={`${arrow} border-b border-ink/40`}>
          <ChevronDown className="h-3 w-3 rotate-180" />
        </button>
        <button type="button" tabIndex={-1} aria-label="Decrease" disabled={props.disabled} onClick={() => step("down")} className={arrow}>
          <ChevronDown className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
