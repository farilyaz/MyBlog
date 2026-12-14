# fizzy.blog

The static site lives in `public/portfolio`. The homepage and essay are HTML, and the
shared stylesheet is CSS. The assets folder contains everything they need.
There is no build step, package install, or client JavaScript.

Serve this directory at the root of a static host. For local preview, run
`python3 -m http.server 4317 --bind 127.0.0.1 --directory public/portfolio` from
the repository root.

The legacy Next.js app remains in the repository, and continues to serve the separate app pages, including `/bet` and `/icarus`. The portfolio routes are mapped to plain files in `next.config.ts`.

The homepage shows a dated snapshot of production page views from the
[Vercel Web Analytics API](https://vercel.com/docs/analytics/web-analytics-api).
To refresh it, use `data.pageviews` from the project's `visits/count` query
and update the count and date in `public/portfolio/index.html`. Analytics
credentials stay outside the site files. The deployed homepage and essays
load Vercel's deferred analytics script to record future visits. The badge
itself is plain HTML.
