"use client";

import { useEffect, useRef, useState } from "react";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

/** A listing photo that swaps to the placeholder if the file is missing or fails to load. */
export function ListingImage({ src, alt, place, size, className = "" }: { src: string; alt: string; place?: string; size?: "card" | "hero"; className?: string }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  // A photo can fail before the page has hydrated, which the onError handler never sees.
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);

  if (failed) return <PhotoPlaceholder place={place} size={size} note="Photo unavailable" />;
  return <img ref={ref} src={src} alt={alt} onError={() => setFailed(true)} className={`img-fill ${className}`} />;
}
