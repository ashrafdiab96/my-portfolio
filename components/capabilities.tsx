import { Reveal } from '@/components/reveal'

const items = [
  {
    index: '01',
    title: 'Frontend Engineering',
    body: 'React, Next.js, and TypeScript applications built to scale.',
  },
  {
    index: '02',
    title: 'Performance & SEO',
    body: 'Fast loads, server rendering, and search-ready markup.',
  },
  {
    index: '03',
    title: 'Interface Design',
    body: 'Responsive, accessible layouts that work on every screen.',
  },
]

export function Capabilities() {
  return (
    <section aria-labelledby="capabilities-heading" className="w-full px-6 py-24 md:px-12 md:py-32">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <h2
            id="capabilities-heading"
            className="text-xs uppercase tracking-[0.25em] text-foreground/50"
          >
            What I Do
          </h2>
        </Reveal>

        <ul className="mt-14 grid grid-cols-1 gap-y-12 md:grid-cols-3 md:gap-y-0">
          {items.map((item, i) => (
            <li
              key={item.index}
              className="md:px-10 md:first:pl-0 md:last:pr-0 md:[&:not(:first-child)]:border-l md:[&:not(:first-child)]:border-border"
            >
              <Reveal delay={i * 0.1}>
                <span className="block font-display text-sm text-[var(--color-accent-lime)]">
                  {item.index}
                </span>
                <h3 className="mt-4 font-display text-2xl leading-tight text-foreground text-balance">
                  {item.title}
                </h3>
                <p className="mt-3 max-w-xs text-pretty leading-relaxed text-foreground/60">
                  {item.body}
                </p>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
