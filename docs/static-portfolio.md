# fizzy.blog

The static site lives in `public/portfolio`. The homepage and essay are HTML, and the
shared stylesheet is CSS. The assets folder contains everything they need.
There is no build step or package install. The only client JavaScript is analytics and
the homepage view counter.

Serve this directory at the root of a static host. For local preview, run
`python3 -m http.server 4317 --bind 127.0.0.1 --directory public/portfolio` from
the repository root.

The legacy Next.js app remains in the repository, and continues to serve the separate app pages, including `/bet` and `/icarus`. The portfolio routes are mapped to plain files in `next.config.ts`.

The homepage footer shows production page views. A short script fetches `/api/views`
on load and once a minute. That route (`app/api/views/route.ts`) queries the
[Vercel Web Analytics API](https://vercel.com/docs/analytics/web-analytics-api) and
is cached for 60 seconds. It needs `VERCEL_ANALYTICS_TOKEN` and `VERCEL_TEAM_SLUG`
set on the Vercel project. If the route is unavailable, as in the static local preview,
the page keeps the number written in `public/portfolio/index.html`.

The deployed homepage and essays load Vercel's deferred analytics script to record visits.
