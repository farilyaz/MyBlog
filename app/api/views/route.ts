import { NextResponse } from "next/server";

const GOATCOUNTER_SITE = "https://fizzy.goatcounter.com";

export const dynamic = "force-dynamic";

type ApiStats = {
  total?: number;
  stats?: {
    day?: string;
    hourly?: number[];
  }[];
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
// enabled in GoatCounter's site settings. Its responses are cached for up to 4h by
// GoatCounter, so this is fine for the all-time total but not for a live count.
async function getPublicCount(query = ""): Promise<number | null> {
  try {
    const response = await fetch(`${GOATCOUNTER_SITE}/counter/TOTAL.json${query}`);
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as { count?: unknown };
    return parsePublicCount(data.count);
  } catch {
    return null;
  }
}

// The stats API requires an API key from GoatCounter (top menu -> API) with the
// stats permission. Unlike the public counter it is not cached for 4h and
// reflects the 10-second batch writes, which lets the footer feel live.
async function getApiStats(start: string): Promise<ApiStats | null> {
  const token = process.env.GOATCOUNTER_API_KEY;
  if (!token) {
    return null;
  }
  try {
    const url = new URL(`${GOATCOUNTER_SITE}/api/v0/stats/total`);
    url.searchParams.set("start", start);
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
    return (await response.json()) as ApiStats;
  } catch {
    return null;
  }
}

function utcDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export async function GET() {
  const now = new Date();
  const today = utcDate(now);
  const startOfToday = `${today}T00:00:00Z`;

  const [publicTotal, publicToday, todayStats, allTimeStats] = await Promise.all([
    getPublicCount(),
    getPublicCount(`?start=${today}`),
    getApiStats(startOfToday),
    // Only used if the public counter is unavailable; 2000 predates this site.
    getApiStats("2000-01-01T00:00:00Z"),
  ]);

  const total = publicTotal ?? allTimeStats?.total ?? null;
  const todayCount = todayStats?.total ?? publicToday ?? null;

  let live: number | null = null;
  let liveLabel = "today";
  if (todayStats) {
    const hourly = todayStats.stats?.find((day) => day.day === today)?.hourly;
    const hourCount = hourly?.[now.getUTCHours()];
    live = typeof hourCount === "number" ? hourCount : todayCount;
    liveLabel = typeof hourCount === "number" ? "this hour" : "today";
  } else if (todayCount !== null) {
    live = todayCount;
  }

  const response = NextResponse.json({ total, live, liveLabel });
  response.headers.set("Cache-Control", "public, s-maxage=30, stale-while-revalidate=30");
  return response;
}
