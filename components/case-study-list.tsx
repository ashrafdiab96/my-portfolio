import Link from 'next/link'
import type { CaseStudy } from '@/content/types'
import { FlowThumbnail } from './flow-thumbnail'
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
      {items.map(({ slug, name, kind, summary, flow }) => (
        <li key={slug} className="border-t border-border">
          <Reveal className="group relative grid gap-8 py-10 md:grid-cols-[7fr_5fr] md:items-center md:gap-16 md:py-14">
            <div>
              <Heading className="font-display text-[clamp(2.25rem,5vw,4.25rem)] font-semibold leading-none tracking-[-0.025em]">
                <Link
                  href={`/work/${slug}`}
                  className="transition-colors after:absolute after:inset-0 group-hover:text-lime"
                >
                  {name}
                </Link>
              </Heading>
              <p className="mt-4 text-muted">{kind}</p>
              <p className="mt-4 max-w-xl text-lg leading-relaxed text-pretty">{summary}</p>
              <p aria-hidden="true" className="mt-6 text-sm font-medium text-lime">
                Read the case study →
              </p>
            </div>
            <div className="hidden md:block">
              <FlowThumbnail stages={flow.stages} />
            </div>
          </Reveal>
        </li>
      ))}
    </ul>
  )
}
