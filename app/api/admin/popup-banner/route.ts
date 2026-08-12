import { NextRequest, NextResponse } from "next/server";

import { getSessionCookieName, verifySessionToken } from "@/lib/admin-auth";
import {
  getLocalDummyPopupBanner,
  isLocalDummyDataEnabled,
  updateLocalDummyPopupBanner,
} from "@/lib/local-dummy-data";
import { normalizePopupBannerInput } from "@/lib/popup-banner-data";
import { readPopupBanner, upsertPopupBanner } from "@/lib/popup-banner-store";

export const runtime = "nodejs";

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
}

function isAuthorized(request: NextRequest): boolean {
  const token = request.cookies.get(getSessionCookieName())?.value;
  return token ? verifySessionToken(token) : false;
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) return unauthorized();

  try {
    const banner = isLocalDummyDataEnabled() ? getLocalDummyPopupBanner() : await readPopupBanner();
    return NextResponse.json({ banner, source: isLocalDummyDataEnabled() ? "local-dummy" : "db" });
  } catch {
    return NextResponse.json({ error: "Gagal membaca popup banner." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  if (!isAuthorized(request)) return unauthorized();

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body tidak valid." }, { status: 400 });
  }

  const input = normalizePopupBannerInput(body);
  if (!input) return NextResponse.json({ error: "Data popup banner tidak valid." }, { status: 400 });

  try {
    const banner = isLocalDummyDataEnabled() ? updateLocalDummyPopupBanner(input) : await upsertPopupBanner(input);
    return NextResponse.json({ ok: true, banner });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal menyimpan popup banner." },
      { status: 500 }
    );
  }
}
