import { NextRequest, NextResponse } from "next/server";
import { getSessionCookieName, verifySessionToken } from "@/lib/admin-auth";
import { readCarousel, saveCarousel } from "@/lib/carousel-store";
import { validCarousel } from "@/lib/carousel";
import { isLocalDummyDataEnabled } from "@/lib/local-dummy-data";

function authorized(request: NextRequest) {
  const token = request.cookies.get(getSessionCookieName())?.value;
  return token && verifySessionToken(token);
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) return new NextResponse(null, { status: 401 });
  try {
    return NextResponse.json({ config: await readCarousel(), local: isLocalDummyDataEnabled() });
  } catch {
    return NextResponse.json({ error: "Gagal memuat banner." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  if (!authorized(request)) return new NextResponse(null, { status: 401 });
  const config = await request.json().catch(() => null);
  if (!validCarousel(config)) return NextResponse.json({ error: "Data tidak valid." }, { status: 400 });
  try {
    await saveCarousel(config);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan banner." }, { status: 500 });
  }
}
