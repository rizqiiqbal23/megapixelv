export type PopupBannerRecord = {
  id: string;
  imageUrls: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PopupBannerInput = {
  imageUrls: string[];
  isActive: boolean;
};

export const DEFAULT_POPUP_BANNER_ID = "site_popup_banner";
export const MAX_POPUP_BANNER_IMAGES = 8;

function isAllowedImageUrl(value: string): boolean {
  return value.startsWith("/") || /^https?:\/\//i.test(value) || /^data:image\//i.test(value);
}

export function normalizePopupBannerInput(input: unknown): PopupBannerInput | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;

  const candidate = input as Partial<PopupBannerInput> & { active?: boolean; imageUrl?: string };
  const imageUrls = Array.isArray(candidate.imageUrls)
    ? candidate.imageUrls.filter((value): value is string => typeof value === "string").map((value) => value.trim()).filter(Boolean)
    : typeof candidate.imageUrl === "string" && candidate.imageUrl.trim()
      ? [candidate.imageUrl.trim()]
      : [];
  const isActive =
    typeof candidate.isActive === "boolean"
      ? candidate.isActive
      : typeof candidate.active === "boolean"
        ? candidate.active
        : false;

  if (imageUrls.length > MAX_POPUP_BANNER_IMAGES) return null;
  if (isActive && imageUrls.length === 0) return null;
  if (imageUrls.some((imageUrl) => !isAllowedImageUrl(imageUrl))) return null;

  return {
    imageUrls: [...new Set(imageUrls)],
    isActive,
  };
}
