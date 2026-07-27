import { CountUp } from '@/components/count-up'
import { Reveal } from '@/components/reveal'
import { Magnetic } from '@/components/magnetic'

const stats = [
  { end: 5, suffix: '+', label: 'Years Experience' },
  { end: 20, suffix: '+', label: 'Production Platforms' },
  { end: 100, suffix: '+', label: 'APIs & Features Built' },
]

export function About() {
  return (
    <section
      id="about"
      className="relative px-6 py-24 md:px-10 md:py-36"
      aria-labelledby="about-heading"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-16 lg:grid-cols-[55fr_45fr] lg:gap-20">
        {/* LEFT — sticky */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Reveal
            as="h2"
            className="font-display text-balance text-4xl font-semibold leading-[1.02] tracking-[-0.02em] md:text-5xl lg:text-6xl"
          >
            <span id="about-heading">Building for the web since 2019.</span>
          </Reveal>

          <div className="mt-8 max-w-lg space-y-5 text-base leading-relaxed text-foreground/70 md:text-lg">
            <Reveal as="p" delay={0.1}>
              I&apos;m a full stack engineer working across the whole product —
              React and Next.js on the front, Node.js, NestJS, and Laravel
              services behind them — with production experience spanning
              e-commerce, ERP, and enterprise platforms.
            </Reveal>
            <Reveal as="p" delay={0.18}>
              I own features end to end: API and schema design, type-safe
              contracts, tests with real database coverage, and the CI/CD and
              observability that keep them healthy in production.
            </Reveal>
          </div>

          <Reveal delay={0.26} className="mt-10">
            <Magnetic strength={0.4}>
              <a
                href="/ashraf-diab-cv.pdf"
                download="Ashraf Diab - Senior Full Stack Developer.pdf"
                className="group relative inline-flex items-center text-sm uppercase tracking-[0.2em] text-foreground transition-colors duration-500 ease-out"
              >
                Download CV
                <span className="sr-only"> (PDF)</span>
                <span className="absolute -bottom-1.5 left-1/2 h-px w-full -translate-x-1/2 scale-x-100 bg-border" />
                <span className="absolute -bottom-1.5 left-1/2 h-px w-full -translate-x-1/2 scale-x-0 bg-[var(--color-accent-lime)] transition-transform duration-500 ease-out group-hover:scale-x-125" />
              </a>
            </Magnetic>
          </Reveal>
        </div>

        {/* RIGHT — scrolling counters */}
        <div className="flex flex-col">
          {stats.map((stat, i) => (
            <Reveal
              key={stat.label}
              delay={i * 0.12}
              className={`flex items-baseline justify-between gap-6 py-10 md:py-14 ${
                i === 0 ? '' : 'border-t border-border'
              }`}
            >
              <span className="font-display text-[clamp(4.5rem,12vw,9rem)] font-semibold leading-none tracking-[-0.03em]">
                <CountUp end={stat.end} suffix={stat.suffix} />
              </span>
              <span className="text-right text-xs uppercase tracking-[0.2em] text-foreground/50 md:text-sm">
                {stat.label}
              </span>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
