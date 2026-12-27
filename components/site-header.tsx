import Link from 'next/link'
import { profile } from '@/content/profile'
import { cn } from '@/lib/utils'
import { container } from './section'
import { SiteNav } from './site-nav'

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background">
      <div className={cn(container, 'flex h-18 items-center justify-between')}>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center font-display text-lg font-semibold tracking-tight"
        >
          {profile.name}
        </Link>
        <SiteNav />
      </div>
    </header>
  )
}
