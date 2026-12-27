import { container } from './section'

/** Jump links for a long page. Stays under the site header while reading. The
 *  matching scroll offset is in globals.css (`.section-nav`). */
export function SectionNav({ label, items }: { label: string; items: { id: string; label: string }[] }) {
  return (
    <nav
      aria-label={label}
      className="section-nav sticky top-18 z-40 -mb-px border-y border-border bg-background"
    >
      <ul className={`${container} flex gap-6 overflow-x-auto [scrollbar-width:none]`}>
        {items.map((item) => (
          <li key={item.id} className="shrink-0">
            <a
              href={`#${item.id}`}
              className="inline-flex min-h-11 items-center text-sm text-muted transition-colors hover:text-lime focus-visible:-outline-offset-2"
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
