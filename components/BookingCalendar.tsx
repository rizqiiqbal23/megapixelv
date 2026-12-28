import { useEffect, useState } from "react";
import { CAMERAS } from "@/lib/cameras";
import { type CameraKey } from "@/components/booking-form";

export type DayCameraStatus = Record<CameraKey, boolean> & {
  isHoliday?: boolean;
};
export type CameraBookings = Record<string, DayCameraStatus>;

const WEEK_DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const ICON_AVAILABLE = String.fromCodePoint(0x2705);
const ICON_LIMITED = String.fromCodePoint(0x23f3);
const ICON_FULL = String.fromCodePoint(0x26d4);
const HOLIDAY_STYLE = "border-dashed border-zinc-400 bg-[repeating-linear-gradient(135deg,#f4f4f5_0_5px,#e4e4e7_5px_7px)] text-zinc-700";
const NAV_STYLE = "size-10 shrink-0 rounded-xl border border-pink-200 text-xl text-pink-700 enabled:hover:bg-pink-50 disabled:cursor-not-allowed disabled:border-zinc-100 disabled:bg-zinc-50 disabled:text-zinc-300";

function PromoRibbon() {
  return (
    <span
      aria-hidden="true"
      className="grid h-4 w-3 place-items-start justify-center bg-pink-600 pt-px text-[9px] font-bold leading-3 text-white"
      style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)" }}
    >
      %
    </span>
  );
}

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

function UpdateAge({ timestamp }: { timestamp: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 30_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(interval);
    };
  }, []);

  const date = new Date(timestamp);
  const minutes = Math.max(0, Math.floor(((now ?? date.getTime()) - date.getTime()) / 60000));
  const exact = date.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "short", timeStyle: "short" });
  const age = !now ? exact : minutes < 1 ? "baru saja"
    : minutes < 60 ? minutes + " menit lalu"
    : minutes < 1440 ? Math.floor(minutes / 60) + " jam lalu"
    : Math.floor(minutes / 1440) + " hari lalu";
  return <time dateTime={timestamp} title={exact + " WIB"}> · {age}</time>;
}

