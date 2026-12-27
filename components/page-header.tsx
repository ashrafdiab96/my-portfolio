import type { ReactNode } from 'react'
import { container } from './section'
import { cn } from '@/lib/utils'

type PageHeaderProps = { title: string; lead: string; children?: ReactNode }

export function PageHeader({ title, lead, children }: PageHeaderProps) {
  return (
    <header className={cn(container, 'pb-14 pt-16 md:pb-20 md:pt-28')}>
      <h1 className="max-w-5xl font-display text-[clamp(2.75rem,8vw,6.5rem)] font-semibold leading-[0.95] tracking-[-0.03em] text-balance">
        {title}
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted text-pretty md:mt-8 md:text-xl">
        {lead}
      </p>
      {children}
    </header>
  )
}
