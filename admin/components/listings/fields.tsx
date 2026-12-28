"use client";

import { useEffect, useState } from "react";
import { ChevronDown } from "../ui/Icons";
import { Select } from "../admin/Select";

const box =
  "mt-1.5 w-full rounded-none border border-ink/40 bg-cream px-3 py-2.5 text-[15px] placeholder:text-muted/70 focus:border-terracotta focus:outline-none disabled:bg-paper disabled:text-muted";

/** Collapsible form section, numbered like the spec's form (9.2). */
export function Section({
  n,
  title,
  open,
  onToggle,
  summary,
  children,
}: {
  n: number;
  title: string;
  open: boolean;
  onToggle: () => void;
  summary?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={`section-${n}`} className="scroll-mt-6 border-t border-ink">
      <button type="button" onClick={onToggle} className="flex w-full items-center gap-4 py-5 text-left" aria-expanded={open}>
        <span className="label w-6 text-terracotta">{String(n).padStart(2, "0")}</span>
        <span className="display flex-1 text-2xl">{title}</span>
        {!open && summary && <span className="hidden max-w-[40%] truncate text-sm text-muted md:inline">{summary}</span>}
        <ChevronDown className={`h-5 w-5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="pb-8 pl-10">{children}</div>}
    </section>
  );
}

/** Group of fields that usually isn't given for the chosen sale type: collapsed, not hidden (spec 9.2). */
export function MaybeGroup({ applies, title, children }: { applies: boolean; title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(applies);
  useEffect(() => setOpen(applies), [applies]);
  if (applies) {
    return (
      <div>
        <p className="label mb-3 text-[10px] text-muted">{title}</p>
        <div className="grid gap-5 md:grid-cols-2">{children}</div>
      </div>
    );
  }
  return (
    <div className="border border-dashed border-ink/30">
      <button type="button" data-group={title} onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between px-4 py-3 text-left">
        <span>
          <span className="label text-[10px] text-muted">{title}</span>
          <span className="ml-3 text-xs italic text-muted">Not usually given for this sale type</span>
        </span>
        <ChevronDown className={`h-4 w-4 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="grid gap-5 px-4 pb-4 md:grid-cols-2">{children}</div>}
    </div>
  );
}

function Label({ label, hint, children, wide }: { label: string; hint?: React.ReactNode; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`block ${wide ? "md:col-span-2" : ""}`}>
      <span className="label text-[10px] text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

const clean = (v: string) => (v.trim() === "" ? null : v);

export function TextField({
  id,
  label,
  value,
  onChange,
  hint,
  wide,
  placeholder,
  type = "text",
  disabled,
}: {
  /** DOM id, used by the publish checklist to jump to this field. */
  id?: string;
  label: string;
  value: string | null;
  onChange: (v: string | null) => void;
  hint?: React.ReactNode;
  wide?: boolean;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
}) {
  return (
    <Label label={label} hint={hint} wide={wide}>
      <input
        id={id}
        type={type}
        className={box}
        value={value ?? ""}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => onChange(clean(e.target.value))}
      />
    </Label>
  );
}

export function TextArea({
  id,
  label,
  value,
  onChange,
  hint,
  rows = 3,
  disabled,
}: {
  /** DOM id, used by the publish checklist to jump to this field. */
  id?: string;
  label: string;
  value: string | null;
  onChange: (v: string | null) => void;
  hint?: React.ReactNode;
  rows?: number;
  disabled?: boolean;
}) {
  return (
    <Label label={label} hint={hint} wide>
      <textarea id={id} rows={rows} className={`${box} resize-y`} value={value ?? ""} disabled={disabled} onChange={(e) => onChange(clean(e.target.value))} />
    </Label>
  );
}

/**
 * Number input that keeps what was typed ("2.", "") while reporting a number or null.
 * Empty means unknown (null), never 0.
 */
export function NumberField({
  id,
  label,
  value,
  onChange,
  hint,
  money,
  step,
  placeholder,
  disabled,
  wide,
}: {
  /** DOM id, used by the publish checklist to jump to this field. */
  id?: string;
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  hint?: React.ReactNode;
  money?: boolean;
  step?: string;
  placeholder?: string;
  disabled?: boolean;
  wide?: boolean;
}) {
  const [text, setText] = useState(value === null ? "" : String(value));
  useEffect(() => {
    const parsed = text.trim() === "" ? null : Number(text.replace(/,/g, ""));
    // Only resync when the value changed from outside (not while the user is mid-typing "2.").
    if (parsed !== value) setText(value === null ? "" : String(value));
  }, [value]);

  return (
    <Label label={label} hint={hint} wide={wide}>
      <span className="relative block">
        {money && <span className="pointer-events-none absolute left-3 top-1/2 mt-[3px] -translate-y-1/2 text-muted">$</span>}
        <input
          id={id}
          inputMode="decimal"
          className={`${box} ${money ? "pl-7" : ""} tabular-nums`}
          value={text}
          step={step}
          placeholder={placeholder ?? (money ? "Not announced" : "")}
          disabled={disabled}
          onChange={(e) => {
            const raw = e.target.value;
            setText(raw);
            const t = raw.replace(/,/g, "").trim();
            if (t === "") onChange(null);
            else if (!Number.isNaN(Number(t))) onChange(Number(t));
          }}
        />
      </span>
    </Label>
  );
}

export function SelectField<T extends string>({
  id,
  label,
  value,
  onChange,
  options,
  hint,
  empty,
  wide,
  disabled,
}: {
  /** DOM id, used by the publish checklist to jump to this field. */
  id?: string;
  label: string;
  value: T | null;
  onChange: (v: T | null) => void;
  options: Record<string, string> | string[][];
  hint?: React.ReactNode;
  /** Label for a blank choice; omit to make the field required. */
  empty?: string;
  wide?: boolean;
  disabled?: boolean;
}) {
  const entries = Array.isArray(options) ? options : Object.entries(options);
  return (
    <Label label={label} hint={hint} wide={wide}>
      <span className="relative block">
        <Select
          id={id}
          value={value ?? ""}
          disabled={disabled}
          onChange={(v) => onChange((v || null) as T | null)}
          options={[...(empty !== undefined ? [{ value: "", label: empty }] : []), ...entries.map(([k, v]) => ({ value: k, label: v }))]}
        />
      </span>
    </Label>
  );
}

export function BoolField({
  id,
  label,
  value,
  onChange,
  hint,
}: {
  /** DOM id, used by the publish checklist to jump to this field. */
  id?: string;
  label: string;
  value: boolean | null;
  onChange: (v: boolean | null) => void;
  hint?: React.ReactNode;
}) {
  return (
    <SelectField
      id={id}
      label={label}
      value={value === null ? null : value ? "yes" : "no"}
      onChange={(v) => onChange(v === null ? null : v === "yes")}
      options={{ yes: "Yes", no: "No" }}
      empty="Not stated"
      hint={hint}
    />
  );
}