type BookingCalendarProps = {
  today: string;
  activeMonth: Date;
  setActiveMonth: (next: Date) => void;
  cameraBookings: CameraBookings;
  promoDates: string[];
  selectedDate: string | null;
  onSelectDate: (dateKey: string) => void;
  syncFailed: boolean;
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
  syncFailed,
  lastUpdatedAt,
}: BookingCalendarProps) {
  const year = activeMonth.getFullYear();
  const month = activeMonth.getMonth();

  const monthLabel = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(activeMonth);

  const now = new Date(today + "T00:00:00");
  const monthIndex = (year - now.getFullYear()) * 12 + month - now.getMonth();

  const cells = buildCalendarDays(year, month);
  const promoSet = new Set(promoDates);

  return (
    <section className="booking-calendar rounded-3xl border border-pink-100 bg-white p-4 shadow-[0_10px_25px_rgba(246,79,139,0.08)]">
      <div className="mb-2 flex items-center justify-between gap-1">
        <button
          type="button"
          aria-label="Bulan sebelumnya"
          disabled={monthIndex <= 0}
          onClick={() => setActiveMonth(new Date(year, month - 1, 1))}
          className={NAV_STYLE}
        >
          ‹
        </button>
        <div className="text-center" aria-live="polite">
          <h2 className="text-sm font-semibold text-zinc-800 sm:text-base">Kalender Booking <span className="block">{monthLabel}</span></h2>
          <div role="img" aria-label={`Bulan ${monthIndex + 1} dari 3`} className="mt-1.5 flex justify-center gap-1">
            {[0, 1, 2].map(index => (
              <span key={index} className={`h-1.5 rounded-full ${monthIndex === index ? "w-3.5 bg-pink-500" : "w-1.5 bg-pink-200"}`} />
            ))}
          </div>
        </div>
        <button
          type="button"
          aria-label="Bulan berikutnya"
          disabled={monthIndex >= 2}
          onClick={() => setActiveMonth(new Date(year, month + 1, 1))}
          className={NAV_STYLE}
        >
          ›
        </button>
      </div>

      <p className="mx-auto mb-3 flex w-fit items-center rounded-full bg-pink-50 px-2.5 py-1 text-[10px] font-medium text-zinc-700">
        <span aria-hidden="true" className={`mr-1.5 size-1.5 rounded-full ${syncFailed ? "bg-amber-500" : "bg-emerald-500"}`} />
        {syncFailed ? "Pembaruan tertunda" : "Diperbarui otomatis"}
        {lastUpdatedAt && <UpdateAge timestamp={lastUpdatedAt} />}
      </p>

      <ul aria-label="Keterangan kalender" className="grid grid-cols-3 gap-1 text-[10px] min-[380px]:flex min-[380px]:justify-between min-[380px]:gap-0.5 min-[380px]:text-[9.5px] min-[420px]:text-[10px] font-medium [&>li]:whitespace-nowrap [&>li]:flex [&>li]:items-center [&>li]:justify-center [&>li]:gap-0.5 [&>li]:rounded-full [&>li]:px-0.5 min-[380px]:[&>li]:px-1 [&>li]:py-1">
        <li className="bg-emerald-100 text-emerald-800">{ICON_AVAILABLE} Kosong</li>
        <li className="bg-amber-100 text-amber-800">{ICON_LIMITED} Sebagian</li>
        <li className="bg-rose-100 text-rose-800">{ICON_FULL} Penuh</li>
        <li className={`border ${HOLIDAY_STYLE}`}>Libur</li>
        <li className="bg-pink-100 text-pink-800"><PromoRibbon /> Promo</li>
        <li className="text-pink-700 ring-2 ring-pink-500 ring-inset">Hari ini</li>
      </ul>
      <p className="my-3 text-center text-[11px] font-medium text-pink-700">Yang masuk kalender hanya yang sudah DP.</p>

      <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-pink-700">
        {WEEK_DAYS.map((day) => (
          <div key={day}>{day}</div>
        ))}
      </div>

      <div className="booking-days grid auto-rows-[3.5rem] grid-cols-7 gap-1.5">
        {cells.map((cell) => {
          if (!cell.day) {
            return <div key={cell.key} className="rounded-xl bg-pink-50/40" />;
          }

          const dateKey = toDateKey(year, month, cell.day);
          if (dateKey < today) {
            return (
              <button
                key={cell.key}
                type="button"
                disabled
                aria-label={dateKey + " sudah lewat"}
                className="grid cursor-not-allowed place-items-center rounded-xl border border-[#f3e8ed] bg-linear-to-b from-[#fdf9fb] to-[#faf3f7] text-sm font-medium tabular-nums text-[#99818e]"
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
          const hasPromo = !holiday && promoSet.has(dateKey);
          const isToday = dateKey === today;

          return (
            <button
              key={cell.key}
              type="button"
              disabled={holiday}
              aria-current={isToday ? "date" : undefined}
              aria-pressed={isSelected}
              onClick={() => onSelectDate(dateKey)}
              className={`relative flex flex-col items-start justify-center gap-1 rounded-xl border px-1 transition-colors ${hasPromo ? "max-[380px]:pt-3" : ""} ${
                holiday ? HOLIDAY_STYLE + " cursor-not-allowed" : getDayTypeClass(dayType)
              } ${isToday ? "ring-2 ring-pink-500 ring-offset-1" : ""} ${
                isSelected ? "outline-2 -outline-offset-2 outline-pink-700" : ""
              }`}
            >
              {hasPromo && (
                <span className="promo-marker absolute -top-px right-0.5">
                  <PromoRibbon />
                  <span className="sr-only">Promo</span>
                </span>
              )}
              <span className="text-sm font-semibold leading-none">{cell.day}</span>
              {holiday ? (
                <span className="self-center text-[9px] leading-4 font-semibold">Libur</span>
              ) : (
                <span className="text-xs">{getDayTypeIcon(dayType)}</span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
