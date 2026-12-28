"use client";

import { useEffect, useState } from "react";
import { defaultCarousel, destinations, networks, validCarousel, type CarouselConfig, type Slide } from "@/lib/carousel";
import { BannerFace } from "./HomeCarousel";

const endpoint = "/api/admin/carousel";
const field = "mt-1 w-full rounded-xl border border-pink-200 bg-white p-2 text-sm text-zinc-800";
const control = "rounded-xl bg-pink-50 px-3 py-2 font-medium text-pink-800 disabled:opacity-40";

async function compress(file: File) {
  if (file.size > 8 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error();
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1080 / bitmap.width, 1080 / bitmap.height);
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.86, 0.7, 0.5]) {
    const data = canvas.toDataURL("image/webp", quality);
    if (data.startsWith("data:image/webp;") && data.length <= 400000) return data;
  }
  throw new Error();
}

export default function CarouselEditor() {
  const [config, setConfig] = useState<CarouselConfig | null>(null);
  const [local, setLocal] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { signal: controller.signal, cache: "no-store" })
      .then(r => r.json()).then(data => {
        if (!validCarousel(data.config)) throw new Error();
        setConfig(data.config);
        setLocal(data.local);
      }).catch(() => { if (!controller.signal.aborted) setStatus("Gagal memuat banner. Coba masuk kembali."); });
    return () => controller.abort();
  }, []);

  if (!config) return <p className="m-6 rounded-xl bg-white p-4">{status || "Memuat banner…"}</p>;
  const { slides, links } = config;
  function updateSlides(next: Slide[]) {
    setConfig({ slides: next, links });
    setStatus("");
  }
  function edit(i: number, patch: Partial<Slide>) {
    updateSlides(slides.map((slide, j) => i === j ? { ...slide, ...patch } : slide));
  }

  async function save() {
    if (!validCarousel(config)) return setStatus("Isi semua teks dan gunakan tautan HTTPS atau #.");
    setBusy(true);
    try {
      const result = await fetch(endpoint, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(config),
      });
      if (!result.ok) throw new Error();
      setStatus("Tersimpan. Muat ulang halaman utama untuk melihat perubahan.");
    } catch { setStatus("Belum tersimpan. Periksa koneksi dan sesi admin."); }
    finally { setBusy(false); }
  }

  return (
    <section className="relative overflow-y-auto p-3 text-sm text-zinc-800 lg:h-[calc(100dvh-80px)]">
      <fieldset disabled={busy} className="mx-auto min-w-0 max-w-3xl space-y-4 rounded-3xl bg-white p-4 sm:p-6">
        <h2 className="text-xl font-bold text-pink-800">Banner Kalender</h2>
        <p>Maksimal 6 banner. Hapus semua untuk menyembunyikan carousel. Pilih foto horizontal 5:2 dengan objek di kanan.</p>
        {local && <p className="text-amber-800">Mode lokal. Perubahan hilang saat server dimulai ulang.</p>}
        {slides.map((slide, i) => (
          <div key={i} className="space-y-3 rounded-2xl border border-pink-100 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="mr-auto">Banner {i + 1}</strong>
              <button type="button" className={control} disabled={!i} onClick={() => {
                const next = slides.slice();
                [next[i-1], next[i]] = [next[i], next[i-1]];
                updateSlides(next);
              }}>Naik</button>
              <button type="button" className={control} onClick={() => updateSlides(slides.filter((_, j) => j !== i))}>Hapus</button>
            </div>
            <div className="@container mx-auto max-w-[396px]"><BannerFace slide={slide} /></div>
            <div className="grid gap-2 sm:grid-cols-2">
              <label>Label<input className={field} value={slide.label} maxLength={20} onChange={e => edit(i, { label: e.target.value })} /></label>
              <label>Judul<input className={field} value={slide.title} maxLength={42} onChange={e => edit(i, { title: e.target.value })} /></label>
              <label>Tujuan tombol<select className={field} value={slide.action} onChange={e => edit(i, { action: e.target.value as Slide["action"] })}>
                {Object.entries(destinations).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
              </select></label>
              <label>Foto (JPG, PNG, WebP hingga 8 MB)<input type="file" className={field} accept="image/jpeg,image/png,image/webp" onChange={async e => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setBusy(true);
                try { edit(i, { image: await compress(file) }); }
                catch { setStatus("Foto gagal diproses. Coba file lebih kecil."); }
                finally { setBusy(false); }
              }} /></label>
            </div>
            {slide.image && <button type="button" className={control} onClick={() => edit(i, { image: "" })}>Gunakan foto awal</button>}
          </div>
        ))}
        <button type="button" disabled={slides.length >= 6} className={control} onClick={() => updateSlides([...slides, defaultCarousel.slides[0]])}>+ Tambah banner</button>
        <h3 className="font-semibold">Media sosial</h3>
        {networks.map(name => <label className="block" key={name}>{name}
          <input className={field} value={links[name]} maxLength={500} onChange={e => {
            setConfig({ slides, links: { ...links, [name]: e.target.value } });
            setStatus("");
          }} />
        </label>)}
        <button type="button" className="rounded-xl bg-pink-700 px-5 py-3 font-semibold text-white" onClick={save}>Simpan banner</button>
        <p role="status">{busy ? "Memproses…" : status}</p>
      </fieldset>
    </section>
  );
}
