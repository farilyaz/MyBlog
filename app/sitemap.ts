import type { MetadataRoute } from "next";
import { designs } from "@/lib/designs";
import { getAllPosts } from "@/lib/posts";

const baseUrl = "https://www.fizzy.blog";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const postEntries = getAllPosts().map((post) => ({
    url: `${baseUrl}/${post.slug}`,
    lastModified: post.date ? new Date(post.date) : now,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));
  return [
    {
      url: baseUrl,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 1,
    },
    ...postEntries,
    ...designs.map((design) => ({
      url: `${baseUrl}/${design.slug}`,
      lastModified: new Date(design.date),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
