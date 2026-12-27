import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const container = 'mx-auto w-full max-w-7xl px-5 md:px-10'

type SectionProps = {
  id: string
  title: string
  children: ReactNode
  /** Extra content under the heading, such as a link to the full page. */
  aside?: ReactNode
  /** Puts the heading above the content instead of beside it. */
  wide?: boolean
}

/** Ruled editorial section: heading on the left, content on the right. */
export function Section({ id, title, children, aside, wide = false }: SectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className={container}>
      <div
        className={cn(
          'grid gap-6 border-t border-border py-12 md:gap-8 md:py-20',
          !wide && 'lg:grid-cols-[4fr_8fr] lg:gap-16',
        )}
      >
        <div className={wide ? 'flex flex-wrap items-end justify-between gap-4' : 'space-y-4'}>
          <h2
            id={`${id}-heading`}
            className="font-display text-3xl font-semibold leading-tight tracking-tight text-balance md:text-4xl"
          >
            {title}
          </h2>
          {aside}
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  )
}
