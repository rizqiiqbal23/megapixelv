import { neon } from "@neondatabase/serverless";
import { isLocalDummyDataEnabled } from "./local-dummy-data";
import { defaultCarousel, validCarousel, type CarouselConfig } from "./carousel";

const sql = process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null;
const local = globalThis as typeof globalThis & { localCarousel?: CarouselConfig };
let ready: Promise<void> | undefined;

async function database() {
  if (!sql) throw new Error("DATABASE_URL belum di-set.");
  ready ??= sql`CREATE TABLE IF NOT EXISTS booking_carousel (
    id TEXT PRIMARY KEY, config JSONB NOT NULL
  )`.then(() => undefined).catch(error => { ready = undefined; throw error; });
  await ready;
  return sql;
}

export async function readCarousel(): Promise<CarouselConfig> {
  if (isLocalDummyDataEnabled()) return local.localCarousel ?? defaultCarousel;
  const db = await database();
  const [row] = await db`SELECT config FROM booking_carousel WHERE id = 'home'`;
  return validCarousel(row?.config) ? row.config : defaultCarousel;
}

export async function saveCarousel(config: CarouselConfig) {
  if (isLocalDummyDataEnabled()) {
    local.localCarousel = config;
    return;
  }
  const db = await database();
  await db`INSERT INTO booking_carousel (id, config) VALUES ('home', ${JSON.stringify(config)}::jsonb)
    ON CONFLICT (id) DO UPDATE SET config = EXCLUDED.config`;
}
