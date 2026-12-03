import Image from "next/image";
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

const socials = [
  { name: "X", icon: "/x.webp", url: "https://x.com/farilyaz" },
  { name: "GitHub", icon: "/github.webp", url: "https://github.com/farzeenilyaszargar" },
  { name: "LinkedIn", icon: "/linkedin.webp", url: "https://linkedin.com/in/farzeenilyaszargar" },
  { name: "Email", icon: "/email.webp", url: "mailto:farzeenilyaszargar@gmail.com" },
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
        <nav aria-label="Writing" className="village-posts">
          {posts.map((post) => (
            <Link key={post.slug} href={`/${post.slug}`}>
              {post.title}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-4">
          {socials.map((social) => (
            <a key={social.name} href={social.url} aria-label={social.name} target={social.url.startsWith("mailto:") ? undefined : "_blank"} rel="noreferrer">
              <Image src={social.icon} alt="" width={22} height={22} className="invert" />
            </a>
          ))}
        </div>
      </div>
    </main>
  );
}
