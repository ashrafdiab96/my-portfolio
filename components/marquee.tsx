const ITEMS = [
  "React",
  "Next.js",
  "TypeScript",
  "Frontend Architecture",
  "Tailwind CSS",
  "Performance",
  "REST APIs",
  "Responsive Design",
]

function MarqueeGroup({ ariaHidden }: { ariaHidden?: boolean }) {
  return (
    <div
      className="flex shrink-0 items-center"
      aria-hidden={ariaHidden ? "true" : undefined}
    >
      {ITEMS.map((item) => (
        <div key={item} className="flex items-center">
          <span className="px-6 text-2xl font-medium uppercase tracking-tight md:text-3xl lg:text-4xl">
            {item}
          </span>
          <span
            className="text-2xl md:text-3xl lg:text-4xl"
            style={{ color: "var(--accent-lime)" }}
            aria-hidden="true"
          >
            {"\u2733"}
          </span>
        </div>
      ))}
    </div>
  )
}

export function Marquee() {
  return (
    <section
      className="w-full border-y border-border py-6 md:py-8"
      aria-label="Skills and technologies"
    >
      <div className="flex overflow-hidden">
        <div className="marquee-track flex min-w-full shrink-0 items-center">
          <MarqueeGroup />
          <MarqueeGroup ariaHidden />
        </div>
      </div>
    </section>
  )
}
