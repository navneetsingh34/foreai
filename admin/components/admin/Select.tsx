"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "../ui/Icons";

export type SelectOption = { value: string; label: string };

/** Looks of the closed control. `field` matches form inputs; `compact` suits table cells and filters. */
const VARIANTS = {
  field: "mt-1.5 w-full border border-ink/40 bg-cream px-3 py-2.5 text-[15px] focus:border-terracotta disabled:bg-paper disabled:text-muted",
  compact: "border border-ink/30 bg-cream px-2 py-1 text-xs focus:border-terracotta disabled:opacity-50",
  filter: "mt-1 w-full border border-ink/30 bg-cream px-2 py-1.5 text-sm focus:border-terracotta disabled:opacity-50",
  toolbar: "border border-ink/40 bg-cream px-3 py-2.5 text-sm focus:border-terracotta disabled:opacity-50",
} as const;

/**
 * Themed replacement for <select>: the browser draws a native dropdown list in its own blue, which can't
 * be styled. This one opens a cream/ink list that floats above tables and modals, and works with the
 * keyboard (arrows, Home/End, Enter/Space, Esc, type a letter to jump).
 */
export function Select({
  value,
  options,
  onChange,
  variant = "field",
  id,
  disabled,
  title,
  className = "",
  "aria-label": ariaLabel,
}: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  variant?: keyof typeof VARIANTS;
  id?: string;
  disabled?: boolean;
  title?: string;
  className?: string;
  "aria-label"?: string;
}) {
  const listId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [box, setBox] = useState<{ left: number; top: number; width: number; above: boolean } | null>(null);

  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === value));
  const selected = options.find((o) => o.value === value);

  const close = useCallback(() => setOpen(false), []);
  const openList = useCallback(() => {
    setActive(selectedIndex);
    setOpen(true);
  }, [selectedIndex]);

  const choose = useCallback(
    (i: number) => {
      const opt = options[i];
      setOpen(false);
      buttonRef.current?.focus();
      if (opt && opt.value !== value) onChange(opt.value);
    },
    [options, value, onChange],
  );

  // Place the list under the button (or above it when there isn't room), in viewport coordinates.
  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return;
    const r = buttonRef.current.getBoundingClientRect();
    const listHeight = Math.min(options.length * 40 + 2, 264);
    const above = window.innerHeight - r.bottom < listHeight + 8 && r.top > listHeight + 8;
    setBox({ left: r.left, top: above ? r.top : r.bottom, width: r.width, above });
  }, [open, options.length]);

  // Close on outside click, scroll or resize (the list is positioned against the viewport).
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!buttonRef.current?.contains(t) && !listRef.current?.contains(t)) close();
    };
    const onMove = (e: Event) => {
      if (listRef.current?.contains(e.target as Node)) return;
      close();
    };
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", close);
    };
  }, [open, close]);

  // Keep the highlighted row in view.
  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active, box]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (disabled) return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((i) => Math.min(options.length - 1, i + 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActive((i) => Math.max(0, i - 1));
        break;
      case "Home":
        e.preventDefault();
        setActive(0);
        break;
      case "End":
        e.preventDefault();
        setActive(options.length - 1);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        choose(active);
        break;
      case "Escape":
        e.preventDefault();
        e.stopPropagation(); // don't also close a surrounding dialog
        close();
        break;
      case "Tab":
        close();
        break;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
          const from = options.findIndex((o, i) => i > active && o.label.toLowerCase().startsWith(e.key.toLowerCase()));
          const idx = from >= 0 ? from : options.findIndex((o) => o.label.toLowerCase().startsWith(e.key.toLowerCase()));
          if (idx >= 0) setActive(idx);
        }
    }
  }

  // Inside a modal <dialog> the list must live in the dialog, or the page's top layer would hide it.
  const host = open && buttonRef.current ? (buttonRef.current.closest("dialog") ?? document.body) : null;

  return (
    <>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-label={ariaLabel}
        title={title}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
        className={`flex items-center justify-between gap-2 rounded-none text-left focus:outline-none ${VARIANTS[variant]} ${open ? "border-terracotta" : ""} ${className}`}
      >
        <span className="min-w-0 flex-1 truncate">{selected?.label ?? " "}</span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {host &&
        box &&
        createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              position: "fixed",
              left: box.left,
              minWidth: box.width,
              ...(box.above ? { bottom: window.innerHeight - box.top + 2 } : { top: box.top + 2 }),
            }}
            className="z-[100] max-h-64 overflow-y-auto border border-ink bg-cream py-1 shadow-[4px_4px_0_0_rgba(20,18,16,0.12)]"
          >
            {options.map((o, i) => {
              const isSelected = o.value === value;
              return (
                <li
                  key={o.value}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={isSelected}
                  onPointerEnter={() => setActive(i)}
                  onClick={() => choose(i)}
                  className={`flex cursor-pointer items-center gap-2 border-l-2 px-3 py-2 text-sm ${
                    i === active ? "bg-paper" : ""
                  } ${isSelected ? "border-terracotta font-medium text-ink" : "border-transparent text-ink/80"}`}
                >
                  <span className="min-w-0 flex-1 whitespace-nowrap">{o.label}</span>
                  {isSelected && <span aria-hidden className="text-terracotta">✓</span>}
                </li>
              );
            })}
          </ul>,
          host,
        )}
    </>
  );
}

/** `{ key: label }` maps (used all over the listing forms) as options. */
export const optionsFrom = (map: Record<string, string>): SelectOption[] =>
  Object.entries(map).map(([value, label]) => ({ value, label }));
