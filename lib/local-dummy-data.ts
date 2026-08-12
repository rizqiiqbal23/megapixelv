import type { AnnouncementRecord } from "@/lib/announcement-data";
import {
  normalizePopupBannerInput,
  type PopupBannerInput,
  type PopupBannerRecord,
} from "@/lib/popup-banner-data";

export function isLocalDummyDataEnabled(): boolean {
  if (process.env.NODE_ENV !== "development") return false;
  if (process.env.LOCAL_DUMMY_DATA === "false") return false;
  if (process.env.LOCAL_DUMMY_DATA === "true") return true;
  return !process.env.DATABASE_URL;
}

export const LOCAL_DUMMY_ANNOUNCEMENT: AnnouncementRecord = {
  id: "local_dummy_announcement",
  text: "Ini adalah banner dummy untuk testing lokal. Klik tombol X di pojok kanan atas untuk menutupnya.",
  isActive: true,
  speedSeconds: 15,
  createdAt: "2026-08-11T00:00:00.000Z",
  updatedAt: "2026-08-11T00:00:00.000Z",
};

let localDummyPopupBanner: PopupBannerRecord = {
  id: "local_dummy_popup_banner",
  imageUrls: ["/image/logo1.png", "/image/logo.png"],
  isActive: true,
  createdAt: "2026-08-11T00:00:00.000Z",
  updatedAt: "2026-08-11T00:00:00.000Z",
};

export function getLocalDummyPopupBanner(): PopupBannerRecord {
  return localDummyPopupBanner;
}

export function updateLocalDummyPopupBanner(input: PopupBannerInput): PopupBannerRecord {
  const normalized = normalizePopupBannerInput(input);
  if (!normalized) throw new Error("Data popup banner tidak valid.");

  localDummyPopupBanner = {
    ...localDummyPopupBanner,
    ...normalized,
    updatedAt: new Date().toISOString(),
  };

  return localDummyPopupBanner;
}
