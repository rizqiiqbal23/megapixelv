"use client";

import { useEffect, useState } from "react";

import type { PopupBannerRecord } from "@/lib/popup-banner-data";
import { MAX_POPUP_BANNER_IMAGES } from "@/lib/popup-banner-data";

type PopupBannerResponse = {
  banner?: PopupBannerRecord | null;
  error?: string;
};

type PopupBannerDraft = {
  imageUrls: string[];
  isActive: boolean;
};

const EMPTY_DRAFT: PopupBannerDraft = {
  imageUrls: [],
  isActive: false,
};

const MAX_UPLOAD_SIZE_BYTES = 8 * 1024 * 1024;

async function safeJson<T>(response: Response): Promise<T | null> {
  const raw = await response.text();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result || "")));
    reader.addEventListener("error", () => reject(new Error(`Gagal membaca ${file.name}.`)));
    reader.readAsDataURL(file);
  });
}

export default function PopupBannerEditor() {
  const [draft, setDraft] = useState<PopupBannerDraft>(EMPTY_DRAFT);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch("/api/admin/popup-banner", { cache: "no-store", signal: controller.signal });
        const json = await safeJson<PopupBannerResponse>(response);
        if (!response.ok) throw new Error(json?.error || "Gagal memuat popup banner.");

        const current = json?.banner;
        setDraft(current ? { imageUrls: current.imageUrls, isActive: current.isActive } : EMPTY_DRAFT);
      } catch (loadError) {
        if (!controller.signal.aborted) setError(loadError instanceof Error ? loadError.message : "Gagal memuat popup banner.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, []);

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;

    const availableSlots = MAX_POPUP_BANNER_IMAGES - draft.imageUrls.length;
    if (availableSlots <= 0) {
      setError(`Maksimal ${MAX_POPUP_BANNER_IMAGES} gambar.`);
      return;
    }

    setUploading(true);
    setError(null);
    setMessage(null);
    try {
      const selectedFiles = files.slice(0, availableSlots);
      const invalidFile = selectedFiles.find((file) => !file.type.startsWith("image/"));
      if (invalidFile) throw new Error(`${invalidFile.name} bukan file gambar.`);

      const oversizedFile = selectedFiles.find((file) => file.size > MAX_UPLOAD_SIZE_BYTES);
      if (oversizedFile) throw new Error(`${oversizedFile.name} terlalu besar. Maksimal 8 MB per gambar.`);

      const imageUrls = await Promise.all(selectedFiles.map(readFileAsDataUrl));
      setDraft((current) => ({ ...current, imageUrls: [...current.imageUrls, ...imageUrls] }));
      setMessage(`${imageUrls.length} gambar ditambahkan. Klik Save Popup Banner untuk menyimpan.`);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Gagal mengunggah gambar.");
    } finally {
      setUploading(false);
    }
  }

  function removeImage(index: number) {
    setDraft((current) => ({
      ...current,
      imageUrls: current.imageUrls.filter((_, imageIndex) => imageIndex !== index),
    }));
    setMessage(null);
  }

  async function savePopupBanner() {
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch("/api/admin/popup-banner", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const json = await safeJson<PopupBannerResponse>(response);
      if (!response.ok) throw new Error(json?.error || "Gagal menyimpan popup banner.");

      if (json?.banner) setDraft({ imageUrls: json.banner.imageUrls, isActive: json.banner.isActive });
      setMessage("Popup banner berhasil disimpan.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Gagal menyimpan popup banner.");
    } finally {
      setSaving(false);
    }
  }

  const canSave = !draft.isActive || draft.imageUrls.length > 0;

  return (
    <section className="mx-auto flex h-[calc(100dvh-118px)] w-full max-w-[420px] flex-col rounded-[24px] border border-pink-100 bg-white p-2 shadow-[0_8px_24px_rgba(247,108,156,0.08)] sm:max-w-5xl sm:p-5">
      <div className="mb-2 flex items-center justify-between text-pink-600 sm:mb-3">
        <div className="flex items-center gap-2">
          <span className="text-lg sm:text-xl">🖼️</span>
          <h2 className="text-base font-semibold sm:text-2xl">Popup Banner</h2>
        </div>
        <span className="text-sm text-pink-300 sm:text-base">♡</span>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden rounded-2xl border border-pink-100 bg-pink-50/30 p-2 sm:p-4">
        <div className="grid h-full gap-3 overflow-y-auto lg:grid-cols-[1.05fr_0.95fr]">
          <div className="rounded-2xl border border-pink-100 bg-white p-3 sm:p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-pink-500">Gambar popup</p>

            <label className="flex cursor-pointer items-center justify-center rounded-2xl border border-dashed border-pink-300 bg-pink-50 px-4 py-5 text-center text-sm font-semibold text-pink-700 transition hover:bg-pink-100">
              <input type="file" accept="image/*" multiple onChange={handleUpload} className="sr-only" disabled={uploading || draft.imageUrls.length >= MAX_POPUP_BANNER_IMAGES} />
              {uploading ? "Membaca gambar..." : "Upload Images"}
            </label>
            <p className="mt-2 text-xs text-zinc-500">Pilih hingga {MAX_POPUP_BANNER_IMAGES} gambar. Maksimal 8 MB per gambar.</p>

            {draft.imageUrls.length ? (
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {draft.imageUrls.map((imageUrl, index) => (
                  <div key={`${imageUrl}-${index}`} className="relative overflow-hidden rounded-2xl border border-pink-100 bg-pink-50">
                    <img src={imageUrl} alt={`Upload ${index + 1}`} className="aspect-square w-full object-contain" />
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      aria-label={`Hapus gambar ${index + 1}`}
                      className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-pink-700 shadow-sm"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed border-pink-200 bg-pink-50/60 px-3 py-6 text-center text-sm text-zinc-500">Belum ada gambar.</p>
            )}

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setDraft((current) => ({ ...current, isActive: true }))}
                className={`rounded-xl px-4 py-2 text-sm font-medium transition ${draft.isActive ? "bg-gradient-to-r from-[#FF8FB1] to-[#F76C9C] text-white" : "border border-pink-200 bg-white text-pink-700"}`}
              >
                Active
              </button>
              <button
                type="button"
                onClick={() => setDraft((current) => ({ ...current, isActive: false }))}
                className={`rounded-xl px-4 py-2 text-sm font-medium transition ${!draft.isActive ? "bg-gradient-to-r from-[#FF8FB1] to-[#F76C9C] text-white" : "border border-pink-200 bg-white text-pink-700"}`}
              >
                Inactive
              </button>
            </div>

            <button
              type="button"
              onClick={savePopupBanner}
              disabled={saving || !canSave}
              className="mt-4 w-full rounded-2xl bg-gradient-to-r from-[#FF8FB1] to-[#F76C9C] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-pink-200 transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Menyimpan..." : "Save Popup Banner"}
            </button>

            <div className="mt-3 rounded-2xl border border-dashed border-pink-200 bg-pink-50/60 px-3 py-2 text-xs text-zinc-600">
              {draft.isActive
                ? canSave
                  ? "Popup aktif dan hanya menampilkan gambar saat website dibuka."
                  : "Upload minimal satu gambar untuk mengaktifkan popup."
                : "Popup inactive dan tidak ditampilkan di frontend."}
            </div>

            {loading ? <p className="mt-3 text-xs text-zinc-500">Memuat popup banner...</p> : null}
            {message ? <p className="mt-3 rounded-xl bg-pink-50 px-3 py-2 text-sm text-pink-700">{message}</p> : null}
            {error ? <p className="mt-3 rounded-xl border border-pink-200 bg-pink-50 px-3 py-2 text-sm text-pink-700">{error}</p> : null}
          </div>

          <div className="rounded-2xl border border-pink-100 bg-white p-3 sm:p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-pink-500">Live Preview</p>
            <div className="relative max-h-[64dvh] overflow-y-auto rounded-[28px] border border-pink-100 bg-[#FFF1F6] p-2 shadow-lg">
              <span className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white text-pink-700 shadow-sm" aria-hidden="true">
                ×
              </span>
              {draft.imageUrls.length ? (
                <div className="grid gap-2 grid-cols-1">
                  {draft.imageUrls.map((imageUrl, index) => (
                    <img key={`${imageUrl}-${index}`} src={imageUrl} alt={`Preview ${index + 1}`} className="aspect-square w-full rounded-2xl bg-white object-contain" />
                  ))}
                </div>
              ) : (
                <p className="px-3 py-16 text-center text-sm text-zinc-500">Upload gambar untuk melihat preview.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
