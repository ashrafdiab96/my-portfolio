import type { ComponentProps } from 'react'

/** Opens in a new tab, and says so to everyone. */
export function ExternalLink({
  children,
  ...props
}: Omit<ComponentProps<'a'>, 'target' | 'rel'>) {
  return (
    <a target="_blank" rel="noopener noreferrer" {...props}>
      {children}
      <span aria-hidden="true" className="text-lime">
        {' ↗'}
      </span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}
