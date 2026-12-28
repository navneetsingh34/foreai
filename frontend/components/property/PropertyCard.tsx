import Link from "next/link";
import { bedsBaths, formatSale, formatSqft, photoUrl, place, price, title, type ListingCard } from "@/lib/listings";
import { SaleLabel, StatusText } from "../ui/Labels";
import { ArrowUpRight } from "../ui/Icons";
import { SaveButton } from "../saved/SaveButton";
import { ListingImage } from "./ListingImage";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

type Variant = "feature" | "standard" | "tall" | "wide" | "row" | "mini";

/** Card photo, or a placeholder when there isn't one (or it fails to load). */
function Photo({ l, className = "" }: { l: ListingCard; className?: string }) {
  if (l.photoId) {
    return <ListingImage src={photoUrl(l.photoId)} alt={title(l)} place={l.county} className={`transition-transform duration-700 group-hover:scale-[1.03] ${className}`} />;
  }
  // Real photos only: a listing without its own photo shows a plain placeholder, never a stock image.
  return <PhotoPlaceholder place={l.county} className={className} />;
}

function SaleLine({ l }: { l: ListingCard }) {
  const when = formatSale(l.saleDate, l.saleTime, l.saleTz);
  if (!when) return null;
  return (
    <p className="mt-4 border-l-2 border-terracotta pl-3 text-sm">
      <span className="label block text-[10px] text-terracotta">{l.listingType === "defaulted_auction" ? "Auction" : "Date"}</span>
      {when}
    </p>
  );
}

/** Where the save button sits on each layout: over the top corner of the photo. */
const SAVE_POSITION: Record<Variant, string> = {
  feature: "right-3 top-3 md:right-[calc(33.333%+0.75rem)]",
  wide: "left-3 top-8",
  row: "right-0 top-1/2 -translate-y-1/2",
  standard: "right-3 top-3",
  tall: "right-3 top-3",
  mini: "right-2 top-2",
};

type CardProps = { p: ListingCard; variant?: Variant; index?: number };

export function PropertyCard(props: CardProps) {
  const { p, variant = "standard" } = props;
  return (
    <div className="relative">
      <CardLink {...props} />
      <SaveButton listingId={p.id} title={title(p)} className={`absolute ${SAVE_POSITION[variant]}`} />
    </div>
  );
}

