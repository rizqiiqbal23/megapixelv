import { CAMERAS } from "@/lib/cameras";
﻿import { type CameraKey } from "@/components/booking-form";

export type DayCameraStatus = Record<CameraKey, boolean> & {
  isHoliday?: boolean;
};
export type CameraBookings = Record<string, DayCameraStatus>;

const WEEK_DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const ICON_AVAILABLE = String.fromCodePoint(0x2705);
const ICON_LIMITED = String.fromCodePoint(0x23f3);
const ICON_FULL = String.fromCodePoint(0x26d4);
const ICON_PROMO = String.fromCodePoint(0x1f381);

function toDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function buildCalendarDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<{ day: number | null; key: string }> = [];

  for (let i = 0; i < firstDay; i += 1) cells.push({ day: null, key: `empty-start-${i}` });
  for (let day = 1; day <= daysInMonth; day += 1) cells.push({ day, key: `day-${day}` });
  while (cells.length % 7 !== 0) cells.push({ day: null, key: `empty-end-${cells.length}` });

  return cells;
}

function getDayType(status?: DayCameraStatus): "empty" | "partial" | "full" {
  if (!status) return "empty";
  if (status.isHoliday) return "empty";

  const bookedCount = CAMERAS.filter((camera) => status[camera]).length;
  if (bookedCount === 0) return "empty";
  if (bookedCount === CAMERAS.length) return "full";
  return "partial";
}

function isHoliday(status?: DayCameraStatus): boolean {
  return Boolean(status?.isHoliday);
}

function getDayTypeClass(type: "empty" | "partial" | "full"): string {
  if (type === "empty") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (type === "partial") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-rose-200 bg-rose-50 text-rose-700";
}

function getDayTypeIcon(type: "empty" | "partial" | "full"): string {
  if (type === "empty") return ICON_AVAILABLE;
  if (type === "partial") return ICON_LIMITED;
  return ICON_FULL;
}

type BookingCalendarProps = {
  today: string;
  activeMonth: Date;
  setActiveMonth: (next: Date) => void;
  cameraBookings: CameraBookings;
  promoDates: string[];
  selectedDate: string | null;
  onSelectDate: (dateKey: string) => void;
  lastUpdatedAt: string | null;
};

