export const destinations = {
  "photo-gallery": "Lihat Galeri",
  pricelist: "Lihat Harga",
  "cara-book": "Cara Book",
  rules: "Peraturan",
} as const;

export const networks = ["Instagram", "TikTok", "WhatsApp"] as const;
export type Slide = {
  label: string;
  title: string;
  image: string;
  action: keyof typeof destinations;
};
export type CarouselConfig = {
  slides: Slide[];
  links: Record<typeof networks[number], string>;
};

export const defaultCarousel: CarouselConfig = {
  slides: [
    { label: "Sewa Digicam", title: "Pilih kamera favoritmu", image: "", action: "photo-gallery" },
    { label: "Tarif sewa", title: "Cek harga sewa kamera", image: "", action: "pricelist" },
    { label: "Panduan", title: "Cara pesan kamera", image: "", action: "cara-book" },
  ],
  links: {
    Instagram: "https://www.instagram.com/megapixelv/",
    TikTok: "https://www.tiktok.com/@megapixelv",
    WhatsApp: "https://wa.me/62895401252209",
  },
};

export function validCarousel(value: unknown): value is CarouselConfig {
  const config = value as CarouselConfig;
  const validText = (s: unknown, limit: number) => typeof s === "string" && !!s.trim() && s.length <= limit;
  return Array.isArray(config?.slides) && config.slides.length <= 6 &&
    config.slides.every(s => s && validText(s.title, 42) && validText(s.label, 20) &&
      typeof s.action === "string" && Object.hasOwn(destinations, s.action) &&
      typeof s.image === "string" && (s.image === "" ||
        (s.image.length <= 400000 && /^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(s.image)))) &&
    networks.every(name => {
      const url = config.links?.[name];
      if (url === "#") return true;
      try { return validText(url, 500) && new URL(url).protocol === "https:"; }
      catch { return false; }
    });
}
