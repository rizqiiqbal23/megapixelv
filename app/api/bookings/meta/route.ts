import { NextResponse } from "next/server";
import { readBookingsSnapshot } from "@/lib/bookings-snapshot";
import { resolveLastDataUpdatedAt } from "@/lib/bookings-service";

export const runtime = "nodejs";

export async function GET() {
  try {
    const snapshot = await readBookingsSnapshot();
    const lastUpdatedAt = snapshot
      ? await resolveLastDataUpdatedAt(snapshot.lastSyncedAt)
      : null;

    return NextResponse.json({
      lastUpdatedAt,
      fetchSource: snapshot ? "meta-snapshot" : "meta-empty",
      hasSnapshot: Boolean(snapshot),
    });
  } catch {
    return NextResponse.json(
      { lastUpdatedAt: null, fetchSource: "meta-error", hasSnapshot: false },
      { status: 500 }
    );
  }
}
