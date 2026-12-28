/**
 * Shown wherever a listing has no photo (or its photo fails to load): a line-drawn house on a
 * faintly hatched card, with the place name. Fills whatever box it is placed in.
 */
export function PhotoPlaceholder({ place, size = "card", note = "Photo coming soon", className = "" }: { place?: string; size?: "card" | "hero"; note?: string; className?: string }) {
  const hero = size === "hero";
  return (
    <div
      role="img"
      aria-label={place ? `No photo yet for ${place}` : "No photo yet"}
      className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-paper text-center ${className}`}
      style={{ backgroundImage: "repeating-linear-gradient(135deg, transparent 0 11px, rgba(26,23,20,0.045) 11px 12px)" }}
    >
      <svg viewBox="0 0 120 96" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`text-ink/30 ${hero ? "h-28 w-28 md:h-40 md:w-40" : "h-14 w-14 md:h-16 md:w-16"}`}>
        <path d="M6 50 60 8l54 42" />
        <path d="M18 42v46h84V42" />
        <path d="M48 88V62h24v26" />
        <rect x="26" y="52" width="14" height="14" />
        <rect x="80" y="52" width="14" height="14" />
        <path d="M33 52v14M26 59h14M87 52v14M80 59h14" strokeWidth="1" />
        <path d="M84 20V12h10v18" />
        <path d="M2 88h116" />
      </svg>
      {place && <span className={`font-display italic text-ink/45 ${hero ? "mt-4 text-3xl md:text-5xl" : "mt-3 px-3 text-xl"}`}>{place}</span>}
      <span className={`label text-muted ${hero ? "mt-3 text-[10px]" : "mt-1.5 text-[9px]"}`}>{note}</span>
    </div>
  );
}
