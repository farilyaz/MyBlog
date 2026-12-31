# fizzy.blog

The static site lives in `public/portfolio`. The homepage and essay are HTML, and the
shared stylesheet is CSS. The assets folder contains everything they need.
There is no build step or package install. The only client JavaScript is analytics.

Serve this directory at the root of a static host. For local preview, run
`python3 -m http.server 4317 --bind 127.0.0.1 --directory public/portfolio` from
the repository root.

The legacy Next.js app remains in the repository, and continues to serve the separate app pages, including `/bet` and `/icarus`. The portfolio routes are mapped to plain files in `next.config.ts`.

The deployed homepage and essays load Vercel's deferred analytics script to record visits.
Every page also loads GoatCounter (`https://fizzy.goatcounter.com/count`). The footer
counter fetches all-time and live (today/this hour) views from `/api/views`, which proxies
GoatCounter server-side. In the GoatCounter dashboard, enable "Allow adding visitor counts
on your website" for the public total, and optionally set `GOATCOUNTER_API_KEY` (stats
permission) for fresher live counts. Without the API route (plain static host) the footer
counter stays hidden.
