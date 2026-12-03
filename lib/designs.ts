export type Design = {
  slug: string;
  title: string;
  date: string;
  summary: string;
  hint: string;
};

// To release a design: add public/designs/<slug>.html, a 1200x630
// public/designs/<slug>.png for link previews, and an entry here.
export const designs: Design[] = [
  { slug: "ghost", title: "Ghost", date: "2026-12-03", summary: "A sleepy dithered ghost, lit by your cursor.", hint: "Move the light. Tap the ghost." },
  { slug: "moon", title: "Moon", date: "2026-12-03", summary: "A dithered moon you can light by hand.", hint: "Move the light. Tap to eclipse." },
  { slug: "daynight", title: "Day / night", date: "2026-12-03", summary: "A dithered toggle where the moon becomes the sun.", hint: "Tap to change the sky." },
];

export function getDesignBySlug(slug: string) {
  return designs.find((design) => design.slug === slug);
}

export function getDesignSlugs() {
  return designs.map((design) => design.slug);
}
