import { ListingImage } from "./ListingImage";

// Houses from Unsplash, shown for listings with no photo of their own. Always labelled: none is the listed property.
const STOCK = [
  "1449844908441-8829872d2607",
  "1568605114967-8130f3a36994",
  "1570129477492-45c003edd2be",
  "1572120360610-d971b9d7767c",
  "1598228723793-52759bba239c",
  "1605276374104-dee2a0ed3cd6",
];

/** The same `seed` always gets the same picture. */
export function StockPhoto({ seed, place, size = "card", className = "" }: { seed: string; place?: string; size?: "card" | "hero"; className?: string }) {
  const n = [...seed].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  const src = `https://images.unsplash.com/photo-${STOCK[n % STOCK.length]}?auto=format&fit=crop&w=${size === "hero" ? 1600 : 800}&q=80`;
  return (
    <div className="relative h-full w-full">
      <ListingImage src={src} alt="Stock photo of a house, not this property" place={place} size={size} className={className} />
      <span className="label pointer-events-none absolute bottom-0 right-0 bg-ink/75 px-2 py-1 text-[9px] text-cream">Stock photo</span>
    </div>
  );
}
