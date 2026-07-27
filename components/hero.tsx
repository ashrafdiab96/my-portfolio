import { Magnetic } from '@/components/magnetic'

const socialLinks = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/ashraf-diab/' },
  { label: 'GitHub', href: 'https://github.com/ashrafdiab96' },
  { label: 'Twitter', href: 'https://twitter.com/ashrafdiab6' },
]

export function Hero() {
  return (
    <section id="hero" className="relative flex min-h-svh flex-col justify-between overflow-hidden px-6 py-8 md:px-10 md:py-10">
      {/* Top: availability badge */}
      <header className="flex items-center justify-between">
        <div
          className="fade-up flex items-center gap-2.5 text-xs uppercase tracking-[0.2em] text-foreground/70"
          style={{ animationDelay: '0.9s' }}
        >
          <span className="relative flex h-2 w-2 items-center justify-center">
            <span className="dot-pulse absolute inline-flex h-2 w-2 rounded-full bg-[var(--color-accent-lime)]" />
            <span className="inline-flex h-2 w-2 rounded-full bg-[var(--color-accent-lime)]" />
          </span>
          Available for work
        </div>
      </header>

      {/* Center: oversized kinetic typography */}
      <div className="flex flex-1 flex-col justify-center">
        <h1 className="font-display font-semibold leading-[0.82] tracking-[-0.03em] text-[clamp(3.5rem,18vw,17rem)]">
          <span className="reveal-line">
            <span style={{ animationDelay: '0.05s' }}>ASHRAF</span>
          </span>
          <span className="reveal-line">
            <span style={{ animationDelay: '0.18s' }}>DIAB</span>
          </span>
        </h1>

        <p
          className="fade-up mt-8 max-w-xl text-pretty text-base leading-relaxed text-foreground/70 md:text-lg"
          style={{ animationDelay: '0.7s' }}
        >
          Senior Full Stack Developer — I build scalable web applications and
          enterprise systems end to end, from React and Next.js interfaces to
          Node.js and NestJS services.
        </p>
      </div>

      {/* Bottom: links + scroll indicator */}
      <footer className="flex items-end justify-between border-t border-border pt-6">
        <nav
          aria-label="Social links"
          className="fade-up flex flex-wrap gap-x-8 gap-y-3 text-sm text-foreground/70"
          style={{ animationDelay: '1s' }}
        >
          {socialLinks.map((link) => (
            <Magnetic key={link.label} strength={0.5}>
              <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative inline-flex items-center transition-colors duration-500 ease-out hover:text-foreground"
              >
                {link.label}
                <span className="absolute -bottom-1 left-0 h-px w-0 bg-[var(--color-accent-lime)] transition-[width] duration-500 ease-out group-hover:w-full" />
              </a>
            </Magnetic>
          ))}
        </nav>

        <div
          className="fade-up flex flex-col items-center gap-2 text-[0.65rem] uppercase tracking-[0.25em] text-foreground/50"
          style={{ animationDelay: '1.1s' }}
          aria-hidden="true"
        >
          <span className="hidden md:block">Scroll</span>
          <span className="relative flex h-10 w-px overflow-hidden bg-border">
            <span className="scroll-cue absolute inset-x-0 top-0 h-4 w-px bg-[var(--color-accent-lime)]" />
          </span>
        </div>
      </footer>

      <div className="grain-overlay" aria-hidden="true" />
    </section>
  )
}
