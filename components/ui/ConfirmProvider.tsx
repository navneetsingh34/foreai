"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

export type ConfirmOptions = {
  title: string;
  message: string;
  /** Text on the button that goes ahead, e.g. "Delete". */
  confirmLabel: string;
};

type Ask = (options: ConfirmOptions) => Promise<boolean>;

const Ctx = createContext<Ask | null>(null);

/** `await confirm({...})` shows the site's own "are you sure?" popup and resolves to the answer. */
export function useConfirm() {
  const ask = useContext(Ctx);
  if (!ask) throw new Error("useConfirm must be used inside <ConfirmProvider>");
  return ask;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const answer = useRef<((yes: boolean) => void) | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);

  const ask = useCallback<Ask>((next) => {
    setOptions(next);
    return new Promise<boolean>((resolve) => (answer.current = resolve));
  }, []);

  const close = (yes: boolean) => {
    setOptions(null);
    answer.current?.(yes);
    answer.current = null;
  };

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (options && !dialog.open) {
      dialog.showModal();
      // Start on Cancel, so pressing Enter by habit doesn't delete anything.
      cancel.current?.focus();
    }
    if (!options && dialog.open) dialog.close();
  }, [options]);

  return (
    <Ctx.Provider value={ask}>
      {children}
      {/* Esc and the backdrop mean "no". */}
      <dialog
        ref={ref}
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        onCancel={(e) => {
          e.preventDefault();
          close(false);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) close(false);
        }}
        className="m-auto w-[calc(100%-32px)] max-w-sm border border-ink bg-cream p-0 text-left text-ink backdrop:bg-ink/60"
      >
        {options && (
          <div className="px-6 pb-6 pt-7">
            <p className="label flex items-center gap-3 text-terracotta">
              <span className="h-px w-8 bg-terracotta" />
              Please confirm
            </p>
            <h2 id="confirm-title" className="display mt-3 break-words text-3xl leading-tight">
              {options.title}
            </h2>
            <p id="confirm-message" className="mt-3 text-[15px] leading-relaxed text-muted">
              {options.message}
            </p>
            <div className="mt-6 flex gap-3">
              <button type="button" onClick={() => close(true)} className="btn-accent flex-1">
                {options.confirmLabel}
              </button>
              <button ref={cancel} type="button" onClick={() => close(false)} className="btn-line flex-1">
                Cancel
              </button>
            </div>
          </div>
        )}
      </dialog>
    </Ctx.Provider>
  );
}
