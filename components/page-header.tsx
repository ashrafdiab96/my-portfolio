import type { ReactNode } from 'react'
import { container } from './section'
import { cn } from '@/lib/utils'

type PageHeaderProps = {
  title: string
  lead: string
  children?: ReactNode
  /** Sits beside the title on wide screens and under the lead on narrow ones. */
  visual?: ReactNode
}

export function PageHeader({ title, lead, children, visual }: PageHeaderProps) {
  return (
    <header className={cn(container, 'pb-12 pt-12 md:pb-16 md:pt-20')}>
      <div className={cn(visual && 'grid gap-10 lg:grid-cols-[7fr_5fr] lg:items-center lg:gap-16')}>
        <div>
          <h1
            className={cn(
              'max-w-5xl font-display font-semibold tracking-[-0.03em] text-balance',
              visual ? 'text-[clamp(2.75rem,6.5vw,5.5rem)]' : 'text-[clamp(2.75rem,8vw,6.5rem)]',
              // After the size: tailwind-merge drops a line height set before it.
              'leading-[0.95]',
            )}
          >
            {title}
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted text-pretty md:mt-8 md:text-xl">
            {lead}
          </p>
        </div>
        {visual}
      </div>
      {children}
    </header>
  )
}
