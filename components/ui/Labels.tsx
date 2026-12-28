import { LISTING_TYPE_LABELS, STATUS_LABELS, type ListingStatus, type ListingType } from "@/lib/listings";

/** Listing type as a small uppercase editorial label — never a coloured pill. */
export function SaleLabel({
  type,
  tone = "ink",
  className = "",
}: {
  type: ListingType;
  tone?: "ink" | "light";
  className?: string;
}) {
  const marker = type === "open_for_sale" ? "◦" : type === "foreclosure" ? "▪" : "§";
  return (
    <span className={`label inline-flex items-center gap-1.5 ${tone === "light" ? "text-cream" : "text-ink"} ${className}`}>
      <span className="text-terracotta">{marker}</span>
      {LISTING_TYPE_LABELS[type]}
    </span>
  );
}

/** Status as text; On hold and Sold go accent, Under offer italic. */
export function StatusText({ status, className = "" }: { status: ListingStatus; className?: string }) {
  const styles: Record<ListingStatus, string> = {
    active: "text-ink",
    on_hold: "text-terracotta",
    under_offer: "text-muted italic",
    sold: "text-terracotta font-semibold",
  };
  return <span className={`font-display text-sm ${styles[status]} ${className}`}>{STATUS_LABELS[status]}</span>;
}

export function SectionKicker({ n, children }: { n: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 border-t border-ink pt-3">
      <span className="label text-terracotta">{n}</span>
      <span className="label">{children}</span>
    </div>
  );
}
