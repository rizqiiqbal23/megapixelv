import { PICKUP_TIMES, cameraLabel, openBookingForm, type CameraKey } from "@/components/booking-form";

type StickyBookButtonProps = {
  selectedDateLabel: string;
  selectedDateRaw: string;
  selectedTime: string;
  selectedCamera: CameraKey;
};

export default function StickyBookButton({
  selectedDateLabel,
  selectedDateRaw,
  selectedTime,
  selectedCamera,
}: StickyBookButtonProps) {
  const hasTime = PICKUP_TIMES.includes(selectedTime);

  return (
    <div className="relative mx-auto w-full max-w-[420px] shrink-0 px-3 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:hidden">
      <div className="flex items-center justify-between gap-2 rounded-[32px] bg-linear-to-r from-[#ff7ba5] to-[#f64f8b] py-1.5 pr-1.5 pl-5 text-white shadow-[0_8px_20px_rgba(246,79,139,0.35)]">
        <div aria-live="polite" className="min-w-0 [overflow-wrap:anywhere]">
          <p className="text-sm font-bold">
            {cameraLabel(selectedCamera)} · {hasTime ? selectedTime + " WIB" : "Pilih jam dulu"}
          </p>
          <p className="text-[11px]">{selectedDateLabel}</p>
        </div>
        <button
          type="button"
          disabled={!hasTime}
          onClick={() => void openBookingForm({
            date: selectedDateRaw,
            camera: selectedCamera,
            time: selectedTime,
          })}
          className="h-11 shrink-0 rounded-full bg-white px-5 text-sm font-bold text-pink-700 transition-colors active:bg-pink-50 disabled:bg-white/70 disabled:text-pink-800/60"
        >
          Book <span aria-hidden="true">›</span>
        </button>
      </div>
    </div>
  );
}
