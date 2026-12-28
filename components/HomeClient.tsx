"use client";

import { useRouter } from "next/navigation";
import { Poppins } from "next/font/google";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import BookingCalendar from "@/components/BookingCalendar";
import AnnouncementBar from "@/components/AnnouncementBar";
import CaraBookModal from "@/components/CaraBookModal";
import Header from "@/components/Header";
import PhotoGalleryModal from "@/components/PhotoGalleryModal";
import PricelistModal from "@/components/PricelistModal";
import PopupBannerModal from "@/components/PopupBannerModal";
import RulesModal from "@/components/RulesModal";
import SelectedDateCard from "@/components/SelectedDateCard";
import StickyBookButton from "@/components/StickyBookButton";
import TopTabs from "@/components/TopTabs";
import { type CameraKey } from "@/components/booking-form";
import { type PromoCampaign } from "@/lib/promo-data";
import { type PopupBannerRecord } from "@/lib/popup-banner-data";
import { type CalendarDayStatus } from "@/lib/cameras";

type HomeClientProps = {
  initialCameraBookings: Record<string, CalendarDayStatus>;
  initialLastUpdatedAt: string | null;
};

type PromoResponse = {
  rows?: PromoCampaign[];
  error?: string;
};

type AnnouncementResponse = {
  announcement?: {
    text?: string;
    isActive?: boolean;
    updatedAt?: string;
  } | null;
  error?: string;
};

type PopupBannerResponse = {
  banner?: PopupBannerRecord | null;
  error?: string;
};

type MetaResponse = {
  lastUpdatedAt?: string | null;
};

const BOOKINGS_UPDATED_AT_KEY = "booking_cache_updated_at_v1";
const CAMERAS: CameraKey[] = ["nikon", "casio", "kodak"];

const RULES = [
  "COD maksimal menunggu 20 menit. Jika melebihi batas waktu tersebut, booking dianggap hangus.",
  "Pengembalian kamera maksimal terlambat 30 menit. Jika lebih dari itu, akan dikenakan biaya tambahan sebesar Rp10.000 per jam.",
  "DILARANG KERAS DIGICAM BASAH, BARET, MAUPUN RUSAK. Harap berhati-hati saat menggunakan dan menyimpan kamera. Apabila terjadi kerusakan atau kehilangan, penyewa wajib menanggung seluruh biaya perbaikan atau mengganti dengan kamera yang sama.",
  "JANGAN MENYENTUH LENSA KAMERA, apalagi memaksa lensa untuk masuk.",
  "Dilarang meletakkan kamera di dalam jok motor atau di tempat yang dapat membuat kamera terhimpit oleh barang lain.",
  "Jika digunakan di alam terbuka, pastikan kamera tidak terkena debu, kotoran, maupun air.",
  "Jangan gunakan kamera saat hujan atau dalam kondisi cuaca basah.",
  "Setiap penyewaan sudah termasuk card reader, sehingga file foto dapat dipindahkan sendiri. Jika ingin dibantu memindahkan file, akan dikenakan biaya tambahan sebesar Rp5.000.",
  "Pelunasan wajib dilakukan melalui transfer sebelum pengambilan kamera.",
  "Wajib membawa jaminan berupa KTP, SIM, atau KTM.",
  "Mohon membawa kepala charger.",
];

function dayChanged(prev?: CalendarDayStatus, next?: CalendarDayStatus) {
  if (Boolean(prev?.isHoliday) !== Boolean(next?.isHoliday)) return true;
  return !next?.isHoliday && CAMERAS.some(key => Boolean(prev?.[key]) !== Boolean(next?.[key]));
}

function availabilityChanged(
  before: HomeClientProps["initialCameraBookings"],
  after: HomeClientProps["initialCameraBookings"],
) {
  return [...Object.keys(before), ...Object.keys(after)].some(day => dayChanged(before[day], after[day]));
}

const jakartaDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" });

