"use client";

import { expiredThrough, nextJakartaMidnight } from "@/lib/override-expiry";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CAMERAS, type CameraName, type CameraStatus, type CalendarDayStatus, type ManualOverrides } from "@/lib/cameras";
import AnnouncementEditor from "@/components/AnnouncementEditor";
import { cloneDefaultPricelistRows, type PricelistRow } from "@/lib/pricelist-data";
import CarouselEditor from "@/components/CarouselEditor";
import PopupBannerEditor from "@/components/PopupBannerEditor";
import PromoEditor from "@/components/PromoEditor";

type CameraBookings = Record<string, CalendarDayStatus>;

type BookingResponse = {
  cameraBookings?: CameraBookings;
  lastUpdatedAt?: string;
  error?: string;
};

type SessionResponse = {
  authenticated?: boolean;
};

type OverridesResponse = {
  overrides?: ManualOverrides;
  error?: string;
};

type OverrideDraft = CameraStatus & {
  isHoliday: boolean;
};

type PricelistResponse = {
  rows?: PricelistRow[];
  lastUpdatedAt?: string | null;
  source?: string;
  error?: string;
};

const BOOKINGS_STORAGE_KEY = "booking_cache_v1";
const BOOKINGS_UPDATED_AT_KEY = "booking_cache_updated_at_v1";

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

function cameraLabel(camera: CameraName): string {
  if (camera === "nikon") return "Nikon";
  if (camera === "casio") return "Casio";
  return "Kodak";
}

function getDayType(status?: CameraStatus & { isHoliday?: boolean }): "empty" | "partial" | "full" | "holiday" {
  if (!status) return "empty";
  if (status.isHoliday) return "holiday";
  const bookedCount = CAMERAS.filter((camera) => status[camera]).length;
  if (bookedCount === 0) return "empty";
  if (bookedCount === CAMERAS.length) return "full";
  return "partial";
}

function getDayTypeClass(type: "empty" | "partial" | "full" | "holiday"): string {
  if (type === "empty") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (type === "partial") return "border-amber-200 bg-amber-50 text-amber-700";
  if (type === "full") return "border-rose-200 bg-rose-50 text-rose-700";
  return "border-zinc-300 bg-zinc-100 text-zinc-500";
}

function getDayTypeIcon(type: "empty" | "partial" | "full" | "holiday"): string {
  if (type === "empty") return "✅";
  if (type === "partial") return "⏳";
  return "⛔";
}

function emptyStatus(): CameraStatus {
  return { nikon: false, casio: false, kodak: false };
}

function mergeOverrides(
  baseBookings: CameraBookings,
  overrides: ManualOverrides
): CameraBookings {
  const merged: CameraBookings = {};

  for (const [dateKey, status] of Object.entries(baseBookings)) {
    merged[dateKey] = { ...status, isHoliday: Boolean(status.isHoliday) };
  }

  for (const [dateKey, status] of Object.entries(overrides)) {
    if (!merged[dateKey]) merged[dateKey] = { ...emptyStatus(), isHoliday: false };
    merged[dateKey].isHoliday = Boolean(status.isHoliday);
    for (const camera of CAMERAS) {
      const overrideValue = status[camera];
      if (typeof overrideValue === "boolean") {
        merged[dateKey][camera] = overrideValue;
      }
    }
    if (status.isHoliday) {
      merged[dateKey].nikon = false;
      merged[dateKey].casio = false;
      merged[dateKey].kodak = false;
    }
  }

  return merged;
}