export default function BookingCalendar({
  today,
  activeMonth,
  setActiveMonth,
  cameraBookings,
  promoDates,
  selectedDate,
  onSelectDate,
  lastUpdatedAt,
}: BookingCalendarProps) {
  const year = activeMonth.getFullYear();
  const month = activeMonth.getMonth();

  const monthLabel = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(activeMonth);

  const now = new Date(today + "T00:00:00");
  const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const maxMonthStart = new Date(now.getFullYear(), now.getMonth() + 2, 1);
  const canGoPrev = activeMonth.getTime() > currentMonthStart.getTime();
  const canGoNext = activeMonth.getTime() < maxMonthStart.getTime();

  const cells = buildCalendarDays(year, month);
  const promoSet = new Set(promoDates);

  return (
    <section className="rounded-3xl border border-pink-100 bg-white p-4 shadow-[0_10px_25px_rgba(246,79,139,0.08)]">
      <div className="mb-3 flex items-center justify-between">
        {canGoPrev ? (
          <button
            type="button"
            onClick={() => setActiveMonth(new Date(year, month - 1, 1))}
            className="h-9 w-9 rounded-xl border border-pink-200 bg-white text-pink-700"
          >
            ‹
          </button>
        ) : (
          <div className="h-9 w-9" />
        )}
        <h2 className="text-sm font-semibold text-[#333333] sm:text-base">Kalender Booking {monthLabel}</h2>
        {canGoNext ? (
          <button
            type="button"
            onClick={() => setActiveMonth(new Date(year, month + 1, 1))}
            className="h-9 w-9 rounded-xl border border-pink-200 bg-white text-pink-700"
          >
            ›
          </button>
        ) : (
          <div className="h-9 w-9" />
        )}
      </div>

      <p className="mb-3 text-center text-[11px] text-zinc-500">
        Update terakhir: {lastUpdatedAt ? new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(lastUpdatedAt)) : "-"}
      </p>

      <div className="mb-3 flex flex-wrap gap-1.5 text-[10px]">
        <span className="rounded-full bg-emerald-100 px-2 py-1 text-emerald-700">{ICON_AVAILABLE} Available</span>
        <span className="rounded-full bg-amber-100 px-2 py-1 text-amber-700">{ICON_LIMITED} Limited</span>
        <span className="rounded-full bg-rose-100 px-2 py-1 text-rose-700">{ICON_FULL} Full</span>
      </div>

      <div className="mb-3 rounded-2xl border border-[#F9D4E4] bg-[#FFF7FA] p-3 text-xs text-zinc-600">
        <p><span className="font-semibold text-emerald-600">Available</span> semua slot kosong.</p>
        <p><span className="font-semibold text-amber-600">Limited</span> sebagian kamera sudah terisi.</p>
        <p><span className="font-semibold text-rose-600">Full</span> semua kamera terisi.</p>
        <p className="mt-2 font-medium text-pink-600">Yang masuk kalender hanya yang sudah DP.</p>
      </div>

      <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-pink-700">
        {WEEK_DAYS.map((day) => (
          <div key={day}>{day}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((cell) => {
          if (!cell.day) {
            return <div key={cell.key} className="h-14 rounded-xl bg-pink-50/40" />;
          }

          const dateKey = toDateKey(year, month, cell.day);
          if (dateKey < today) {
            return (
              <button
                key={cell.key}
                type="button"
                disabled
                aria-label={dateKey + " sudah lewat"}
                className="grid h-14 cursor-not-allowed place-items-center rounded-xl border border-[#f3e8ed] bg-linear-to-b from-[#fdf9fb] to-[#faf3f7] text-sm font-medium tabular-nums text-[#99818e]"
              >
                <span className="relative leading-none after:absolute after:inset-x-[-2px] after:top-1/2 after:h-px after:-rotate-12 after:rounded-full after:bg-[#c69aaf]">
                  {cell.day}
                </span>
              </button>
            );
          }

          const status = cameraBookings[dateKey];
          const dayType = getDayType(status);
          const isSelected = selectedDate === dateKey;
          const holiday = isHoliday(status);
          const hasPromo = promoSet.has(dateKey);

          return (
            <div key={cell.key} className="relative h-14">
              {hasPromo && !holiday ? (
                <>
                  <div aria-hidden="true" className="promo-glow-blur absolute -inset-[3px] rounded-xl pointer-events-none" />
                  <div aria-hidden="true" className="promo-glow-border absolute -inset-[1px] rounded-xl p-[1.5px] pointer-events-none">
                    <div className="h-full w-full rounded-[10px] bg-white/92" />
                  </div>
                </>
              ) : null}

              <button
                type="button"
                disabled={holiday}
                onClick={() => onSelectDate(dateKey)}
                className={`relative z-10 h-full w-full overflow-hidden rounded-xl border p-1 text-left transition-all duration-300 ${
                  getDayTypeClass(dayType)
                } ${
                  holiday
                    ? "cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400 shadow-none"
                    : "hover:scale-[1.03]"
                } ${hasPromo && !holiday ? "bg-[#FFF8FC] border-pink-100 shadow-[0_8px_18px_rgba(255,123,165,0.12)]" : ""} ${
                  isSelected && !holiday ? "border-pink-400 ring-2 ring-pink-300 shadow-[0_0_0_3px_rgba(246,79,139,0.14)] scale-[1.03]" : ""
                }`}
              >
                {hasPromo && !holiday ? (
                  <span
                    aria-hidden="true"
                    className="absolute right-1 top-1 select-none text-[12px] leading-none opacity-90 drop-shadow-sm transition-all duration-200 hover:scale-110"
                  >
                    {ICON_PROMO}
                  </span>
                ) : null}
                <div className={`text-sm font-semibold leading-none ${holiday ? "text-zinc-400" : ""}`}>{cell.day}</div>
                <div className={`mt-1 text-xs ${holiday ? "text-zinc-400" : ""}`}>{holiday ? "LIBUR" : getDayTypeIcon(dayType)}</div>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
