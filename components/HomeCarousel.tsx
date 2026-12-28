"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { destinations, type CarouselConfig, type Slide } from "@/lib/carousel";

export function BannerFace({ slide }: { slide: Slide }) {
  return (
    <span className="relative isolate flex min-h-[41cqw] items-center overflow-hidden rounded-[5cqw] border border-white/70 bg-pink-100 py-[4cqw] pl-[5cqw] text-left shadow-md">
      <Image src={slide.image || "/image/digicam.png"} alt="" fill sizes="(max-width: 420px) 100vw, 400px"
        draggable={false} className={`-z-10 object-cover object-[75%_center] ${slide.image ? "" :
          slide.action === "pricelist" ? "hue-rotate-[22deg]" :
          slide.action === "cara-book" ? "hue-rotate-[-32deg]" : ""}`} />
      {slide.image && <span className="absolute inset-0 -z-10 bg-linear-to-r from-[#ffe1e8] via-[#ffe1e8]/85 to-transparent" />}
      <span className="flex w-[48%] flex-col items-start gap-[1.5cqw] text-[#790d32] [overflow-wrap:anywhere]">
        <span className="text-[clamp(9px,2.65cqw,12px)] font-bold uppercase tracking-[0.15em]">{slide.label}</span>
        <span className="text-[clamp(15px,5.55cqw,23px)] font-bold leading-[1.12] tracking-tight">{slide.title}</span>
        <span className="mt-[1cqw] rounded-full bg-[#bd074b] px-3 py-1.5 text-[clamp(10px,3cqw,13px)] font-semibold text-white">
          {destinations[slide.action]} <span aria-hidden="true">›</span>
        </span>
      </span>
    </span>
  );
}

type Props = {
  config: CarouselConfig;
  actions: Record<Slide["action"], () => void>;
  suspended: boolean;
};

export default function HomeCarousel({ config: { slides }, actions, suspended }: Props) {
  const [position, setPosition] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [reduced, setReduced] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const count = slides.length;
  const index = count ? position % count : 0;

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (count < 2 || paused || hover || suspended || reduced) return;
    const timer = window.setInterval(() => {
      if (!document.hidden && !start.current) setPosition(i => (i + 1) % count);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [count, paused, hover, suspended, reduced, position]);

  return (
    <section aria-label="Info Megapixelv" className="relative pb-1">
      {count > 0 && (
        <div className="@container" onPointerEnter={e => { if (e.pointerType === "mouse") setHover(true); }}
          onPointerLeave={() => setHover(false)}>
          <div className="grid touch-pan-y select-none"
            onPointerDown={() => { swiped.current = false; }}
            onTouchStart={e => {
              const touch = e.touches[0];
              start.current = { x: touch.clientX, y: touch.clientY };
              swiped.current = false;
            }}
            onTouchCancel={() => { start.current = null; }}
            onTouchEnd={e => {
              const origin = start.current;
              start.current = null;
              if (!origin || count < 2) return;
              const dx = e.changedTouches[0].clientX - origin.x;
              if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - origin.y)) {
                swiped.current = true;
                setPosition((index + (dx < 0 ? 1 : count - 1)) % count);
              }
            }}>
            {slides.map((slide, i) => (
              <button key={i} type="button" disabled={i !== index} aria-hidden={i !== index}
                className={`col-start-1 row-start-1 self-center rounded-3xl motion-safe:transition-opacity motion-safe:duration-500 ${i === index ? "opacity-100" : "pointer-events-none opacity-0"}`}
                onFocus={e => { if (e.currentTarget.matches(":focus-visible")) setPaused(true); }}
                onClick={e => { if (!swiped.current || !e.detail) actions[slide.action](); }}>
                <BannerFace slide={slide} />
              </button>
            ))}
          </div>
          {count > 1 && (
            <div className="mx-auto mt-2 flex w-fit items-center rounded-full bg-white/95 px-1 text-pink-700 shadow-sm">
              {slides.map((slide, i) => (
                <button key={i} type="button" className="grid size-7 place-items-center"
                  aria-label={`Banner ${i+1}: ${slide.title}`} aria-current={index === i}
                  onClick={() => setPosition(i)}>
                  <span className={`h-1.5 rounded-full ${index === i ? "w-4 bg-pink-600" : "w-1.5 bg-pink-200"}`} />
                </button>
              ))}
              {!reduced && <button type="button" className="grid size-7 place-items-center text-xs"
                aria-label={paused ? "Putar banner" : "Jeda banner"} onClick={() => setPaused(!paused)}>
                {paused ? "▶" : "Ⅱ"}
              </button>}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
