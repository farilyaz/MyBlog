import { NextResponse } from "next/server";

const GOATCOUNTER_SITE = "https://fizzy.goatcounter.com";

// Lifetime pageviews from Vercel Web Analytics before GoatCounter was added
// (563 pageviews / 301 visitors, April 2026 - January 2027). GoatCounter
// counts are added on top of this baseline.
const VERCEL_BASELINE_VIEWS = 563;

export const dynamic = "force-dynamic";

type ApiStats = {
  total?: number;
};

function parsePublicCount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const digits = value.replace(/[^\d]/g, "");
    if (!digits) {
      return null;
    }
    const parsed = Number(digits);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

// The public counter endpoint needs "Allow adding visitor counts on your website"
// enabled in GoatCounter's site settings.
async function getPublicCount(): Promise<number | null> {
  try {
    const response = await fetch(`${GOATCOUNTER_SITE}/counter/TOTAL.json`);
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as { count?: unknown };
    return parsePublicCount(data.count);
  } catch {
    return null;
  }
}

// Optional fallback when the public counter is unavailable. Needs an API key
// from GoatCounter (top menu -> API) with stats permission.
async function getApiTotal(): Promise<number | null> {
  const token = process.env.GOATCOUNTER_API_KEY;
  if (!token) {
    return null;
  }
  try {
    const url = new URL(`${GOATCOUNTER_SITE}/api/v0/stats/total`);
    url.searchParams.set("start", "2000-01-01T00:00:00Z");
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as ApiStats;
    return typeof data.total === "number" ? data.total : null;
  } catch {
    return null;
  }
}

export async function GET() {
  const goatcounterTotal = (await getPublicCount()) ?? (await getApiTotal());
  const total = VERCEL_BASELINE_VIEWS + (goatcounterTotal ?? 0);

  const response = NextResponse.json({ total });
  response.headers.set("Cache-Control", "public, s-maxage=30, stale-while-revalidate=30");
  return response;
}