async function safeJson<T>(response: Response): Promise<T | null> {
  const raw = await response.text();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export default function AdminPage() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminView, setAdminView] = useState<"override" | "pricelist" | "promo" | "announcement" | "popup-banner" | "carousel">("override");
  const [navOpen, setNavOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [cameraBookings, setCameraBookings] = useState<CameraBookings>(() => {
    if (typeof window === "undefined") return {};
    try {
      const cachedRaw = localStorage.getItem(BOOKINGS_STORAGE_KEY);
      if (!cachedRaw) return {};
      const parsed = JSON.parse(cachedRaw) as BookingResponse["cameraBookings"];
      if (!parsed || typeof parsed !== "object") return {};
      return parsed;
    } catch {
      return {};
    }
  });
  const [manualOverrides, setManualOverrides] = useState<ManualOverrides>({});
  const [pricelistRows, setPricelistRows] = useState<PricelistRow[]>(cloneDefaultPricelistRows());
  const [loadingData, setLoadingData] = useState(false);
  const [refreshingSheet, setRefreshingSheet] = useState(false);
  const [savingPricelist, setSavingPricelist] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pricelistMessage, setPricelistMessage] = useState<string | null>(null);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<OverrideDraft>({ ...emptyStatus(), isHoliday: false });
  const [activeMonth, setActiveMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [cutoff, setCutoff] = useState(() => expiredThrough());

  useEffect(() => {
    if (!authenticated) return;
    const checkDay = () => {
      const next = expiredThrough();
      if (next === cutoff) return;
      setCutoff(next);
      setManualOverrides(current => Object.fromEntries(
        Object.entries(current).filter(([date]) => date > next)
      ));
      setSelectedDateKey(date => date && date <= next ? null : date);
      // Trigger server cleanup even if this tab stays open overnight.
      void fetch("/api/admin/overrides", { cache: "no-store" }).catch(() => {});
    };
    const timer = window.setTimeout(checkDay, cutoff === expiredThrough()
      ? nextJakartaMidnight() - Date.now() + 50 : 0);
    document.addEventListener("visibilitychange", checkDay);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", checkDay);
    };
  }, [authenticated, cutoff]);

  const year = activeMonth.getFullYear();
  const month = activeMonth.getMonth();
  const currentMonthStart = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }, []);
  const maxMonthStart = useMemo(
    () => new Date(currentMonthStart.getFullYear(), currentMonthStart.getMonth() + 4, 1),
    [currentMonthStart]
  );
  const canGoPrev = activeMonth.getTime() > currentMonthStart.getTime();
  const canGoNext = activeMonth.getTime() < maxMonthStart.getTime();
  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("id-ID", {
        month: "long",
        year: "numeric",
      }).format(activeMonth),
    [activeMonth]
  );
  const cells = useMemo(() => buildCalendarDays(year, month), [year, month]);
  const mergedBookings = useMemo(
    () => mergeOverrides(cameraBookings, manualOverrides),
    [cameraBookings, manualOverrides]
  );
  const selectedMerged = selectedDateKey ? mergedBookings[selectedDateKey] : undefined;
  const selectedOverride = selectedDateKey ? manualOverrides[selectedDateKey] : undefined;

  function emptyDraftStatus(): OverrideDraft {
    return { ...emptyStatus(), isHoliday: false };
  }

  function setDraftFromStatus(status?: CalendarDayStatus | null) {
    setDraftStatus({
      nikon: Boolean(status?.nikon),
      casio: Boolean(status?.casio),
      kodak: Boolean(status?.kodak),
      isHoliday: Boolean(status?.isHoliday),
    });
  }

  const loadAdminData = useCallback(async (options?: { forceSheetRefresh?: boolean }) => {
    setLoadingData(true);
    try {
      const bookingsUrl = options?.forceSheetRefresh
        ? "/api/bookings?refresh=1&nocooldown=1"
        : "/api/bookings";
      const bookingsResponse = await fetch(bookingsUrl, { cache: "no-store" });
      const bookingsJson = await safeJson<BookingResponse>(bookingsResponse);
      if (!bookingsResponse.ok) {
        throw new Error(bookingsJson?.error || "Gagal memuat booking.");
      }

      setCameraBookings(bookingsJson?.cameraBookings || {});
      try {
        localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(bookingsJson?.cameraBookings || {}));
        localStorage.setItem(BOOKINGS_UPDATED_AT_KEY, bookingsJson?.lastUpdatedAt || new Date().toISOString());
      } catch {
        // ignore storage errors
      }

      const overridesResponse = await fetch("/api/admin/overrides", { cache: "no-store" });
      const overridesJson = await safeJson<OverridesResponse>(overridesResponse);
      if (!overridesResponse.ok) {
        throw new Error(overridesJson?.error || "Gagal memuat override manual.");
      }

      const nextOverrides = overridesJson?.overrides || {};
      setManualOverrides(nextOverrides);

      const pricelistResponse = await fetch("/api/admin/pricelist", { cache: "no-store" });
      const pricelistJson = await safeJson<PricelistResponse>(pricelistResponse);
      if (!pricelistResponse.ok) {
        throw new Error(pricelistJson?.error || "Gagal memuat pricelist.");
      }

      setPricelistRows(pricelistJson?.rows?.length ? pricelistJson.rows : cloneDefaultPricelistRows());
      setMessage(null);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal memuat data admin.");
      throw error;
    } finally {
      setLoadingData(false);
    }
  }, []);

  async function forceRefreshFromSheet() {
    setRefreshingSheet(true);
    setMessage(null);
    try {
      await loadAdminData({ forceSheetRefresh: true });
      setMessage("Data berhasil diambil ulang dari Google Sheet.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal mengambil ulang data Google Sheet.");
    } finally {
      setRefreshingSheet(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const response = await fetch("/api/admin/session", { cache: "no-store" });
        const json = await safeJson<SessionResponse>(response);
        if (!active) return;
        const ok = Boolean(json?.authenticated);
        setAuthenticated(ok);
        if (ok) {
          try {
            await loadAdminData();
          } catch {
            // handled via message state
          }
        }
      } catch {
        if (active) setAuthenticated(false);
      } finally {
        if (active) setCheckingSession(false);
      }
    }

    checkSession();

    return () => {
      active = false;
    };
  }, [loadAdminData]);

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoggingIn(true);
    setLoginError(null);

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const json = await safeJson<{ error?: string }>(response);
      if (!response.ok) throw new Error(json?.error || "Login gagal.");

      setAuthenticated(true);
      try {
        await loadAdminData();
      } catch (error) {
        setLoginError(error instanceof Error ? error.message : "Berhasil login, tapi data admin gagal dimuat.");
      }
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "Login gagal.");
    } finally {
      setIsLoggingIn(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setAuthenticated(false);
    setCameraBookings({});
    setManualOverrides({});
    setSelectedDateKey(null);
    setMessage(null);
  }

  function switchAdminView(view: "override" | "pricelist" | "promo" | "announcement" | "popup-banner" | "carousel") {
    setAdminView(view);
    setNavOpen(false);
  }

  async function saveOverride() {
    if (!selectedDateKey) return;
    setSaving(true);
    setMessage(null);

    try {
      const response = await fetch("/api/admin/overrides", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dateKey: selectedDateKey, status: draftStatus }),
      });
      const json = await safeJson<{ error?: string; overrides?: ManualOverrides }>(response);
      if (!response.ok) throw new Error(json?.error || "Gagal menyimpan override.");

      try {
        await loadAdminData();
      } catch {
        // handled via message state
      }
      setMessage("Status berhasil disimpan.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal menyimpan override.");
    } finally {
      setSaving(false);
    }
  }

  async function clearOverride() {
    if (!selectedDateKey) return;
    setSaving(true);
    setMessage(null);

    try {
      const response = await fetch("/api/admin/overrides", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dateKey: selectedDateKey, remove: true }),
      });
      const json = await safeJson<{ error?: string; overrides?: ManualOverrides }>(response);
      if (!response.ok) throw new Error(json?.error || "Gagal menghapus override.");

      try {
        await loadAdminData();
      } catch {
        // handled via message state
      }
      setMessage("Override manual dihapus.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal menghapus override.");
    } finally {
      setSaving(false);
    }
  }

  async function savePricelist() {
    setSavingPricelist(true);
    setPricelistMessage(null);

    try {
      const response = await fetch("/api/admin/pricelist", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: pricelistRows }),
      });
      const json = await safeJson<{ error?: string; rows?: PricelistRow[] }>(response);
      if (!response.ok) throw new Error(json?.error || "Gagal menyimpan pricelist.");

      setPricelistRows(json?.rows?.length ? json.rows : pricelistRows);
      setPricelistMessage("Pricelist berhasil disimpan.");
    } catch (error) {
      setPricelistMessage(error instanceof Error ? error.message : "Gagal menyimpan pricelist.");
    } finally {
      setSavingPricelist(false);
    }
  }

  function updatePricelistRow(index: number, field: "duration" | "price", value: string) {
    setPricelistRows((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index
          ? {
              ...row,
              [field]: value,
            }
          : row
      )
    );
  }

  function resetPricelist() {
    setPricelistRows(cloneDefaultPricelistRows());
    setPricelistMessage("Pricelist dikembalikan ke default.");
  }

  if (checkingSession) {
    return (
      <main className="min-h-screen bg-[url('/image/bg.png')] bg-cover bg-center px-4 py-8">
        <div className="mx-auto max-w-md rounded-3xl border border-pink-100 bg-white/90 p-6 text-center shadow-xl backdrop-blur">
          <p className="text-sm font-semibold text-pink-700">Memeriksa akses admin...</p>
        </div>
      </main>
    );
  }

  if (!authenticated) {
    return (
      <main className="min-h-screen bg-[url('/image/bg.png')] bg-cover bg-center px-4 py-8">
        <div className="mx-auto max-w-md rounded-3xl border border-pink-100 bg-white/92 p-6 shadow-xl backdrop-blur">
          <div className="mb-5 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-pink-500">Admin Access</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-[0.08em] text-zinc-800">MEGAPIXELV</h1>
            <p className="mt-2 text-sm text-zinc-500">Masuk untuk mengatur status kamera kalender.</p>
          </div>

          <form className="space-y-3" onSubmit={handleLogin}>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600">Username</label>
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="w-full rounded-2xl border border-pink-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-pink-400"
                autoComplete="username"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600">Password</label>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-2xl border border-pink-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-pink-400"
                autoComplete="current-password"
              />
            </div>
            {loginError && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{loginError}</p>}
            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full rounded-2xl bg-gradient-to-r from-[#FF8FB1] to-[#F76C9C] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-pink-200 transition hover:scale-[1.01] disabled:opacity-60"
            >
              {isLoggingIn ? "Masuk..." : "Masuk"}
            </button>
          </form>
        </div>
      </main>
    );
  }

  const overrideDates = Object.keys(manualOverrides).sort();

  return (
    <main className="relative min-h-screen bg-[url('/image/bg.png')] bg-cover bg-center pb-24 lg:h-screen lg:overflow-hidden lg:pb-0">
      <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
        <div className="absolute left-2 top-2 h-14 w-14 rounded-full bg-pink-300/40 blur-xl sm:left-4 sm:top-4 sm:h-20 sm:w-20" />
        <div className="absolute right-2 top-2 h-12 w-12 rounded-full bg-rose-300/35 blur-xl sm:right-4 sm:top-4 sm:h-16 sm:w-16" />
      </div>

      <header className="sticky top-0 z-20 border-b border-pink-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex min-h-20 w-full max-w-[1720px] items-center justify-between gap-3 px-4 py-2 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                type="button"
                onClick={() => setNavOpen((value) => !value)}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-pink-200 bg-white text-pink-700 shadow-sm"
                aria-label="Buka navigasi admin"
              >
                <span className="flex flex-col gap-[3px]">
                  <span className="h-0.5 w-4 rounded-full bg-pink-600" />
                  <span className="h-0.5 w-4 rounded-full bg-pink-600" />
                  <span className="h-0.5 w-4 rounded-full bg-pink-600" />
                </span>
              </button>

              {navOpen ? (
                <div className="absolute left-0 top-[calc(100%+8px)] z-30 max-h-[calc(100dvh-90px)] w-44 overflow-y-auto rounded-2xl border border-pink-100 bg-white shadow-xl">
                  <button
                    type="button"
                    onClick={() => switchAdminView("override")}
                    className={`block w-full px-4 py-3 text-left text-sm transition ${
                      adminView === "override" ? "bg-pink-50 text-pink-700" : "text-zinc-700 hover:bg-pink-50"
                    }`}
                  >
                    Override
                  </button>
                  <button
                    type="button"
                    onClick={() => switchAdminView("pricelist")}
                    className={`block w-full px-4 py-3 text-left text-sm transition ${
                      adminView === "pricelist" ? "bg-pink-50 text-pink-700" : "text-zinc-700 hover:bg-pink-50"
                    }`}
                  >
                    Pricelist
                  </button>
                  <button
                    type="button"
                    onClick={() => switchAdminView("promo")}
                    className={`block w-full px-4 py-3 text-left text-sm transition ${
                      adminView === "promo" ? "bg-pink-50 text-pink-700" : "text-zinc-700 hover:bg-pink-50"
                    }`}
                  >
                    Promo
                  </button>
                  <button
                    type="button"
                    onClick={() => switchAdminView("announcement")}
                    className={`block w-full px-4 py-3 text-left text-sm transition ${
                      adminView === "announcement" ? "bg-pink-50 text-pink-700" : "text-zinc-700 hover:bg-pink-50"
                    }`}
                  >
                    Announcement
                  </button>
                  <button
                    type="button"
                    onClick={() => switchAdminView("popup-banner")}
                    className={`block w-full px-4 py-3 text-left text-sm transition ${
                      adminView === "popup-banner" ? "bg-pink-50 text-pink-700" : "text-zinc-700 hover:bg-pink-50"
                    }`}
                  >
                    Popup Banner
                  </button>
                  <button
                    type="button"
                    onClick={() => switchAdminView("carousel")}
                    className={`block w-full px-4 py-3 text-left text-sm transition ${
                      adminView === "carousel" ? "bg-pink-50 text-pink-700" : "text-zinc-700 hover:bg-pink-50"
                    }`}
                  >
                    Banner Kalender
                  </button>
                </div>
              ) : null}
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-pink-500">Admin</p>
              <h1 className="text-xl font-semibold tracking-[0.08em] text-zinc-800 sm:text-3xl">MEGAPIXELV</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/" className="rounded-xl border border-pink-200 bg-white px-3 py-2 text-xs font-medium text-pink-700">
              Home
            </Link>
            <button type="button" onClick={handleLogout} className="rounded-xl bg-pink-600 px-3 py-2 text-xs font-medium text-white">
              Logout
            </button>
          </div>
        </div>
      </header>

      <div
        className={`mx-auto grid w-full max-w-[1720px] grid-cols-1 gap-4 p-3 sm:p-6 lg:h-[calc(100vh-80px)] lg:grid-cols-[1.15fr_0.95fr] lg:overflow-hidden ${
          adminView === "promo" || adminView === "announcement" || adminView === "popup-banner" || adminView === "carousel" ? "hidden" : ""
        }`}
      >
        <section className={`relative rounded-[24px] border border-pink-100 bg-white p-3 shadow-[0_8px_24px_rgba(247,108,156,0.08)] sm:p-5 ${adminView === "override" ? "" : "hidden"}`}>
          <div className="mb-4 flex items-center justify-between gap-2">
            {canGoPrev ? (
              <button
                type="button"
                onClick={() => setActiveMonth(new Date(year, month - 1, 1))}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-pink-200 bg-white text-base font-bold leading-none text-zinc-700"
              >
                ‹
              </button>
            ) : (
              <div />
            )}
            <h2 className="flex-1 text-center text-base font-semibold text-zinc-800 sm:text-2xl">Kalender Booking {monthLabel}</h2>
            {canGoNext ? (
              <button
                type="button"
                onClick={() => setActiveMonth(new Date(year, month + 1, 1))}
                aria-label="Bulan berikutnya"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-pink-200 bg-white text-base font-bold leading-none text-pink-600"
              >
                ›
              </button>
            ) : (
              <div className="h-10 w-10" aria-hidden="true" />
            )}
          </div>

          <div className="mb-3 flex items-center gap-1 whitespace-nowrap text-[10px] sm:flex-wrap sm:gap-2 sm:text-sm">
            <span className="font-semibold text-zinc-700">Status:</span>
            <span className="rounded-lg bg-emerald-100 px-1.5 py-0.5 text-emerald-700 sm:px-3 sm:py-1">✅ Available</span>
            <span className="rounded-lg bg-amber-100 px-1.5 py-0.5 text-amber-700 sm:px-3 sm:py-1">⏳ Limited Availability</span>
            <span className="rounded-lg bg-rose-100 px-1.5 py-0.5 text-rose-700 sm:px-3 sm:py-1">⛔ Fully Booked</span>
          </div>

          <div className="mb-4 rounded-xl border border-pink-100 bg-pink-50/40 px-3 py-2 text-xs text-zinc-700 sm:text-sm">
            <p>
              <span className="font-semibold text-emerald-700">Available</span> - Semua slot masih kosong.
            </p>
            <p>
              <span className="font-semibold text-amber-700">Limited Availability</span> - Sudah ada booking, tetapi masih ada slot yang tersedia.
            </p>
            <p>
              <span className="font-semibold text-rose-700">Fully Booked</span> - Semua slot sudah terisi.
            </p>
          </div>

          <div className="mb-2 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-pink-700 sm:gap-2 sm:text-sm">
            {["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"].map((day) => (
              <div key={day}>{day}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {cells.map((cell) => {
              if (!cell.day) {
                return <div key={cell.key} className="h-[4.6rem] rounded-lg bg-zinc-50 sm:h-20 sm:rounded-xl" />;
              }

              const dateKey = toDateKey(year, month, cell.day);
              const dayStatus = mergedBookings[dateKey];
              const dayType = dayStatus?.isHoliday ? "holiday" : getDayType(dayStatus);
              const isSelected = selectedDateKey === dateKey;
              const isHoliday = Boolean(dayStatus?.isHoliday);

              return (
                <button
                  key={cell.key}
                  type="button"
                  disabled={dateKey <= cutoff}
                  title={dateKey <= cutoff ? "Masa override sudah berakhir" : undefined}
                  onClick={() => {
                    setSelectedDateKey(dateKey);
                    setDraftFromStatus(dayStatus);
                  }}
                  className={`relative h-[4.6rem] disabled:cursor-not-allowed disabled:opacity-50 overflow-hidden rounded-lg border p-1.5 text-left transition duration-200 sm:h-20 sm:rounded-xl sm:p-2 ${
                    isHoliday
                      ? "border-zinc-300 bg-zinc-100 text-zinc-400"
                      : getDayTypeClass(dayType as "empty" | "partial" | "full")
                  } ${isSelected ? "ring-2 ring-pink-400" : ""}`}
                >
                  <div className={`text-base font-semibold leading-none sm:text-2xl ${isHoliday ? "text-zinc-400" : ""}`}>{cell.day}</div>
                  <div className={`mt-1 text-base leading-tight font-medium sm:text-sm ${isHoliday ? "text-zinc-400" : ""}`}>
                    {isHoliday ? "LIBUR" : getDayTypeIcon(dayType as "empty" | "partial" | "full")}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={forceRefreshFromSheet}
              disabled={loadingData || saving || refreshingSheet}
              className="rounded-xl border border-pink-200 bg-white px-3 py-2 text-xs font-medium text-pink-700 disabled:opacity-60"
            >
              {refreshingSheet ? "Mengambil..." : "Ambil ulang Google Sheet"}
            </button>
          </div>

          {loadingData && (
            <p className="mt-3 rounded-xl border border-pink-200 bg-pink-50 px-3 py-2 text-sm text-pink-700">Memuat data...</p>
          )}
        </section>

        <section className={`flex min-h-0 flex-col rounded-[24px] border border-pink-100 bg-white p-3 shadow-[0_8px_24px_rgba(247,108,156,0.08)] sm:p-5 ${adminView === "override" ? "" : "hidden"}`}>
          <div className="mb-3 flex items-center justify-between text-pink-600">
            <div className="flex items-center gap-2">
              <span className="text-xl">🛠️</span>
              <h2 className="text-lg font-semibold sm:text-2xl">Manual Status</h2>
            </div>
            <span className="text-pink-300">♡</span>
          </div>

          <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-pink-100 bg-pink-50/30 p-3 sm:p-4">
            {!selectedDateKey ? (
              <p className="text-sm text-zinc-600">Pilih tanggal di kalender untuk mengubah status kamera.</p>
            ) : (
              <>
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-pink-500">Tanggal dipilih</p>
                    <h3 className="text-lg font-semibold text-zinc-800">{selectedDateKey}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftStatus(emptyDraftStatus());
                      setSelectedDateKey(null);
                    }}
                    className="rounded-xl border border-pink-200 bg-white px-3 py-2 text-xs text-pink-700"
                  >
                    Tutup
                  </button>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setDraftStatus((prev) => ({ ...prev, isHoliday: true }))}
                    className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm transition ${
                      draftStatus.isHoliday
                        ? "border-zinc-300 bg-zinc-100 text-zinc-600"
                        : "border-zinc-200 bg-white text-zinc-700"
                    }`}
                  >
                    <span className="font-medium">Libur</span>
                    <span>{draftStatus.isHoliday ? "Aktif" : "Set sebagai libur"}</span>
                  </button>

                  <div className={draftStatus.isHoliday ? "space-y-2 opacity-70" : "space-y-2"}>
                    {CAMERAS.map((camera) => {
                      const active = draftStatus[camera];
                      return (
                        <button
                          key={camera}
                          type="button"
                          onClick={() =>
                            setDraftStatus((prev) => ({
                              ...prev,
                              [camera]: !prev[camera],
                              isHoliday: false,
                            }))
                          }
                          className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm transition ${
                            active ? "border-rose-200 bg-rose-50 text-rose-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          <span className="font-medium">{cameraLabel(camera)}</span>
                          <span>{active ? "Booked" : "Available"}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setDraftStatus({ nikon: true, casio: true, kodak: true, isHoliday: false })}
                    className="rounded-xl bg-rose-500 px-3 py-2 text-xs font-medium text-white"
                  >
                    Semua Booked
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftStatus({ nikon: false, casio: false, kodak: false, isHoliday: false })}
                    className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-medium text-white"
                  >
                    Semua Available
                  </button>
                  <button
                    type="button"
                    onClick={clearOverride}
                    disabled={saving || !selectedOverride}
                    className="rounded-xl border border-pink-200 bg-white px-3 py-2 text-xs font-medium text-pink-700 disabled:opacity-60"
                  >
                    Hapus override
                  </button>
                </div>

                <button
                  type="button"
                  onClick={saveOverride}
                  disabled={saving}
                  className="mt-4 w-full rounded-2xl bg-gradient-to-r from-[#FF8FB1] to-[#F76C9C] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-pink-200 disabled:opacity-60"
                >
                  {saving ? "Menyimpan..." : "Simpan status"}
                </button>

                {message && <p className="mt-3 rounded-xl bg-pink-50 px-3 py-2 text-sm text-pink-700">{message}</p>}

                <div className="mt-5 rounded-2xl border border-pink-100 bg-white/80 p-3 text-xs text-zinc-600">
                  <p className="font-semibold text-zinc-700">Status saat ini</p>
                  <p className="mt-1">
                    Merged: {selectedMerged ? (selectedMerged.isHoliday ? "Libur" : "Ada") : "Kosong"}
                  </p>
                  <p className="mt-1">
                    Override manual: {selectedOverride ? (selectedOverride.isHoliday ? "Libur" : "Ada") : "Tidak ada"}
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="mt-3 rounded-2xl border border-pink-100 bg-pink-50/30 p-3 text-xs text-zinc-600">
            <p className="font-semibold text-zinc-700">Override aktif</p>
            <p className="mt-1">Override otomatis dihapus pada H+3 pukul 00.00 WIB.</p>
            <p className="mt-1">{overrideDates.length ? overrideDates.join(", ") : "-"}</p>
          </div>
        </section>

        <section className={`flex min-h-0 flex-col rounded-[24px] border border-pink-100 bg-white p-2 shadow-[0_8px_24px_rgba(247,108,156,0.08)] sm:p-5 ${adminView === "pricelist" ? "lg:col-span-2 lg:mx-auto lg:w-full lg:max-w-3xl" : "hidden"}`}>
          <div className="mb-2 flex items-center justify-between text-pink-600 sm:mb-3">
            <div className="flex items-center gap-2">
              <span className="text-lg sm:text-xl">💸</span>
              <h2 className="text-base font-semibold sm:text-2xl">Pricelist Editor</h2>
            </div>
            <span className="text-sm text-pink-300 sm:text-base">❗</span>
          </div>

          <div className="min-h-0 flex-1 overflow-hidden rounded-2xl border border-pink-100 bg-pink-50/30 p-2 sm:p-4">
            <div className="overflow-hidden rounded-2xl border border-[#F9D4E4] bg-white">
              <div className="grid grid-cols-[1.25fr_1fr] bg-gradient-to-r from-pink-100 to-[#FFF0F7] px-2 py-2 text-[11px] font-semibold text-pink-700 sm:px-3 sm:py-3 sm:text-sm">
                <div>Durasi</div>
                <div className="text-right">Harga Sewa</div>
              </div>

              <div className="divide-y divide-pink-100">
                {pricelistRows.map((row, index) => (
                  <div key={row.id} className="grid grid-cols-[1.25fr_1fr] gap-1 px-2 py-1.5 sm:gap-2 sm:px-3 sm:py-2">
                    <input
                      value={row.duration}
                      onChange={(event) => updatePricelistRow(index, "duration", event.target.value)}
                      className="rounded-xl border border-pink-200 bg-white px-2 py-1.5 text-[11px] text-[#333333] outline-none transition focus:border-pink-400 sm:px-3 sm:py-2 sm:text-sm"
                    />
                    <input
                      value={row.price}
                      onChange={(event) => updatePricelistRow(index, "price", event.target.value)}
                      className="rounded-xl border border-pink-200 bg-white px-2 py-1.5 text-right text-[11px] font-semibold text-[#F64F8B] outline-none transition focus:border-pink-400 sm:px-3 sm:py-2 sm:text-sm"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-2 flex flex-wrap gap-2 sm:mt-4">
              <button
                type="button"
                onClick={resetPricelist}
                className="rounded-xl border border-pink-200 bg-white px-2 py-1.5 text-[11px] font-medium text-pink-700 sm:px-3 sm:py-2 sm:text-xs"
              >
                Reset default
              </button>
              <button
                type="button"
                onClick={savePricelist}
                disabled={savingPricelist}
                className="rounded-xl bg-gradient-to-r from-[#FF8FB1] to-[#F76C9C] px-2 py-1.5 text-[11px] font-medium text-white disabled:opacity-60 sm:px-3 sm:py-2 sm:text-xs"
              >
                {savingPricelist ? "Menyimpan..." : "Simpan pricelist"}
              </button>
            </div>

            {pricelistMessage ? <p className="mt-2 rounded-xl bg-pink-50 px-2 py-1.5 text-[11px] text-pink-700 sm:mt-3 sm:px-3 sm:py-2 sm:text-sm">{pricelistMessage}</p> : null}
          </div>
        </section>
      </div>

      {adminView === "promo" ? <PromoEditor /> : null}
      {adminView === "announcement" ? <AnnouncementEditor /> : null}
      {adminView === "carousel" ? <CarouselEditor /> : null}
      {adminView === "popup-banner" ? <PopupBannerEditor /> : null}
    </main>
  );
}
