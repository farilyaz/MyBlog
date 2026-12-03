const projects = [
  { icon: "👻", name: "Nap", url: "https://nap.cx/", description: "Use Parallel Agents With Ease On MacOS" },
  { icon: "🛩️", name: "SuperFlights", url: "https://www.superflights.co.in/", description: "Flight Booking Engine, Did ₹15,00,000 of GBR (closed now)" },
  { icon: "📣", name: "Oddmouth", url: "https://github.com/farilyaz/Oddmouth", description: "OpenSourced Free TTS Voice Model & Generation and Model Embedded on Website" },
  { icon: "🤔", name: "Battuta", url: "https://github.com/farilyaz/Battuta", description: "Free Scraping Agent Finding For Obscure Datasets and Building Datasets More Easily" },
  { icon: "✨", name: "Stardust", url: "https://github.com/farilyaz/Stardust", description: "Chess Engine Eating Stockfish For Lunch and Reckless For Dinner" },
  { icon: "🍀", name: "Unleaf", url: "https://unleaf.lol/", description: "Easier and More Accessible Overleaf For Writing Research Papers" },
];

export default function BuiltProjects() {
  return (
    <section className="dither-rule py-12" aria-labelledby="built-projects-title">
      <h2 id="built-projects-title" className="mb-5 font-title text-3xl font-semibold tracking-tight">Things I have built</h2>
      <ul className="divide-y divide-[var(--line)]">
        {projects.map((project) => (
          <li key={project.name}>
            <a
              href={project.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group grid grid-cols-[2.25rem_minmax(0,1fr)] items-start gap-3 rounded-sm py-5"
            >
              <span aria-hidden="true" className="text-2xl leading-8">{project.icon}</span>
              <div className="min-w-0">
                <h3 className="text-lg font-medium leading-8 text-[var(--ink)] underline-offset-4 group-hover:underline">{project.name}</h3>
                <p className="text-base leading-7 text-[var(--muted)]">{project.description}</p>
              </div>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
