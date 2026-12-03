import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { getDesignBySlug, getDesignSlugs } from "@/lib/designs";
import { getPostBySlug, getPostSlugs } from "@/lib/posts";
import { socialImage } from "@/lib/social-image";
import DesignPage from "@/components/design-page";
import PageScene from "@/components/page-scene";
import Footer from "@/components/footer";
import BlogImage from "@/components/blog-image";
import "katex/dist/katex.min.css";

const ArticleVideoWork = dynamic(() => import("@/components/article-video-work"));

type Params = {
  slug: string;
};

type PageProps = {
  params: Promise<Params>;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

export function generateStaticParams() {
  return [...getPostSlugs(), ...getDesignSlugs()].map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const design = getDesignBySlug(slug);

  if (design) {
    const image = { url: `/designs/${design.slug}.png`, width: 1200, height: 630, alt: design.title };
    return {
      title: design.title,
      description: design.summary,
      keywords: ["interactive design", "creative coding", design.title],
      alternates: { canonical: `/${design.slug}` },
      openGraph: { type: "website", title: design.title, description: design.summary, url: `/${design.slug}`, images: [image] },
      twitter: { card: "summary_large_image", title: design.title, description: design.summary, images: [image.url] },
    };
  }

  const post = getPostBySlug(slug);

  if (!post) {
    return {
      title: "Post not found",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  return {
    title: post.title,
    description: post.summary,
    keywords: post.keywords.length > 0 ? post.keywords : post.tags,
    alternates: {
      canonical: `/${post.slug}`,
    },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.summary,
      url: `/${post.slug}`,
      publishedTime: post.date,
      images: [socialImage],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.summary,
      images: [socialImage.url],
    },
  };
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  const design = getDesignBySlug(slug);

  if (design) {
    return <DesignPage design={design} />;
  }

  const post = getPostBySlug(slug);

  if (!post) {
    notFound();
  }

  const contentBlocks = post.content.split("[[VIDEO_WORK]]");
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.summary,
    datePublished: post.date,
    dateModified: post.date,
    author: {
      "@type": "Person",
      name: "Farzeen Ilyas Zargar",
      url: "https://www.fizzy.blog",
    },
    publisher: {
      "@type": "Person",
      name: "Farzeen Ilyas Zargar",
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `https://www.fizzy.blog/${post.slug}`,
    },
    image: socialImage.url,
    keywords: post.keywords.length > 0 ? post.keywords.join(", ") : post.tags.join(", "),
  };

  return (
    <main className="page">
      <PageScene shot={post.scene} />

      <article className="page-body pb-10">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
        />
        <h1 className="font-title text-balance text-5xl font-semibold leading-[1.1] tracking-tight max-sm:text-4xl">{post.title}</h1>
        <div className="mt-3 text-sm text-[var(--muted)]">{formatDate(post.date)} · {post.readingMinutes} min</div>

        <div className="prose-block prose-article mt-8 max-sm:prose-headings:mt-4 max-sm:prose-headings:mb-2">
          <ReactMarkdown
            remarkPlugins={[remarkGfm, remarkMath]}
            rehypePlugins={[rehypeKatex, rehypeHighlight]}
            components={{
              h1: ({ children }) => <h1 className="font-title sm:text-4xl text-3xl font-semibold leading-tight">{children}</h1>,
              h2: ({ children }) => <h2 className="font-title sm:text-3xl text-2xl font-semibold leading-tight">{children}</h2>,
              h3: ({ children }) => <h3 className="font-title sm:text-2xl text-xl font-semibold leading-tight">{children}</h3>,
              h4: ({ children }) => <h4 className="font-title sm:text-xl text-lg font-semibold leading-tight">{children}</h4>,
              strong: ({ children }) => <strong className="font-bold text-[var(--ink)]">{children}</strong>,
              ul: ({ children }) => <ul className="my-4 list-disc pl-6">{children}</ul>,
              ol: ({ children }) => <ol className="my-4 list-decimal pl-6">{children}</ol>,
              li: ({ children }) => <li className="my-2">{children}</li>,
              a: ({ href, children }) => {
                const isExternal = typeof href === "string" && /^https?:\/\//i.test(href);
                return (
                  <a
                    href={href}
                    target={isExternal ? "_blank" : undefined}
                    rel={isExternal ? "noopener noreferrer" : undefined}
                  >
                    {children}
                  </a>
                );
              },
              img: BlogImage,
            }}
          >
            {contentBlocks[0]}
          </ReactMarkdown>
          {contentBlocks.length > 1 ? (
            <>
              <ArticleVideoWork />
              <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[rehypeKatex, rehypeHighlight]}
                components={{
                  h1: ({ children }) => <h1 className="font-title sm:text-4xl text-3xl font-semibold leading-tight">{children}</h1>,
                  h2: ({ children }) => <h2 className="font-title sm:text-3xl text-2xl font-semibold leading-tight">{children}</h2>,
                  h3: ({ children }) => <h3 className="font-title sm:text-2xl text-xl font-semibold leading-tight">{children}</h3>,
                  h4: ({ children }) => <h4 className="font-title sm:text-xl text-lg font-semibold leading-tight">{children}</h4>,
                  strong: ({ children }) => <strong className="font-bold text-[var(--ink)]">{children}</strong>,
                  ul: ({ children }) => <ul className="my-4 list-disc pl-6">{children}</ul>,
                  ol: ({ children }) => <ol className="my-4 list-decimal pl-6">{children}</ol>,
                  li: ({ children }) => <li className="my-2">{children}</li>,
                  a: ({ href, children }) => {
                    const isExternal = typeof href === "string" && /^https?:\/\//i.test(href);
                    return (
                      <a
                        href={href}
                        target={isExternal ? "_blank" : undefined}
                        rel={isExternal ? "noopener noreferrer" : undefined}
                      >
                        {children}
                      </a>
                    );
                  },
                  img: BlogImage,
                }}
              >
                {contentBlocks.slice(1).join("[[VIDEO_WORK]]")}
              </ReactMarkdown>
            </>
          ) : null}
        </div>
      </article>

      <div className="page-body">
        <Footer />
      </div>
    </main>
  );
}
