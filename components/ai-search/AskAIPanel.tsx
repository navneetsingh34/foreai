"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAccount } from "../account/AccountProvider";
import { Send, Sparkle } from "../ui/Icons";

const suggested = ["Is there a redemption period?", "What are the payment terms?", "Who is the trustee?"];

/** On the property page: takes the question and opens this listing's ask page, which answers it. */
export function AskAIPanel({ listingId, documentCount }: { listingId: string; documentCount: number }) {
  const { me, openAuth } = useAccount();
  const router = useRouter();
  const [text, setText] = useState("");

  function ask(question: string) {
    if (!question) return;
    sessionStorage.setItem(`ask:${listingId}`, question);
    const page = `/property/${listingId}/ask`;
    const go = () => router.push(page);
    if (me) go();
    else openAuth({ mode: "login", reason: "Sign in to ask about this property.", next: page, onSuccess: go });
  }

  return (
    <div className="bg-ink text-cream">
      <div className="flex items-center justify-between border-b border-cream/20 px-6 py-4">
        <p className="label flex items-center gap-2">
          <Sparkle className="h-4 w-4 text-terracotta" /> Ask AI about this property
        </p>
        <span className="label text-[10px] text-cream/50">
          {documentCount} doc{documentCount === 1 ? "" : "s"} on file
        </span>
      </div>

      <div className="space-y-5 px-6 py-6">
        <p className="border-l-2 border-terracotta pl-4 text-[15px] leading-relaxed text-cream/85">
          Ask in plain words. Answers come only from this listing and its documents. AI can make mistakes, so confirm
          important points with the original source.
        </p>
        <div className="flex flex-wrap gap-2">
          {suggested.map((q) => (
            <button key={q} type="button" onClick={() => ask(q)} className="rounded-sm border border-cream/25 px-3 py-1.5 text-xs text-cream/80 hover:border-terracotta hover:text-cream">
              {q}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(text.trim());
        }}
        className="flex border-t border-cream/20"
      >
        <input
          value={text}
          maxLength={500}
          onChange={(e) => setText(e.target.value)}
          aria-label="Your question about this property"
          placeholder="Ask about the listing, the terms, the notice…"
          className="w-full min-w-0 bg-transparent px-6 py-4 text-sm text-cream placeholder:text-cream/40 focus:outline-none"
        />
        <button type="submit" disabled={!text.trim()} aria-label="Ask" className="flex items-center bg-terracotta px-5 disabled:opacity-40">
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