function CardLink({ p, variant = "standard", index }: CardProps) {
  const href = `/property/${p.id}`;
  const num = index !== undefined ? String(index).padStart(2, "0") : null;
  const pr = price(p);
  const size = formatSqft(p.sqft);
  const facts = [bedsBaths(p), size].filter(Boolean).join(" · ");

  /* ---------- FEATURE: huge photo, text panel overlapping its edge ---------- */
  if (variant === "feature") {
    return (
      <Link href={href} className="group relative block md:grid md:grid-cols-12">
        <div className="relative aspect-[4/3] overflow-hidden md:col-start-1 md:col-end-9 md:row-start-1 md:aspect-[16/11]">
          <Photo l={p} />
          <span className="label absolute left-4 top-4 bg-cream px-2 py-1">
            <SaleLabel type={p.listingType} />
          </span>
        </div>
        <div className="relative z-10 -mt-16 ml-6 border border-ink bg-cream p-6 md:col-start-8 md:col-end-13 md:row-start-1 md:mb-[-3rem] md:-ml-0 md:mt-0 md:self-end md:p-10">
          {num && <span className="label text-terracotta">No. {num} — Featured</span>}
          <h3 className="display mt-3 text-3xl leading-[1.02] md:text-[44px]">{title(p)}</h3>
          <p className="mt-2 text-muted">{place(p)}</p>
          {p.summary && <p className="mt-4 line-clamp-3 text-[15px] leading-relaxed text-muted">{p.summary}</p>}
          <dl className="mt-6 grid grid-cols-2 border-t border-ink text-sm">
            <div className="border-r border-ink/20 py-3 pr-3">
              <dt className="label text-[10px] text-muted">{pr.label}</dt>
              <dd className={`display mt-1 ${pr.known ? "text-2xl" : "text-xl italic text-muted"}`}>{pr.text}</dd>
            </div>
            <div className="py-3 pl-4">
              <dt className="label text-[10px] text-muted">{p.saleDate ? (p.listingType === "defaulted_auction" ? "Auction date" : "Date") : "Size"}</dt>
              <dd className="display mt-1 text-xl">{p.saleDate ? formatSale(p.saleDate, p.saleTime, p.saleTz) : size ?? "—"}</dd>
            </div>
          </dl>
          <div className="flex items-center justify-between border-t border-ink/20 pt-3 text-sm">
            <span>{facts || "Details in the notice"}</span>
            <StatusText status={p.status} />
          </div>
          <span className="label mt-6 inline-flex items-center gap-2 text-terracotta transition-all group-hover:gap-3">
            Read the listing <ArrowUpRight />
          </span>
        </div>
      </Link>
    );
  }

  /* ---------- WIDE: horizontal, image left ---------- */
  if (variant === "wide") {
    return (
      <Link href={href} className="group grid border-t border-ink pt-5 sm:grid-cols-5 sm:gap-6">
        <div className="aspect-[4/3] overflow-hidden sm:col-span-3">
          <Photo l={p} />
        </div>
        <div className="mt-4 flex flex-col sm:col-span-2 sm:mt-0">
          <div className="flex items-center justify-between">
            <SaleLabel type={p.listingType} />
            {num && <span className="label text-muted">{num}</span>}
          </div>
          <h3 className="display mt-3 text-[28px] leading-[1.05] group-hover:text-terracotta">{title(p)}</h3>
          <p className="mt-2 text-sm text-muted">{place(p)}</p>
          <SaleLine l={p} />
          <div className="mt-auto pt-6">
            <p className="label text-[10px] text-muted">{pr.label}</p>
            <p className={`display ${pr.known ? "text-3xl" : "text-2xl italic text-muted"}`}>{pr.text}</p>
            <div className="mt-3 flex items-center justify-between border-t border-ink/20 pt-2 text-sm">
              <span>{facts || "—"}</span>
              <StatusText status={p.status} />
            </div>
          </div>
        </div>
      </Link>
    );
  }

  /* ---------- ROW: compact register line ---------- */
  if (variant === "row") {
    return (
      <Link
        href={href}
        className="group grid grid-cols-[72px_1fr] items-center gap-4 border-t border-ink/25 py-4 pr-12 md:grid-cols-[40px_96px_1.6fr_1fr_0.8fr_0.8fr_24px] md:gap-6"
      >
        <span className="label hidden text-muted md:block">{num}</span>
        <div className="aspect-square overflow-hidden md:aspect-[4/3]">
          <Photo l={p} />
        </div>
        <div>
          <SaleLabel type={p.listingType} className="text-[10px]" />
          <h3 className="display mt-1 text-xl leading-tight group-hover:text-terracotta md:text-2xl">{title(p)}</h3>
          <p className="mt-1 text-sm text-muted md:hidden">
            {pr.text} · {p.city ?? p.county}
          </p>
        </div>
        <span className="hidden text-sm md:block">{place(p)}</span>
        <span className="hidden text-sm md:block">{formatSale(p.saleDate, p.saleTime, p.saleTz) ?? size ?? "—"}</span>
        <span className="hidden md:block">
          <span className={`display block ${pr.known ? "text-xl" : "text-base italic text-muted"}`}>{pr.text}</span>
          <StatusText status={p.status} className="text-xs" />
        </span>
        <ArrowUpRight className="hidden h-5 w-5 text-muted group-hover:text-terracotta md:block" />
      </Link>
    );
  }

  /* ---------- MINI: used inside the chat ---------- */
  if (variant === "mini") {
    return (
      <Link href={href} className="group block border border-ink bg-cream">
        <div className="aspect-[16/10] overflow-hidden">
          <Photo l={p} />
        </div>
        <div className="p-4">
          <div className="flex items-center justify-between">
            <SaleLabel type={p.listingType} className="text-[10px]" />
            <StatusText status={p.status} className="text-xs" />
          </div>
          <h4 className="display mt-2 text-lg leading-tight group-hover:text-terracotta">{title(p)}</h4>
          <p className="mt-1 text-xs text-muted">{place(p)}</p>
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-ink/20 pt-2">
            <span className={`display ${pr.known ? "text-xl" : "text-base italic text-muted"}`}>{pr.text}</span>
            <span className="text-xs">{facts}</span>
          </div>
        </div>
      </Link>
    );
  }

  /* ---------- STANDARD / TALL: image on top, caption below ---------- */
  return (
    <Link href={href} className="group block">
      <div className={`relative overflow-hidden ${variant === "tall" ? "aspect-[3/4]" : "aspect-[4/3]"}`}>
        <Photo l={p} />
        {/* price tab hangs off the bottom edge */}
        <span className={`absolute bottom-0 left-0 bg-cream px-3 pt-2 font-display ${pr.known ? "text-2xl" : "text-lg italic text-muted"}`}>{pr.text}</span>
      </div>
      <div className="mt-3 flex items-center justify-between border-b border-ink pb-2">
        <SaleLabel type={p.listingType} />
        {num && <span className="label text-muted">{num}</span>}
      </div>
      <h3 className="display mt-3 text-2xl leading-[1.08] group-hover:text-terracotta">{title(p)}</h3>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        <span className="text-muted">{place(p)}</span>
        {facts && <span>{facts}</span>}
      </div>
      {p.saleDate && <p className="mt-1 text-sm">{formatSale(p.saleDate, p.saleTime, p.saleTz)}</p>}
      <StatusText status={p.status} className="mt-1 block" />
    </Link>
  );
}
