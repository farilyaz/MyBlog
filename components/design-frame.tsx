"use client";

import { useEffect, useRef } from "react";

export default function DesignFrame({ slug, title }: { slug: string; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);

  // Let keyboard controls work without clicking into the frame first.
  useEffect(() => frame.current?.contentWindow?.focus(), []);

  return (
    <iframe
      ref={frame}
      src={`/designs/${slug}.html`}
      title={title}
      onLoad={() => frame.current?.contentWindow?.focus()}
      className="absolute inset-0 h-full w-full border-0"
    />
  );
}
