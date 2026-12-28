"use client";

import { useRequireAuth } from "../account/AccountProvider";
import { Bookmark } from "../ui/Icons";
import { useSaved } from "./SavedProvider";

/** Bookmark button for a listing. Signed-out visitors are asked to sign in first. */
export function SaveButton({ listingId, title, variant = "icon", className = "" }: { listingId: string; title: string; variant?: "icon" | "full"; className?: string }) {
  const requireAuth = useRequireAuth();
  const { savedIds, openSave } = useSaved();
  const isSaved = savedIds.has(listingId);

  const onClick = () => requireAuth(() => openSave(listingId, title), { reason: "Sign in to save listings and come back to them later." });

  if (variant === "full") {
    return (
      <button type="button" onClick={onClick} aria-pressed={isSaved} className={`btn-line ${className}`}>
        <Bookmark filled={isSaved} /> {isSaved ? "Saved" : "Save listing"}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isSaved}
      aria-label={isSaved ? `Saved: ${title}. Change collections` : `Save ${title}`}
      title={isSaved ? "Saved" : "Save listing"}
      className={`z-10 flex h-10 w-10 items-center justify-center border border-ink bg-cream hover:text-terracotta ${isSaved ? "text-terracotta" : "text-ink"} ${className}`}
    >
      <Bookmark filled={isSaved} className="h-5 w-5" />
    </button>
  );
}
