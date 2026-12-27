import Link from 'next/link'
import type { CaseStudy } from '@/content/types'
import { ProjectVisual } from './project-visual'
import { Reveal } from './reveal'

export function CaseStudyList({
  items,
  headingLevel: Heading = 'h3',
}: {
  items: CaseStudy[]
  headingLevel?: 'h2' | 'h3'
}) {
  return (
    <ul>
      {items.map(({ slug, name, kind, summary }) => (
        <li key={slug} className="border-t border-border">
          <Reveal className="group relative grid gap-6 py-8 md:grid-cols-[7fr_5fr] md:items-center md:gap-16 md:py-12">
            <div>
              <Heading className="font-display text-[clamp(2.25rem,5vw,4.25rem)] font-semibold leading-none tracking-[-0.025em]">
                <Link
                  href={`/work/${slug}`}
                  className="transition-colors after:absolute after:inset-0 group-hover:text-lime"
                >
                  {name}
                </Link>
              </Heading>
              <p className="mt-3 text-muted">{kind}</p>
              <p className="mt-3 max-w-xl text-lg leading-relaxed text-pretty">{summary}</p>
              <p aria-hidden="true" className="mt-4 text-sm font-medium text-lime">
                Read the case study →
              </p>
            </div>
            <ProjectVisual
              slug={slug}
              className="order-first transition-colors group-hover:border-subtle md:order-last"
            />
          </Reveal>
        </li>
      ))}
    </ul>
  )
}
