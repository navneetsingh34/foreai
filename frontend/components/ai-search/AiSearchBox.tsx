"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Send, Sparkle } from "../ui/Icons";

/** "Ask FOREAI" box: whatever is typed opens the AI assistant page with that question (the assistant asks for a free sign-in). */
export function AiSearchBox({ initial = "" }: { initial?: string }) {
  const router = useRouter();
  const [text, setText] = useState(initial);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = text.trim();
    if (!q) return;
    router.push(`/assistant?q=${encodeURIComponent(q)}`);
  }

  return (
    <form onSubmit={submit} className="border border-ink bg-cream">
      <p className="label flex items-center gap-2 px-4 pt-4 text-terracotta md:px-5">
        <Sparkle className="h-3.5 w-3.5" /> Ask FOREAI
      </p>
      <div className="flex items-end">
        <textarea
          rows={3}
          value={text}
          maxLength={500}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          aria-label="Ask FOREAI about properties"
          placeholder="e.g. 3 bed in Meridian under $450k"
          className="block w-full resize-none bg-transparent px-4 pb-4 pt-2 font-display text-lg leading-snug placeholder:text-ink/35 focus:outline-none md:px-5 md:text-2xl"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          aria-label="Ask FOREAI"
          className="m-3 flex h-11 w-11 shrink-0 items-center justify-center bg-terracotta text-cream disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </form>
  );
}
