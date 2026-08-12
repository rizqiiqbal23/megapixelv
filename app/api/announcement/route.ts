import { NextResponse } from "next/server";

import { readActiveAnnouncement } from "@/lib/announcement-store";
import { isLocalDummyDataEnabled, LOCAL_DUMMY_ANNOUNCEMENT } from "@/lib/local-dummy-data";

export const runtime = "nodejs";

export async function GET() {
  try {
    if (isLocalDummyDataEnabled()) {
      return NextResponse.json({ announcement: LOCAL_DUMMY_ANNOUNCEMENT, source: "local-dummy" });
    }

    const announcement = await readActiveAnnouncement();
    return NextResponse.json({ announcement });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Gagal memuat announcement.",
      },
      { status: 500 }
    );
  }
}
