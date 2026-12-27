'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

const links = [
  { label: 'Home', href: '/' },
  { label: 'Work', href: '/work' },
  { label: 'About', href: '/about' },
  { label: 'Writing', href: '/writing' },
  { label: 'Contact', href: '/contact' },
]

/** `page` for the exact page, `true` for a page inside that section. */
function currentState(pathname: string, href: string) {
  if (pathname === href) return 'page'
  return href !== '/' && pathname.startsWith(`${href}/`) ? true : undefined
}

export function SiteNav() {
  const pathname = usePathname()
  const menuRef = useRef<HTMLDetailsElement>(null)

  // The menu is a native <details>, so it opens without JavaScript. This adds
  // the behaviour people expect from a menu: Escape and outside clicks close it.
  useEffect(() => {
    const menu = menuRef.current
    if (!menu) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !menu.open) return
      menu.open = false
      menu.querySelector('summary')?.focus()
    }
    const onPointerDown = (e: PointerEvent) => {
      if (e.target instanceof Node && !menu.contains(e.target)) menu.open = false
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [])

  const closeMenu = () => {
    if (menuRef.current) menuRef.current.open = false
  }

  return (
    <>
      <nav aria-label="Main" className="hidden md:block">
        <ul className="flex gap-8">
          {links.map(({ label, href }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={currentState(pathname, href)}
                className="inline-flex h-18 items-center border-b-2 border-transparent text-sm text-muted transition-colors hover:text-foreground aria-[current]:border-lime aria-[current]:text-foreground"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <nav aria-label="Main" className="md:hidden">
        <details ref={menuRef} className="group">
          <summary className="flex h-12 cursor-pointer list-none items-center rounded-full border border-subtle px-5 text-sm [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Menu</span>
            <span className="hidden group-open:inline">Close</span>
          </summary>
          <ul className="absolute inset-x-0 top-full border-b border-border bg-background px-5 pb-6">
            {links.map(({ label, href }) => (
              <li key={href} className="border-t border-border">
                <Link
                  href={href}
                  onClick={closeMenu}
                  aria-current={currentState(pathname, href)}
                  className={cn(
                    'flex min-h-14 items-center justify-between font-display text-2xl font-semibold tracking-tight text-muted',
                    'aria-[current]:text-foreground aria-[current]:after:size-2 aria-[current]:after:rounded-full aria-[current]:after:bg-lime',
                  )}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      </nav>
    </>
  )
}
