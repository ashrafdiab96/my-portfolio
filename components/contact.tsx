'use client'

import { Magnetic } from '@/components/magnetic'
import { Reveal } from '@/components/reveal'

const socials = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/ashraf-diab-b1120b159/' },
  { label: 'GitHub', href: 'https://github.com/ashrafdiab96' },
  { label: 'Twitter', href: 'https://twitter.com/ashrafdiab6' },
  { label: 'Instagram', href: 'https://www.instagram.com/ashraf_diab96/' },
  { label: 'Facebook', href: 'https://www.facebook.com/ashraf.diab.10' },
]

export function Contact() {
  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="flex min-h-screen w-full flex-col items-center justify-center px-6 py-24 text-center"
    >
      <Reveal>
        <h2
          id="contact-heading"
          className="font-display text-[13vw] font-semibold leading-[0.9] tracking-tight text-balance md:text-[10vw]"
        >
          {"Let's build something."}
        </h2>
      </Reveal>

      <Reveal delay={0.12} className="mt-10 md:mt-14">
        <Magnetic strength={0.3}>
          <a
            href="mailto:ashrafdiab96@gmail.com"
            className="group relative inline-block font-display text-2xl tracking-tight text-foreground/80 transition-colors duration-500 ease-out hover:text-foreground md:text-4xl"
          >
            ashrafdiab96@gmail.com
            <span className="absolute -bottom-1 left-0 h-px w-full origin-left scale-x-0 bg-[var(--color-accent-lime)] transition-transform duration-500 ease-out group-hover:scale-x-100" />
          </a>
        </Magnetic>
      </Reveal>

      <Reveal delay={0.22} className="mt-14 md:mt-20">
        <ul className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4 text-sm uppercase tracking-[0.18em] text-foreground/60">
          {socials.map((social) => (
            <li key={social.label}>
              <Magnetic strength={0.4}>
                <a
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-center gap-1.5 transition-colors duration-500 ease-out hover:text-foreground"
                >
                  {social.label}
                  <span
                    aria-hidden="true"
                    className="inline-block translate-x-0 text-[var(--color-accent-lime)] transition-transform duration-300 ease-out group-hover:translate-x-1"
                  >
                    &#8599;
                  </span>
                </a>
              </Magnetic>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  )
}
