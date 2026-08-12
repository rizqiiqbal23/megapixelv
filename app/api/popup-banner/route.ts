import { NextResponse } from "next/server";

import { isLocalDummyDataEnabled, getLocalDummyPopupBanner } from "@/lib/local-dummy-data";
import { readActivePopupBanner } from "@/lib/popup-banner-store";

export const runtime = "nodejs";

export async function GET() {
  try {
    if (isLocalDummyDataEnabled()) {
      const banner = getLocalDummyPopupBanner();
      return NextResponse.json({ banner: banner.isActive && banner.imageUrls.length ? banner : null, source: "local-dummy" });
    }

    return NextResponse.json({ banner: await readActivePopupBanner() });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal memuat popup banner." },
      { status: 500 }
    );
  }
}
