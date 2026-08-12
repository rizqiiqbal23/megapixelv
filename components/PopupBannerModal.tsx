"use client";

import { useEffect, useState } from "react";

import type { PopupBannerRecord } from "@/lib/popup-banner-data";

type PopupBannerModalProps = {
  open: boolean;
  banner: PopupBannerRecord | null;
  onClose: () => void;
};

const SLIDE_INTERVAL_MS = 6000;

export default function PopupBannerModal({ open, banner, onClose }: PopupBannerModalProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const imageCount = banner?.imageUrls.length ?? 0;

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (imageCount <= 1) return;
      if (event.key === "ArrowRight") setCurrentIndex((index) => (index + 1) % imageCount);
      if (event.key === "ArrowLeft") setCurrentIndex((index) => (index - 1 + imageCount) % imageCount);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, open, imageCount]);

  useEffect(() => {
    if (!open || imageCount <= 1 || paused) return;

    const timer = window.setInterval(() => {
      setCurrentIndex((index) => (index + 1) % imageCount);
    }, SLIDE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [open, imageCount, paused]);

  if (!open || !banner || banner.imageUrls.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#4b1d35]/35 px-4 py-6 backdrop-blur-[2px]"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="popup-banner-modal relative mx-auto overflow-hidden rounded-[28px] border border-white/80 bg-white shadow-2xl"
        style={{ width: "min(390px, calc(100vw - 2rem))" }}
        role="dialog"
        aria-modal="true"
        aria-label="Popup banner Megapixelv"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative max-h-[78dvh] overflow-y-auto bg-[#FFF1F6] p-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup popup banner"
            className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-pink-700 shadow-sm transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>

          {imageCount > 1 ? (
            <div
              className="relative"
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
              onTouchStart={() => setPaused(true)}
              onTouchEnd={() => setPaused(false)}
            >
              <div className="relative overflow-hidden rounded-2xl bg-white">
                <div
                  className="flex transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                  style={{ transform: `translateX(-${currentIndex * 100}%)` }}
                >
                  {banner.imageUrls.map((imageUrl, index) => (
                    <img
                      key={`${imageUrl}-${index}`}
                      src={imageUrl}
                      alt={`Banner image ${index + 1}`}
                      draggable={false}
                      className="aspect-square w-full shrink-0 rounded-2xl bg-white object-contain"
                      loading={index === 0 ? "eager" : "lazy"}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-2 flex items-center justify-center gap-3">
                <div className="flex items-center gap-1.5">
                  {banner.imageUrls.map((_, index) => (
                    <button
                      key={`${currentIndex}-dot-${index}`}
                      type="button"
                      onClick={() => setCurrentIndex(index)}
                      aria-label={`Tampilkan banner ${index + 1}`}
                      className={`h-2 rounded-full transition-all duration-300 ${index === currentIndex ? "w-6 bg-gradient-to-r from-[#FF8FB1] to-[#F76C9C]" : "w-2 bg-pink-200 hover:bg-pink-300"}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <img
              src={banner.imageUrls[0]}
              alt="Banner image 1"
              className="max-h-[72dvh] w-full rounded-2xl bg-white object-contain"
            />
          )}
        </div>
      </div>
    </div>
  );
}
