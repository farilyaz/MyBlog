import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/portfolio/index.html" },
        { source: "/about", destination: "/portfolio/about/index.html" },
        { source: "/mumbai", destination: "/portfolio/mumbai/index.html" },
        { source: "/eyeballs", destination: "/portfolio/eyeballs/index.html" },
        { source: "/style.css", destination: "/portfolio/style.css" },
        { source: "/views.js", destination: "/portfolio/views.js" },
        { source: "/assets/:path*", destination: "/portfolio/assets/:path*" },
      ],
    };
  },
  async headers() {
    return [
      {
        source: "/video-assets/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
        ],
      },
      {
        source: "/blog-assets/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/blog/building-unleaf-in-public",
        destination: "/eyeballs",
        permanent: true,
      },
      {
        source: "/blog/:slug",
        destination: "/:slug",
        permanent: true,
      },
    ];
  },
  turbopack: {
    root: projectRoot,
  },
  images: {
    qualities: [75, 90],
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200],
    imageSizes: [16, 24, 28, 32, 48, 64, 96],
  },
};

export default nextConfig;
