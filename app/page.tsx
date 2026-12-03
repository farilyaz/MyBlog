import Icon, { type IconName } from "@/components/icons";
import Link from "next/link";
import Navbar from "@/components/navbar";
import Village from "@/components/village";
import { getAllPosts } from "@/lib/posts";
import type { Metadata } from "next";
import { socialImage } from "@/lib/social-image";

export const metadata: Metadata = {
  title: "Farzeen's Blog",
  description: "Personal essays and notes by Farzeen Ilyas Zargar on startups, software, AI tools, distribution, and building things on the internet.",
  keywords: [
    "Farzeen Ilyas Zargar",
    "Fizzy blog",
    "startup essays",
    "software developer blog",
    "AI tools",
    "indie startup",
    "SuperFlights",
    "startup distribution",
    "Mumbai startup journey",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Farzeen's Blog",
    description: "Personal essays and notes by Farzeen Ilyas Zargar on startups, software, AI tools, distribution, and building things on the internet.",
    url: "/",
    images: [socialImage],
  },
  twitter: {
    card: "summary_large_image",
    title: "Farzeen's Blog",
    description: "Personal essays and notes by Farzeen Ilyas Zargar on startups, software, AI tools, distribution, and building things on the internet.",
    images: [socialImage.url],
  },
};

const socials: { name: IconName; url: string }[] = [
  { name: "X", url: "https://x.com/farilyaz" },
  { name: "GitHub", url: "https://github.com/farilyaz" },
  { name: "LinkedIn", url: "https://linkedin.com/in/farzeenilyaszargar" },
  { name: "Email", url: "mailto:farzeenilyaszargar@gmail.com" },
];

export default function Home() {
  const posts = getAllPosts();

  return (
    <main className="village-page">
      <Village />
      <h1 className="sr-only">Farzeen Ilyas Zargar</h1>
      <div className="village-top">
        <Navbar />
      </div>
      <div className="village-bottom">
        <nav aria-labelledby="blogs-title" className="village-posts">
          <h2 id="blogs-title">Blogs</h2>
          {posts.map((post) => (
            <Link key={post.slug} href={`/${post.slug}`}>
              {post.title}
            </Link>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-4 max-sm:gap-3">
          {socials.map((social) => (
            <a key={social.name} href={social.url} aria-label={social.name} target={social.url.startsWith("mailto:") ? undefined : "_blank"} rel="noreferrer">
              <Icon name={social.name} />
            </a>
          ))}
        </div>
      </div>
    </main>
  );
}