function todayInJakarta() {
  return jakartaDate.format(new Date());
}

function toReadableDate(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00`);
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function popupBannerKey(banner: PopupBannerRecord): string {
  return `${banner.id}:${banner.updatedAt}`;
}

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export default function HomeClient({
  initialCameraBookings,
  initialLastUpdatedAt,
}: HomeClientProps) {
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();
  const [scheduleNotice, setScheduleNotice] = useState("");
  const dismissedPopupBannerKeyRef = useRef<string | null>(null);

  const scrollPageTo = useCallback((target: "top" | "bottom") => {
    if (typeof window === "undefined") return;
    const viewport = scrollViewportRef.current;
    if (viewport) {
      const top = target === "top" ? 0 : viewport.scrollHeight;
      viewport.scrollTo({ top, behavior: "smooth" });
      return;
    }

    const top = target === "top" ? 0 : document.documentElement.scrollHeight;
    window.scrollTo({ top, behavior: "smooth" });
  }, []);

  const cameraBookings = initialCameraBookings;
  const lastUpdatedAt = initialLastUpdatedAt;

  const [announcementText, setAnnouncementText] = useState<string | null>(null);
  const [popupBanner, setPopupBanner] = useState<PopupBannerRecord | null>(null);
  const [showPopupBanner, setShowPopupBanner] = useState(false);
  const [promoDates, setPromoDates] = useState<string[]>([]);
  const [promoRows, setPromoRows] = useState<PromoCampaign[]>([]);

  const [today, setToday] = useState(todayInJakarta);
  const [activeMonth, setActiveMonth] = useState(() => new Date(today.slice(0, 7) + "-01T00:00:00"));

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState("00:00");
  const [selectedCamera, setSelectedCamera] = useState<CameraKey | null>(null);

  useEffect(() => {
    const updateDay = () => {
      const next = todayInJakarta();
      if (next === today) return;
      setToday(next);
      const first = new Date(next.slice(0, 7) + "-01T00:00:00");
      setActiveMonth(month => month < first ? first : month);
      if (selectedDate && selectedDate < next) {
        setSelectedDate(null);
        setSelectedCamera(null);
        setSelectedTime("00:00");
      }
    };
    const midnight = Date.parse(today + "T00:00:00+07:00") + 86_400_000;
    const timer = window.setTimeout(updateDay, midnight - Date.now() + 50);
    document.addEventListener("visibilitychange", updateDay);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", updateDay);
    };
  }, [today, selectedDate]);

  const [showStickyBook, setShowStickyBook] = useState(false);
  const [showPricelist, setShowPricelist] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showCaraBook, setShowCaraBook] = useState(false);
  const [showPhotoGallery, setShowPhotoGallery] = useState(false);
  const [activeTab, setActiveTab] = useState<"cara-book" | "photo-gallery" | "pricelist" | "rules" | null>(null);

  const loadPromos = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch("/api/promo", { cache: "no-store", signal });
      const json = (await response.json()) as PromoResponse;
      if (!response.ok) throw new Error(json.error || "Gagal memuat promo.");

      const nextPromoDates = (json.rows || [])
        .filter((row) => row.active && row.quotaRemaining > 0)
        .map((row) => row.dateKey);
      setPromoRows(json.rows || []);
      setPromoDates(nextPromoDates);
    } catch {
      // ignore promo loading failure
    }
  }, []);

  const loadAnnouncement = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch("/api/announcement", { cache: "no-store", signal });
      const json = (await response.json()) as AnnouncementResponse;
      if (!response.ok) throw new Error(json.error || "Gagal memuat announcement.");

      const nextAnnouncement = json.announcement;
      const nextAnnouncementText = nextAnnouncement?.isActive && nextAnnouncement.text?.trim() ? nextAnnouncement.text.trim() : null;
      setAnnouncementText(nextAnnouncementText);
    } catch {
      // ignore announcement loading failure
    }
  }, []);

  const loadPopupBanner = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch("/api/popup-banner", { cache: "no-store", signal });
      const json = (await response.json()) as PopupBannerResponse;
      if (!response.ok) throw new Error(json.error || "Gagal memuat popup banner.");

      const nextPopupBanner = json.banner?.isActive && json.banner.imageUrls.length ? json.banner : null;
      setPopupBanner(nextPopupBanner);

      if (!nextPopupBanner) {
        dismissedPopupBannerKeyRef.current = null;
        setShowPopupBanner(false);
        return;
      }

      const nextKey = popupBannerKey(nextPopupBanner);
      if (dismissedPopupBannerKeyRef.current !== nextKey) setShowPopupBanner(true);
    } catch {
      // ignore popup banner loading failure
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadPromos(controller.signal);
    const interval = window.setInterval(() => void loadPromos(), 60 * 1000);
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [loadPromos]);

  useEffect(() => {
    const controller = new AbortController();
    void loadAnnouncement(controller.signal);
    const interval = window.setInterval(() => void loadAnnouncement(), 15 * 1000);
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [loadAnnouncement]);

  useEffect(() => {
    const controller = new AbortController();
    void loadPopupBanner(controller.signal);
    const interval = window.setInterval(() => void loadPopupBanner(), 15 * 1000);
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [loadPopupBanner]);

  const selectedDayStatus = selectedDate ? cameraBookings[selectedDate] : undefined;
  const selectionUnavailable = Boolean(
    selectedDayStatus?.isHoliday || (selectedCamera && selectedDayStatus?.[selectedCamera])
  );
  const previousSchedule = useRef({ lastUpdatedAt, cameraBookings });

  useEffect(() => {
    const previous = previousSchedule.current;
    if (!lastUpdatedAt || previous.lastUpdatedAt === lastUpdatedAt) return;
    previousSchedule.current = { lastUpdatedAt, cameraBookings };
    if (!availabilityChanged(previous.cameraBookings, cameraBookings)) return;
    let message = "Jadwal diperbarui.";
    if (selectedDate && selectedDayStatus && dayChanged(previous.cameraBookings[selectedDate], selectedDayStatus)) {
      const day = new Date(selectedDate + "T00:00:00").toLocaleDateString("id-ID", {
        day: "numeric", month: "short",
      });
      if (selectedDayStatus.isHoliday) message += " " + day + " sekarang libur.";
      else if (CAMERAS.every((key) => selectedDayStatus[key])) message += " " + day + " sekarang penuh.";
      else if (selectedCamera && selectedDayStatus[selectedCamera]) {
        message += " " + selectedCamera.toUpperCase() + " penuh pada " + day + ".";
      }
    }
    const timer = window.setTimeout(() => setScheduleNotice(message), 0);
    return () => window.clearTimeout(timer);
  }, [lastUpdatedAt, cameraBookings, selectedDate, selectedDayStatus, selectedCamera]);

  useEffect(() => {
    if (!scheduleNotice) return;
    const timer = window.setTimeout(() => setScheduleNotice(""), 3500);
    return () => window.clearTimeout(timer);
  }, [scheduleNotice, lastUpdatedAt]);

  useEffect(() => {
    const controller = new AbortController();
    let checking = false;
    const checkForRemoteUpdate = async () => {
      if (checking) return;
      checking = true;
      try {
        const response = await fetch("/api/bookings/meta", {
          cache: "no-store", signal: controller.signal,
        });
        if (!response.ok) return;
        const meta = (await response.json()) as MetaResponse;
        if (meta.lastUpdatedAt && meta.lastUpdatedAt !== lastUpdatedAt) {
          // Fetch fresh server props without remounting the booking form.
          router.refresh();
        }
      } catch {
        // Retry on the next poll.
      } finally {
        checking = false;
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === BOOKINGS_UPDATED_AT_KEY && event.newValue !== lastUpdatedAt) {
        router.refresh();
      }
    };
    window.addEventListener("storage", onStorage);
    const interval = window.setInterval(checkForRemoteUpdate, 5000);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener("storage", onStorage);
    };
  }, [lastUpdatedAt, router]);

  useEffect(() => {
    const onScroll = () => {
      const viewport = scrollViewportRef.current;
      const scrollTop = viewport ? viewport.scrollTop : window.scrollY;
      const shouldShow =
        scrollTop > 200 &&
        Boolean(selectedDate) &&
        Boolean(selectedCamera) &&
        window.innerWidth < 640;
      setShowStickyBook(shouldShow);
    };

    onScroll();
    const viewport = scrollViewportRef.current;
    viewport?.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      viewport?.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [selectedDate, selectedCamera]);

  useEffect(() => {
    const viewport = scrollViewportRef.current;
    if (!viewport) return;

    let startY: number | null = null;
    let startScrollTop = 0;
    let triggerDirection: "top" | "bottom" | null = null;
    let refreshing = false;
    const threshold = 90;

    const onTouchStart = (event: TouchEvent) => {
      if (selectedDate) return;
      if (event.touches.length !== 1) return;
      startY = event.touches[0].clientY;
      startScrollTop = viewport.scrollTop;
      triggerDirection = null;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (startY === null || refreshing || selectedDate) return;
      const currentY = event.touches[0].clientY;
      const deltaY = currentY - startY;
      const maxScrollTop = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
      const isAtTop = startScrollTop <= 2;
      const isAtBottom = startScrollTop >= maxScrollTop - 2;

      if (isAtTop && deltaY > threshold) {
        triggerDirection = "top";
      } else if (isAtBottom && deltaY < -threshold) {
        triggerDirection = "bottom";
      } else {
        triggerDirection = null;
      }
    };

    const onTouchEnd = () => {
      startY = null;
      if (selectedDate) return;
      if (!triggerDirection || refreshing) return;
      refreshing = true;
      setIsGestureRefreshing(true);
      window.location.reload();
    };

    viewport.addEventListener("touchstart", onTouchStart, { passive: true });
    viewport.addEventListener("touchmove", onTouchMove, { passive: true });
    viewport.addEventListener("touchend", onTouchEnd, { passive: true });
    viewport.addEventListener("touchcancel", onTouchEnd, { passive: true });

    return () => {
      viewport.removeEventListener("touchstart", onTouchStart);
      viewport.removeEventListener("touchmove", onTouchMove);
      viewport.removeEventListener("touchend", onTouchEnd);
      viewport.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [selectedDate]);

  const [isGestureRefreshing, setIsGestureRefreshing] = useState(false);

  useEffect(() => {
    const shouldForceLockMobile = typeof window !== "undefined" && window.innerWidth < 640;
    const shouldLockScroll = shouldForceLockMobile || !selectedDate || showCaraBook || showPricelist || showRules;
    const body = document.body;
    const html = document.documentElement;

    if (shouldLockScroll) {
      body.style.overflow = "hidden";
      html.style.overflow = "hidden";
    } else {
      body.style.overflow = "";
      html.style.overflow = "";
    }

    return () => {
      body.style.overflow = "";
      html.style.overflow = "";
    };
  }, [selectedDate, showCaraBook, showPricelist, showRules]);

  const selectedDateHasPromo = Boolean(selectedDate && promoDates.includes(selectedDate));
  const selectedPromo = selectedDate ? promoRows.find((row) => row.dateKey === selectedDate && row.active && row.quotaRemaining > 0) : null;

  const cameraStates = useMemo(() => {
    if (!selectedDate) return [] as Array<{ key: CameraKey; status: "available" | "full" }>;
    if (selectedDayStatus?.isHoliday) return [];
    return CAMERAS.map((camera) => {
      if (selectedDayStatus?.[camera]) {
        return { key: camera, status: "full" as const };
      }

      return { key: camera, status: "available" as const };
    });
  }, [selectedDate, selectedDayStatus]);

  function handleSelectDate(dateKey: string) {
    if (dateKey < todayInJakarta()) return;
    const nextStatus = cameraBookings[dateKey];
    if (nextStatus?.isHoliday) return;
    if (selectedDate === dateKey) {
      handleCloseSelectedDate();
      return;
    }
    setSelectedDate(dateKey);
    setSelectedCamera(null);
    setSelectedTime("00:00");
    requestAnimationFrame(() => scrollPageTo("bottom"));
  }

  function handleCloseSelectedDate() {
    setSelectedDate(null);
    setSelectedCamera(null);
    setSelectedTime("00:00");
    requestAnimationFrame(() => scrollPageTo("top"));
  }

  function openCaraBookModal() {
    setActiveTab("cara-book");
    setShowCaraBook(true);
  }

  function openPhotoGalleryModal() {
    setActiveTab("photo-gallery");
    setShowPhotoGallery(true);
  }

  function openPricelistModal() {
    setActiveTab("pricelist");
    setShowPricelist(true);
  }

  function openRulesModal() {
    setActiveTab("rules");
    setShowRules(true);
  }

  return (
    <main
      className={`${poppins.className} min-h-[100dvh] max-sm:flex max-sm:h-dvh max-sm:flex-col max-sm:[&>header]:shrink-0 overflow-hidden bg-cover bg-center pb-0 lg:min-h-screen lg:overflow-visible lg:pb-40`}
      style={{
        backgroundImage:
          "linear-gradient(rgba(251, 113, 133, 0.2), rgba(251, 113, 133, 0.2)), url('/image/bg.png')",
      }}
    >
      <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
        <div className="absolute left-3 top-16 h-14 w-14 rounded-full bg-pink-200/35 blur-xl animate-[floatSoft_5.5s_ease-in-out_infinite]" />
        <div className="absolute right-3 top-16 h-12 w-12 rounded-full bg-rose-200/35 blur-xl animate-[floatSoft_6s_ease-in-out_infinite_0.8s]" />
        <div className="absolute left-3 bottom-16 h-12 w-12 rounded-full bg-fuchsia-200/30 blur-xl animate-[floatSoft_6.8s_ease-in-out_infinite_0.3s]" />
        <div className="absolute right-3 bottom-16 h-14 w-14 rounded-full bg-pink-100/50 blur-xl animate-[floatSoft_5.8s_ease-in-out_infinite_1.1s]" />
        <span className="absolute left-4 top-28 text-pink-300 animate-[floatSoft_4.6s_ease-in-out_infinite]">✨</span>
        <span className="absolute right-4 top-28 text-pink-300 animate-[floatSoft_5.2s_ease-in-out_infinite_0.6s]">♡</span>
        <span className="absolute left-4 bottom-28 text-pink-300 animate-[floatSoft_5s_ease-in-out_infinite_0.9s]">✿</span>
        <span className="absolute right-4 bottom-28 text-pink-300 animate-[floatSoft_6.2s_ease-in-out_infinite_0.4s]">✦</span>
        <span className="absolute left-4 top-1/2 text-pink-400/80 animate-[floatSpin_7s_ease-in-out_infinite]">📷</span>
        <span className="absolute right-4 top-1/2 text-pink-400/80 animate-[floatSpin_7.5s_ease-in-out_infinite_0.7s]">📷</span>
        <span className="absolute left-4 bottom-8 text-pink-400/80 animate-[floatSoft_6.4s_ease-in-out_infinite_0.5s]">🍒</span>
        <span className="absolute right-4 bottom-8 text-pink-400/80 animate-[floatSoft_6.9s_ease-in-out_infinite_0.2s]">🍒</span>
      </div>

      <Header />
      {scheduleNotice && (
        <div role="status" className="pointer-events-none fixed inset-x-3 top-16 z-[100] mx-auto flex max-w-sm items-center gap-2 rounded-xl bg-[#2a1f25] px-4 py-3 text-sm text-white shadow-lg">
          <span aria-hidden="true">↻</span>{scheduleNotice}
        </div>
      )}

      {announcementText ? (
        <div className="w-full">
          <div className="w-full">
            <AnnouncementBar text={announcementText} />
          </div>
        </div>
      ) : null}

      <div
        ref={scrollViewportRef}
        className="w-full overflow-y-auto overscroll-contain max-sm:min-h-0 max-sm:flex-1 lg:h-auto lg:overflow-visible"
        style={{
          height: announcementText ? "calc(100dvh - 80px)" : "calc(100dvh - 60px)",
        }}
      >
        <div className="mx-auto w-full max-w-[420px] px-3">
          <TopTabs
            active={activeTab === "cara-book" ? "cara-book" : activeTab === "photo-gallery" ? "photo-gallery" : null}
            onOpenCaraBook={openCaraBookModal}
            onOpenPhotoGallery={openPhotoGalleryModal}
          />

          <div className="mt-3 space-y-3">
            <BookingCalendar
              today={today}
              activeMonth={activeMonth}
              setActiveMonth={setActiveMonth}
              cameraBookings={cameraBookings}
              promoDates={promoDates}
              selectedDate={selectedDate}
              onSelectDate={handleSelectDate}
              lastUpdatedAt={lastUpdatedAt}
            />

            {selectedDate && (
              <SelectedDateCard
                selectedDateLabel={toReadableDate(selectedDate)}
                selectedDateRaw={selectedDate}
                selectedTime={selectedTime}
                isPromoDate={selectedDateHasPromo}
                promoDescription={selectedPromo?.notes || null}
                onChangeTime={setSelectedTime}
                onOpenTimePicker={() => scrollPageTo("bottom")}
                onCloseSelectedDate={handleCloseSelectedDate}
                cameraStates={cameraStates}
                selectedCamera={selectedCamera}
                onSelectCamera={setSelectedCamera}
              />
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={openPricelistModal}
                className="rounded-2xl bg-white px-3 py-3 text-sm font-medium text-pink-700 shadow-sm"
              >
                {`Pricelist ${String.fromCodePoint(0x1f4b8)}`}
              </button>
              <button
                type="button"
                onClick={openRulesModal}
                className="rounded-2xl bg-white px-3 py-3 text-sm font-medium text-pink-700 shadow-sm"
              >
                {`Peraturan Booking${String.fromCodePoint(0x2757)}`}
              </button>
            </div>

            {isGestureRefreshing && (
              <p className="text-center text-xs text-zinc-500">
                Menyegarkan halaman...
              </p>
            )}
          </div>
        </div>
      </div>

      <StickyBookButton
        visible={showStickyBook}
        selectedDateLabel={selectedDate ? toReadableDate(selectedDate) : ""}
        selectedDateRaw={selectedDate || ""}
        selectedTime={selectedTime}
        selectedCamera={selectionUnavailable ? null : selectedCamera}
      />

      <PopupBannerModal
        key={popupBanner ? popupBannerKey(popupBanner) : "no-banner"}
        open={showPopupBanner}
        banner={popupBanner}
        onClose={() => {
          dismissedPopupBannerKeyRef.current = popupBanner ? popupBannerKey(popupBanner) : null;
          setShowPopupBanner(false);
        }}
      />

      <CaraBookModal
        open={showCaraBook}
        onClose={() => {
          setShowCaraBook(false);
          setActiveTab(null);
        }}
      />
      <PricelistModal
        open={showPricelist}
        onClose={() => {
          setShowPricelist(false);
          setActiveTab(null);
        }}
      />
      <PhotoGalleryModal
        open={showPhotoGallery}
        onClose={() => {
          setShowPhotoGallery(false);
          setActiveTab(null);
        }}
      />
      <RulesModal
        open={showRules}
        onClose={() => {
          setShowRules(false);
          setActiveTab(null);
        }}
        rules={RULES}
      />
    </main>
  );
}
