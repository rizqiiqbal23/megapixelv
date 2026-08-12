import { neon } from "@neondatabase/serverless";

import {
  DEFAULT_POPUP_BANNER_ID,
  normalizePopupBannerInput,
  type PopupBannerInput,
  type PopupBannerRecord,
} from "@/lib/popup-banner-data";

const DATABASE_URL = process.env.DATABASE_URL;
const sql = DATABASE_URL ? neon(DATABASE_URL) : null;
let ensureTablePromise: Promise<void> | null = null;

type PopupBannerRow = {
  id: string;
  image_urls_json: string | null;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

function requireSql() {
  if (!sql) throw new Error("DATABASE_URL belum di-set.");
  return sql;
}

async function ensureTable(): Promise<void> {
  const db = requireSql();
  ensureTablePromise ??= db`
    CREATE TABLE IF NOT EXISTS popup_banners (
      id TEXT PRIMARY KEY,
      image_urls_json TEXT NOT NULL DEFAULT '[]',
      image_url TEXT NOT NULL DEFAULT '',
      is_active BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
    .then(async () => {
      await db`ALTER TABLE popup_banners ADD COLUMN IF NOT EXISTS image_urls_json TEXT NOT NULL DEFAULT '[]'`;
      await db`ALTER TABLE popup_banners ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT ''`;
    })
    .then(() => undefined);

  await ensureTablePromise;
}

function toPopupBanner(row: PopupBannerRow): PopupBannerRecord {
  let imageUrls: string[] = [];
  try {
    const parsed = row.image_urls_json ? JSON.parse(row.image_urls_json) : [];
    if (Array.isArray(parsed)) imageUrls = parsed.filter((value): value is string => typeof value === "string" && Boolean(value.trim())).map((value) => value.trim());
  } catch {
    imageUrls = [];
  }

  if (!imageUrls.length && row.image_url?.trim()) imageUrls = [row.image_url.trim()];

  return {
    id: row.id,
    imageUrls,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function readPopupBanner(): Promise<PopupBannerRecord | null> {
  if (!sql) return null;

  await ensureTable();
  const db = requireSql();
  const rows = (await db`
    SELECT id, image_urls_json, image_url, is_active, created_at, updated_at
    FROM popup_banners
    WHERE id = ${DEFAULT_POPUP_BANNER_ID}
    LIMIT 1
  `) as PopupBannerRow[];

  return rows[0] ? toPopupBanner(rows[0]) : null;
}

export async function readActivePopupBanner(): Promise<PopupBannerRecord | null> {
  const row = await readPopupBanner();
  if (!row || !row.isActive || !row.imageUrls.length) return null;
  return row;
}

export async function upsertPopupBanner(input: PopupBannerInput): Promise<PopupBannerRecord> {
  if (!sql) throw new Error("DATABASE_URL belum di-set.");

  const normalized = normalizePopupBannerInput(input);
  if (!normalized) throw new Error("Data popup banner tidak valid.");

  await ensureTable();
  const db = requireSql();
  const existingRows = (await db`
    SELECT id, image_urls_json, image_url, is_active, created_at, updated_at
    FROM popup_banners
    WHERE id = ${DEFAULT_POPUP_BANNER_ID}
    LIMIT 1
  `) as PopupBannerRow[];

  if (existingRows[0]) {
    const updatedRows = (await db`
      UPDATE popup_banners
      SET image_urls_json = ${JSON.stringify(normalized.imageUrls)},
          image_url = ${normalized.imageUrls[0] || ""},
          is_active = ${normalized.isActive},
          updated_at = NOW()
      WHERE id = ${DEFAULT_POPUP_BANNER_ID}
      RETURNING id, image_urls_json, image_url, is_active, created_at, updated_at
    `) as PopupBannerRow[];

    return toPopupBanner(updatedRows[0]);
  }

  const insertedRows = (await db`
    INSERT INTO popup_banners (id, image_urls_json, image_url, is_active, created_at, updated_at)
    VALUES (
      ${DEFAULT_POPUP_BANNER_ID},
      ${JSON.stringify(normalized.imageUrls)},
      ${normalized.imageUrls[0] || ""},
      ${normalized.isActive},
      NOW(),
      NOW()
    )
    RETURNING id, image_urls_json, image_url, is_active, created_at, updated_at
  `) as PopupBannerRow[];

  return toPopupBanner(insertedRows[0]);
}
