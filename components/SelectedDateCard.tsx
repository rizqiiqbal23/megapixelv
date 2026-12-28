"use client";

import { useLayoutEffect, useRef } from "react";
import CameraCard, { type CameraAvailability } from "@/components/CameraCard";
import { PICKUP_TIMES, cameraLabel, openBookingForm, type CameraKey } from "@/components/booking-form";

const CALENDAR_ICON = String.fromCodePoint(0x1f5d3);

type SelectedDateCardProps = {
  selectedDateLabel: string;
  selectedDateRaw: string;
  selectedTime: string;
  isPromoDate: boolean;
  promoDescription: string | null;
  onChangeTime: (time: string) => void;
  onCloseSelectedDate: () => void;
  cameraStates: Array<{ key: CameraKey; status: CameraAvailability }>;
  selectedCamera: CameraKey | null;
  onSelectCamera: (camera: CameraKey) => void;
};

export default function SelectedDateCard({
  selectedDateLabel,
  selectedDateRaw,
  selectedTime,
  isPromoDate,
  promoDescription,
  onChangeTime,
  onCloseSelectedDate,
  cameraStates,
  selectedCamera,
  onSelectCamera,
}: SelectedDateCardProps) {
  const cameraGrid = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const grid = cameraGrid.current;
    if (!grid || !selectedCamera) return;
    const viewport = grid.closest("[data-booking-viewport]");
    if (!viewport) return;
    const target = grid.offsetHeight + 24 <= viewport.clientHeight
      ? grid
      : grid.querySelector('[aria-pressed="true"]');
    target?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selectedCamera]);

  const availableCount = cameraStates.filter((item) => item.status !== "full").length;

  const hasTime = PICKUP_TIMES.includes(selectedTime);
  const cameraAvailable = cameraStates.some(item => item.key === selectedCamera && item.status === "available");
  const canBook = hasTime && cameraAvailable;
  const buttonLabel = !cameraStates.length ? "Tanggal libur"
    : !hasTime ? "Pilih jam ambil dulu"
    : !selectedCamera ? "Pilih kamera terlebih dahulu"
    : !cameraAvailable ? "Kamera penuh, pilih kamera lain"
    : `BOOK ${cameraLabel(selectedCamera).toUpperCase()} · ${selectedTime} WIB`;

  return (
    <section className="relative rounded-3xl border border-pink-100 bg-white p-4 shadow-[0_10px_25px_rgba(246,79,139,0.08)]">
      <button
        type="button"
        onClick={onCloseSelectedDate}
        className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full border border-pink-200 bg-white text-[11px] font-bold text-pink-500 shadow-sm transition hover:bg-pink-50"
        aria-label="Tutup status kamera"
      >
        ×
      </button>

      <div className="mb-3 flex items-center gap-2 pr-8 text-pink-600">
        <span>{CALENDAR_ICON}</span>
        <h3 className="text-sm font-semibold text-[#333333] sm:text-base">{selectedDateLabel}</h3>
      </div>
      <p className="mb-4 text-xs text-zinc-600">Tersedia {availableCount} dari {cameraStates.length} kamera</p>

      {isPromoDate ? (
        <div className="mb-4 rounded-2xl border border-pink-200 bg-pink-50 p-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-pink-600">
            <span className="animate-pulse text-[12px] leading-none">✨</span>
            <span>Promo aktif di tanggal ini!</span>
          </div>
          <div className="mt-1 text-xs leading-relaxed text-pink-500">
            {promoDescription || "Promo spesial untuk booking hari ini ✨"}
          </div>
        </div>
      ) : null}

      <div role="group" aria-label="Jam ambil kamera" className="mb-4 rounded-3xl border border-pink-200 bg-pink-50/80 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1 text-xs text-pink-800">
          <span className="font-semibold">Jam ambil kamera</span>
          <span className="text-[11px]">06:00–22:00 WIB</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {PICKUP_TIMES.map(time => (
            <button
              key={time}
              type="button"
              aria-pressed={selectedTime === time}
              onClick={() => onChangeTime(time)}
              className="h-11 rounded-xl border border-pink-200 bg-white text-xs font-semibold tabular-nums text-pink-800 transition-colors hover:border-pink-400 focus-visible:outline-2 focus-visible:outline-pink-600 aria-pressed:border-pink-600 aria-pressed:bg-pink-600 aria-pressed:text-white"
            >
              {time}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-pink-800">Menit bisa disesuaikan di formulir.</p>
      </div>

      <div
        ref={cameraGrid}
        role="group"
        aria-label="Pilih kamera"
        className="grid scroll-my-3 grid-cols-[repeat(auto-fit,minmax(min(100%,5rem),1fr))] gap-2"
      >
        {cameraStates.map((camera) => (
          <CameraCard
            key={camera.key}
            camera={camera.key}
            status={camera.status}
            selected={selectedCamera === camera.key}
            onSelect={() => onSelectCamera(camera.key)}
          />
        ))}
      </div>

      <button
        type="button"
        disabled={!canBook}
        onClick={
          canBook
            ? () => {
                void openBookingForm({
                  date: selectedDateRaw,
                  camera: selectedCamera as CameraKey,
                  time: selectedTime,
                });
              }
            : undefined
        }
        className={`mt-4 hidden h-[52px] w-full rounded-full border text-sm font-semibold transition sm:inline-flex sm:items-center sm:justify-center ${
          canBook
            ? "border-pink-300 text-pink-700 hover:bg-gradient-to-r hover:from-[#FF7BA5] hover:to-[#F64F8B] hover:text-white"
            : "border-pink-200 bg-pink-50 text-pink-300"
        }`}
      >
        {buttonLabel}
      </button>
    </section>
  );
}
