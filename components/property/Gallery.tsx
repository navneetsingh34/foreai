"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "../ui/Icons";
import { ListingImage } from "./ListingImage";
import { PhotoPlaceholder } from "./PhotoPlaceholder";

type Photo = { id: string; caption: string | null };

// Same URL helper as lib/listings.ts; repeated here so this client component doesn't pull in the server-side fetchers.
const photoUrl = (id: string) => `/api/v1/public/photos/${id}`;

export function Gallery({ photos, title, county }: { photos: Photo[]; title: string; county: string }) {
  const [open, setOpen] = useState<number | null>(null);

  if (photos.length === 0) {
    return (
      <div className="aspect-[4/3] md:aspect-[16/7]">
        <PhotoPlaceholder place={`${county} County`} size="hero" note="Photos not yet available for this listing" />
      </div>
    );
  }

  const [main, a, b, ...rest] = photos;
  const side = [a, b].filter(Boolean);
  const zoom = "block h-full w-full cursor-zoom-in focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracotta";

  return (
    <>
      <div className={`grid gap-2 md:h-[640px] ${side.length ? "md:grid-cols-12 md:grid-rows-2" : ""}`}>
        <div className={`relative aspect-[4/3] overflow-hidden md:aspect-auto ${side.length ? "md:col-span-8 md:row-span-2" : "md:h-full"}`}>
          <button type="button" onClick={() => setOpen(0)} aria-label={`View photo 1 of ${photos.length} full screen`} className={zoom}>
            <ListingImage src={photoUrl(main.id)} alt={main.caption ?? title} place={county} size="hero" />
          </button>
          <span className="label pointer-events-none absolute left-0 top-0 bg-ink px-3 py-2 text-[10px] text-cream">
            1 / {photos.length}
            {photos.length > 1 && <span className="md:hidden"> · tap to view all</span>}
          </span>
          {main.caption && <span className="pointer-events-none absolute bottom-0 left-0 bg-cream px-3 py-2 text-xs">{main.caption}</span>}
        </div>
        {side.length > 0 && (
          <div className={`hidden gap-2 md:col-span-4 md:row-span-2 md:grid md:grid-cols-1 ${side.length === 2 ? "md:grid-rows-2" : ""}`}>
            {side.map((ph, i) => (
              <div key={ph.id} className="relative overflow-hidden">
                <button type="button" onClick={() => setOpen(i + 1)} aria-label={`View photo ${i + 2} of ${photos.length} full screen`} className={zoom}>
                  <ListingImage src={photoUrl(ph.id)} alt={ph.caption ?? ""} place={county} />
                </button>
                {i === side.length - 1 && rest.length > 0 && (
                  <span className="pointer-events-none absolute inset-0 flex items-end justify-start bg-ink/40 p-4 text-cream">
                    <span className="label border border-cream px-3 py-2">+{rest.length} photos</span>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {open !== null && <Lightbox photos={photos} title={title} start={open} onClose={() => setOpen(null)} />}
    </>
  );
}

/** Full-screen viewer: arrows (buttons, keyboard or swipe) move between photos, stopping at the first and last; Esc or the backdrop closes it. */
function Lightbox({ photos, title, start, onClose }: { photos: Photo[]; title: string; start: number; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);
  const [i, setI] = useState(start);
  const many = photos.length > 1;
  const photo = photos[i];

  const go = useCallback((step: number) => setI((n) => Math.min(photos.length - 1, Math.max(0, n + step))), [photos.length]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const scrollLock = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = scrollLock;
    };
  }, []);

  // Load the neighbours ahead of time so the next click is instant.
  useEffect(() => {
    if (!many) return;
    for (const n of [i - 1, i + 1]) if (photos[n]) new Image().src = photoUrl(photos[n].id);
  }, [i, many, photos]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowLeft") go(-1);
    else if (e.key === "ArrowRight") go(1);
  }

  const arrow =
    "absolute top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center border border-cream/40 bg-ink/70 text-cream hover:border-cream hover:bg-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracotta md:h-14 md:w-14";

  return (
    <dialog
      ref={ref}
      aria-label={`Photos of ${title}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={onKeyDown}
      onTouchStart={(e) => {
        touchX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchX.current === null || !many) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
      }}
      className="m-0 h-[100dvh] max-h-none w-screen max-w-none border-0 bg-ink p-0 text-cream backdrop:bg-transparent"
    >
      <div className="flex h-full flex-col" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div className="flex items-center justify-between px-4 py-3 md:px-8">
          <span className="label text-[11px] text-cream/80" aria-live="polite">
            {i + 1} / {photos.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-10 w-10 items-center justify-center border border-cream/40 text-lg hover:border-cream"
          >
            ✕
          </button>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 md:px-24" onClick={(e) => e.target === e.currentTarget && onClose()}>
          {i > 0 && (
            <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={`${arrow} left-2 md:left-6`}>
              <ArrowRight className="h-5 w-5 rotate-180" />
            </button>
          )}
          <img
            key={photo.id}
            src={photoUrl(photo.id)}
            alt={photo.caption ?? title}
            className="max-h-full max-w-full select-none object-contain"
            draggable={false}
          />
          {i < photos.length - 1 && (
            <button type="button" onClick={() => go(1)} aria-label="Next photo" className={`${arrow} right-2 md:right-6`}>
              <ArrowRight className="h-5 w-5" />
            </button>
          )}
        </div>

        <p className="min-h-[3.25rem] px-4 py-3 text-center text-sm text-cream/80">{photo.caption ?? ""}</p>
      </div>
    </dialog>
  );
}
