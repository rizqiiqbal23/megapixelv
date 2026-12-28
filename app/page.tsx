import { readCarousel } from "@/lib/carousel-store";
import { defaultCarousel } from "@/lib/carousel";
import HomeClient from "@/components/HomeClient";
import { readActiveAnnouncement } from "@/lib/announcement-store";
import { buildMergedBookings } from "@/lib/bookings-service";
import { isLocalDummyDataEnabled, LOCAL_DUMMY_ANNOUNCEMENT } from "@/lib/local-dummy-data";
import { readPromoCampaigns } from "@/lib/promo-store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [bookings, promos, announcement, carousel] = await Promise.all([
    buildMergedBookings().catch(() => ({ cameraBookings: {}, lastUpdatedAt: null })),
    readPromoCampaigns().catch(() => []),
    isLocalDummyDataEnabled() ? LOCAL_DUMMY_ANNOUNCEMENT : readActiveAnnouncement().catch(() => null),
    readCarousel().catch(() => defaultCarousel),
  ]);

  return (
    <HomeClient
      carousel={carousel}
      initialCameraBookings={bookings.cameraBookings}
      initialLastUpdatedAt={bookings.lastUpdatedAt}
      initialPromos={promos
        .filter(row => row.active && row.quotaRemaining > 0)
        .map(({ dateKey, notes }) => ({ dateKey, notes }))}
      initialAnnouncement={announcement?.isActive ? announcement.text.trim() : null}
    />
  );
}
