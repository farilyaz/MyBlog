const endpoint = "https://api.vercel.com/v1/query/web-analytics/visits/count";

export const dynamic = "force-dynamic";

function unavailable(status: number) {
  return Response.json(
    { error: "View count unavailable" },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET() {
  const token = process.env.VERCEL_ANALYTICS_TOKEN;
  const projectId = process.env.VERCEL_PROJECT_ID;
  if (!token || !projectId) return unavailable(503);

  const params = new URLSearchParams({ projectId });
  if (process.env.VERCEL_TEAM_SLUG) params.set("slug", process.env.VERCEL_TEAM_SLUG);

  try {
    const res = await fetch(`${endpoint}?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return unavailable(502);

    const views = (await res.json())?.data?.pageviews;
    if (typeof views !== "number") return unavailable(502);

    // The CDN absorbs traffic, so the API is queried about once a minute.
    return Response.json(
      { views },
      { headers: { "Cache-Control": "public, max-age=0, s-maxage=60" } },
    );
  } catch {
    return unavailable(502);
  }
}
