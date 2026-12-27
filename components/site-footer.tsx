import { profile } from '@/content/profile'
import { cn } from '@/lib/utils'
import { ExternalLink } from './external-link'
import { container } from './section'

export function SiteFooter() {
  return (
    <footer className="relative mt-auto overflow-hidden border-t border-border">
      <p
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-[38%] select-none whitespace-nowrap text-center font-display text-[14.5vw] font-semibold uppercase leading-none tracking-tight text-foreground/5"
      >
        {profile.name}
      </p>
      <div
        className={cn(
          container,
          'relative flex flex-col gap-8 pb-28 pt-12 text-sm text-muted md:flex-row md:justify-between md:pb-40',
        )}
      >
        <div>
          <p className="text-foreground">{profile.title}</p>
          <p className="mt-2">{profile.availability}</p>
          <p className="mt-6 text-subtle">© 2026 {profile.name}</p>
        </div>
        <ul className="flex flex-wrap gap-x-8 gap-y-2">
          <li>
            <a
              href={`mailto:${profile.email}`}
              className="inline-flex min-h-8 items-center transition-colors hover:text-foreground"
            >
              Email
            </a>
          </li>
          {profile.socials.map(({ label, href }) => (
            <li key={label}>
              <ExternalLink
                href={href}
                className="inline-flex min-h-8 min-w-8 items-center gap-1 transition-colors hover:text-foreground"
              >
                {label}
              </ExternalLink>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  )
}
