import { buildMergedBookings } from "@/lib/bookings-service";
import HomeClient from "@/components/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let cameraBookings: Record<string, import("@/lib/cameras").CalendarDayStatus> = {};
  let lastUpdatedAt: string | null = null;

  try {
    const merged = await buildMergedBookings();
    cameraBookings = merged.cameraBookings;
    lastUpdatedAt = merged.lastUpdatedAt;
  } catch {
    cameraBookings = {};
    lastUpdatedAt = null;
  }

  return <HomeClient initialCameraBookings={cameraBookings} initialLastUpdatedAt={lastUpdatedAt} />;
}
